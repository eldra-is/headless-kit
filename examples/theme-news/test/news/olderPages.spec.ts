import { describe, expect, it } from 'vitest';
import { olderPages } from '../../app/news/olderPages';

describe('what the platform found by title', () => {
  it('is a page of this site, or nothing', () => {
    const targets = [
      '/old-story',
      undefined,
      'javascript:alert(1)',
      '//elsewhere.example/x',
      'https://elsewhere.example/x',
      '/cms/page/1',
    ];
    expect(
      olderPages({ results: targets.map((targetUrl) => ({ title: 'Old', targetUrl })) })
    ).toEqual([{ title: 'Old', path: '/old-story' }]);
    expect(olderPages({ results: null })).toEqual([]);
  });
});
