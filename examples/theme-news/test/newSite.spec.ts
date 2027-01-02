import { describe, expect, it } from 'vitest';
import { starterPages, starterTemplateRoles, starterTemplates } from '../app/templates';
import articles from '../stories/support/articles.json';

const samples = import.meta.glob<{ page?: { slug: string }; title: string }>(
  '../pages/*.page.json',
  { eager: true, import: 'default' }
);
const seeded = JSON.stringify([starterTemplates(), starterPages(), starterTemplateRoles()]);

describe('what a new site starts with', () => {
  it('says nothing about the newspaper in the sample pages', () => {
    expect(seeded).not.toMatch(/steinsnar|tindav|bryggju|999|@/i);
    expect(seeded).not.toMatch(
      /Hallveig|Ketill|Sóley|Þorlákur|Njörður|Dagbjört|Ragnheiður|school bell|benches/
    );
  });

  it('states no hour and no number, which nobody has written yet', () => {
    const texts = [...seeded.matchAll(/"text":"([^"]*)"/g)].map(([, text]) => text!);
    expect(texts.length).toBeGreaterThan(4);
    expect(texts.filter((text) => /\d/.test(text))).toEqual([]);
  });

  it('has a story of its own for each sample story it seeds', () => {
    const sampleSlugs = new Set([
      ...articles.map(({ slug }) => slug),
      ...Object.values(samples)
        .filter((sample) => JSON.stringify(sample).includes('"apiId":"article"'))
        .map(({ page }) => page?.slug),
    ]);
    const stories = starterPages().filter(({ blocks }) =>
      blocks.some((block) => 'apiId' in block && block.apiId === 'article')
    );
    expect(stories).toHaveLength(3);
    expect(stories.filter(({ page }) => sampleSlugs.has(page.slug))).toEqual([]);
  });

  it('writes every text in both languages', () => {
    const only = [...seeded.matchAll(/"(en-US|is-IS)":/g)].map(([, tag]) => tag);
    expect(only.filter((tag) => tag === 'en-US')).toHaveLength(only.length / 2);
  });
});
