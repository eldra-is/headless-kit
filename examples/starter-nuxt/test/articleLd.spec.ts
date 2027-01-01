import { describe, expect, it } from 'vitest';
import article from '../blocks/article/mock.json';
import { articleLd } from '../app/utils/articleLd';

const parts = {
  url: 'https://shop.test/journal/glaze',
  publisher: { name: 'Shop', url: 'https://shop.test/', logo: null },
};

describe('articleLd', () => {
  it("reads the starter's own article", () => {
    const [entry, ...rest] = articleLd({
      ...parts,
      article: { ...article, coverImage: { assetId: 'a', url: 'https://media.test/a/original' } },
    });
    expect(rest).toEqual([]);
    expect(entry!.type).toBe('article');
    expect(entry!.node).toMatchObject({
      '@type': 'NewsArticle',
      headline: article.title,
      datePublished: article.publishedAt,
      author: [{ name: article.authorName }],
      publisher: { name: 'Shop' },
    });
    expect((entry!.node.image as string[])[0]).toMatch(/^https:/);
  });

  it("reads a paper's, names its section, and falls back to the day the page was published", () => {
    const [entry] = articleLd({
      ...parts,
      article: { headline: 'Storm', section: { value: 'news', label: 'News' } },
      publishedAt: '2027-01-02T08:00:00Z',
      updatedAt: '2027-01-02T09:00:00Z',
      sectionName: (section) => section.toUpperCase(),
    });
    expect(entry!.node).toMatchObject({
      headline: 'Storm',
      articleSection: 'NEWS',
      datePublished: '2027-01-02T08:00:00Z',
      dateModified: '2027-01-02T09:00:00Z',
    });
    expect(entry!.node).not.toHaveProperty('author');
    expect(entry!.node).not.toHaveProperty('image');
  });

  it('is nothing on a page without one', () => {
    expect(articleLd({ ...parts, article: undefined })).toEqual([]);
    expect(articleLd({ ...parts, article: { title: ' ' } })).toEqual([]);
  });
});
