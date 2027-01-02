import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkLooks } from '../lib/lookChecks.mjs';
import { STARTER } from '../lib/themes.mjs';

const LONG = 'A sentence that is longer than its box';
/** What some stories have beside the words of them all. */
const MORE = {
  child: `<div class="card"><p>${LONG}<br>second line</p></div>`,
  narrow:
    '<div style="overflow:hidden;width:100%"><p style="white-space:nowrap">Words on one line that is longer than a phone is wide</p></div>',
  lost: [
    `<p class="short">${LONG} 1</p><p class="clamp">${LONG} 2</p>`,
    `<a href="#" class="short" style="display:block">${LONG} 3</a>`,
    `<a href="#title" class="short" style="display:block">${LONG} 4</a>`,
    `<a href="mailto:a@example.com" class="short" style="display:block">${LONG} 5</a>`,
    `<article><p class="clamp">${LONG} 6</p><a href="/sizes">Sizes</a></article>`,
  ].join(''),
  menu: '<p>Opens a menu</p>',
  meant: [
    `<a href="/a" class="short" style="display:block">${LONG} 1</a>`,
    `<article><h2><a href="/b">A story</a></h2><p class="clamp">${LONG} 2</p></article>`,
    `<article><a href="/d"><h2>Another</h2></a><p class="clamp">${LONG} 10</p></article>`,
    `<p class="clamp" data-full-text>${LONG} 11</p>`,
    `<p class="short" title="${LONG} 3">${LONG} 3</p>`,
    `<p class="short">${LONG} 4</p><p>${LONG} 4</p>`,
    `<button aria-expanded="false" aria-controls="more">More</button><p class="clamp" id="more">${LONG} 5</p>`,
    `<span class="unseen">${LONG} 6</span>`,
    `<div style="overflow:hidden;width:90px"><div class="scroller" tabindex="0"><p>${LONG} 7<br>2<br>3<br>${LONG} 9</p></div></div>`,
    '<div class="track"><div role="group" aria-roledescription="slide">One</div><div role="group" aria-roledescription="slide"><p>Words of the second slide</p></div></div>',
    '<p class="tight">Agjy</p>',
    `<div role="combobox" aria-expanded="false" aria-controls="none" aria-label="Sort" tabindex="0"><p class="short">${LONG} 8</p></div>`,
    '<svg aria-hidden="true" width="40" height="10"><text y="9" font-size="40">SHOP</text></svg>',
    `<a href="/c" class="unseen" style="padding:12px;clip-path:inset(50%)">Skip it</a>`,
  ].join(''),
  gradient: '<p class="picture">Words over a picture</p>',
};

/** A built Storybook of one file, whose stories are drawn in the look the address asks for. */
const PAGE = `<!doctype html><html lang="en"><head><title>Story</title><style>
body { margin: 0; background: #fff; color: #222; font-family: sans-serif }
.label { overflow: hidden; height: 1.5em; width: 12em }
.card { overflow: hidden; height: 24px }
.short { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; width: 60px }
.clamp { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; width: 200px }
.unseen { position: absolute; overflow: hidden; width: 1px; height: 1px; white-space: nowrap }
.track { overflow: hidden; display: flex; width: 200px }
.track > * { flex: 0 0 150px }
.scroller { overflow: auto; height: 30px; width: 90px; white-space: nowrap }
.tight { overflow: hidden; font-size: 40px; line-height: .8 }
.picture { background: linear-gradient(#000, #fff); color: #777 }
[data-eldra-look='calm'] .faint p { color: #ccc }
[data-eldra-look='calm'] .wide p { width: 400px }
[data-eldra-look='calm'] .fixed .label { height: 24px }
</style></head><body><div id="storybook-root"></div><script>
const query = new URLSearchParams(location.search);
document.documentElement.dataset.eldraLook = query.get('globals').replace('look:', '');
document.querySelector('#storybook-root').innerHTML = query.get('id') === 'nothing' ? '<!-- -->' :
  '<main class="' + query.get('id') + '"><h1>Title</h1><p>Some words</p>' +
  '<div class="label">A label</div>' + (${JSON.stringify(MORE)}[query.get('id')] ?? '') + '</main>';
if (query.get('id') === 'menu') {
  const menu = document.body.appendChild(document.createElement('div'));
  menu.innerHTML = '<p style="color:#ccc">Faint</p><div class="card"><p>One<br>Two of the menu</p></div>' +
    '<p style="position:absolute;width:400px">Wide</p>';
  document.body.appendChild(Object.assign(document.createElement('div'),
    { className: 'sb-errordisplay', innerHTML: '<p style="color:#ccc">Not the story</p>' }));
}
</script></body></html>`;

let theme;
beforeAll(() => {
  theme = mkdtempSync(join(tmpdir(), 'kit-look-checks-'));
  symlinkSync(join(STARTER, 'node_modules'), join(theme, 'node_modules'), 'dir');
  writeFileSync(join(theme, 'package.json'), '{}');
  mkdirSync(join(theme, 'storybook-static'));
  writeFileSync(join(theme, 'storybook-static', 'iframe.html'), PAGE);
});
afterAll(() => rmSync(theme, { recursive: true, force: true }));

const stories = (...ids) =>
  writeFileSync(
    join(theme, 'storybook-static', 'index.json'),
    JSON.stringify({ entries: Object.fromEntries(ids.map((id) => [id, { id, type: 'story' }])) })
  );
const looks = (value) => writeFileSync(join(theme, 'looks.json'), JSON.stringify(value));

describe('checkLooks', () => {
  it('has nothing to check in a theme without looks', async () => {
    expect(await checkLooks(theme)).toEqual({ looks: [], stories: 0, wrong: [], notes: [] });
  });

  it('finds what one look alone breaks: contrast, a page too wide, text that is cut', async () => {
    looks({ default: 'bold', looks: [{ id: 'bold' }, { id: 'calm' }] });
    stories('good', 'faint', 'wide', 'fixed');
    const { wrong, ...checked } = await checkLooks(theme);
    expect(checked).toEqual({ looks: ['bold', 'calm'], stories: 4, notes: [] });
    expect(wrong).toEqual([
      expect.stringMatching(/^faint in calm: axe color-contrast/),
      expect.stringMatching(/^fixed in calm: 200% text cuts “A label”/),
      expect.stringMatching(/^wide in calm: 320 px: the page scrolls sideways, 400 px in 320/),
    ]);
  }, 60_000);

  it('finds a text that an element around it cuts, as it is and at 320 px', async () => {
    stories('child', 'narrow');
    const { wrong } = await checkLooks(theme);
    expect(wrong.filter((line) => line.includes('in calm'))).toEqual([
      `child in calm: cuts “${LONG}”`,
      'child in calm: cuts “second line”',
      'narrow in calm: 320 px cuts “Words on one line that is longer than a phone is wide”',
    ]);
  }, 60_000);

  it('lets a text be shortened only where the whole of it can be reached', async () => {
    stories('lost', 'meant');
    const { wrong } = await checkLooks(theme);
    expect(wrong.filter((line) => line.includes('in calm'))).toEqual([
      `lost in calm: cuts “${LONG} 1”`,
      `lost in calm: cuts “${LONG} 2”`,
      `lost in calm: cuts “${LONG} 3”`,
      `lost in calm: cuts “${LONG} 4”`,
      `lost in calm: cuts “${LONG} 5”`,
      `lost in calm: cuts “${LONG} 6”`,
    ]);
  }, 60_000);

  it('reads what a story moved out to the page, and not Storybook’s own', async () => {
    stories('menu');
    const { wrong } = await checkLooks(theme);
    expect(wrong.filter((line) => line.includes('in calm'))).toEqual([
      expect.stringMatching(
        /^menu in calm: 320 px: the page scrolls sideways, 400 px in 320, as far as <p/
      ),
      expect.stringMatching(/^menu in calm: axe color-contrast/),
      'menu in calm: cuts “One”',
      'menu in calm: cuts “Two of the menu”',
    ]);
  }, 60_000);

  it('notes the contrast nothing can measure, per look', async () => {
    stories('gradient');
    const { wrong, notes } = await checkLooks(theme);
    expect(wrong).toEqual([]);
    expect(notes).toEqual([
      'bold: over a gradient: “Words over a picture”, in gradient',
      'calm: over a gradient: “Words over a picture”, in gradient',
    ]);
  }, 60_000);

  it('passes a block that draws nothing', async () => {
    stories('nothing');
    expect((await checkLooks(theme)).wrong).toEqual([]);
  }, 60_000);

  it('refuses a theme with looks whose Storybook is empty', async () => {
    stories();
    await expect(checkLooks(theme)).rejects.toThrow('has no stories');
  });
});
