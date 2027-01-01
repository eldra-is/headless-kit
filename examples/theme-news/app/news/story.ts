import { selectValue, type PublishedPage } from '@eldrajs/theme-core';
import { authorText } from '../utils/authorText';
import { toSection, type Section } from './sections';

/** An article as the lists show it. */
export interface Story {
  id: string;
  path: string;
  headline: string;
  standfirst: string;
  section: Section | null;
  front: 'normal' | 'lead' | 'hidden';
  image: EldraMedia | null;
  author: string;
  /** When it was published, ISO 8601. */
  publishedAt: string | null;
}

/** The fields of the `article` block a list needs. */
export const STORY_FIELDS = [
  'headline',
  'standfirst',
  'section',
  'front',
  'image',
  'authorName',
] as const;

export function toStory({ id, path, title, publishedAt, data }: PublishedPage): Story {
  const fields = data as Partial<EldraBlockData['article']>;
  const front = selectValue(fields.front);
  return {
    id,
    path,
    headline: authorText(fields.headline) || title,
    standfirst: authorText(fields.standfirst),
    section: toSection(fields.section),
    front: front === 'lead' || front === 'hidden' ? front : 'normal',
    image: fields.image?.url ? fields.image : null,
    author: authorText(fields.authorName),
    publishedAt,
  };
}

/** Newest first; a story with no date is the oldest. */
export function byNewest(a: Story, b: Story): number {
  return (Date.parse(b.publishedAt ?? '') || 0) - (Date.parse(a.publishedAt ?? '') || 0);
}
