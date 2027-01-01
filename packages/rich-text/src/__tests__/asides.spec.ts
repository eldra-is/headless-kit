// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { asideText, toHtml, type RichTextDocument } from '../index';

const image = (attrs: Record<string, unknown>): RichTextDocument => ({
  type: 'doc',
  content: [{ type: 'image', attrs: { src: 'https://media.test/a', alt: 'A boat', ...attrs } }],
});
const quote = (attribution: unknown): RichTextDocument => ({
  type: 'doc',
  content: [
    {
      type: 'blockquote',
      attrs: { attribution },
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'We sail.' }] }],
    },
  ],
});

describe('captions, credits and the name under a quote', () => {
  it('prints them', () => {
    expect(toHtml(image({ caption: 'The harbour', credit: 'Photo: Anna' }))).toMatch(
      /^<figure><img [^>]*alt="A boat"[^>]*><figcaption>The harbour <small>Photo: Anna<\/small><\/figcaption><\/figure>$/
    );
    expect(toHtml(image({ credit: 'Photo: Anna' }))).toContain(
      '<figcaption><small>Photo: Anna</small></figcaption>'
    );
    expect(toHtml(quote('Anna, skipper'))).toBe(
      '<blockquote><p>We sail.</p><cite>Anna, skipper</cite></blockquote>'
    );
  });

  it.each([undefined, null, '', '  ', 7, { text: 'x' }])('prints nothing for %j', (value) => {
    expect(toHtml(image({ caption: value, credit: value }))).toMatch(/^<img [^>]*>$/);
    expect(toHtml(quote(value))).toBe('<blockquote><p>We sail.</p></blockquote>');
  });

  it('keeps a class of its own on the picture', () => {
    const html = toHtml(image({ caption: 'The harbour' }), { nodes: { image: { class: 'wide' } } });
    expect(html).toMatch(/^<figure><img [^>]*class="wide"/);
  });

  it.each([
    '</figcaption></cite><script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '"><svg onload=alert(1)>',
    '&lt;script&gt;alert(1)&lt;/script&gt;',
  ])('cannot be broken out of: %s', (attack) => {
    for (const doc of [image({ caption: attack }), image({ credit: attack }), quote(attack)]) {
      const host = document.createElement('div');
      host.innerHTML = toHtml(doc);
      expect(host.querySelector('script, svg, [onerror], [onload]')).toBeNull();
      expect(host.querySelector('figcaption, cite')!.textContent).toBe(attack);
    }
  });

  it('is one line of at most 300 characters', () => {
    expect(asideText(' The\nharbour ')).toBe('The harbour');
    expect([...asideText('🙂'.repeat(301))]).toHaveLength(300);
  });
});
