import { byNewest, type Story } from './story';

/** The newest articles the front page chooses from, each list newest first. */
export interface FrontStories {
  /** The newest article an editor made the lead. */
  lead: readonly Story[];
  news: readonly Story[];
  people: readonly Story[];
  opinion: readonly Story[];
}

export interface FrontPage {
  lead: Story | null;
  /** Every other article, on a site with too few for a whole front page. */
  few: Story[];
  tiles: Story[];
  latest: Story[];
  people: Story[];
  large: Story[];
  opinion: Story[];
}

/** From this many articles the front page has its parts. */
const WHOLE_FRONT_PAGE = 6;

/**
 * Which story goes where on the front page. No editor places one: an article can only be made the lead,
 * or kept off the front page. A story stands in one place, and a part with too few stories is left out.
 */
export function pickFront(
  stories: FrontStories,
  shown: { people: boolean; opinion: boolean } = { people: true, opinion: true }
): FrontPage {
  const used = new Set<string>();
  const take = (from: readonly Story[], count: number): Story[] => {
    const taken = from
      .filter(({ id, front }) => front !== 'hidden' && !used.has(id))
      .slice(0, count);
    for (const { id } of taken) used.add(id);
    return taken;
  };
  const withPicture = (from: readonly Story[]) => from.filter(({ image }) => image !== null);

  const { news } = stories;
  const people = shown.people ? stories.people : [];
  const opinion = shown.opinion ? stories.opinion : [];
  const all = [
    ...new Map([...news, ...people, ...opinion].map((story) => [story.id, story])).values(),
  ]
    .filter(({ front }) => front !== 'hidden')
    .sort(byNewest);

  let lead: Story | null = null;
  for (const from of [stories.lead, withPicture(news), news, all])
    lead ??= take(from, 1)[0] ?? null;
  const page: FrontPage = {
    lead,
    few: [],
    tiles: [],
    latest: [],
    people: [],
    large: [],
    opinion: [],
  };
  if (all.length < WHOLE_FRONT_PAGE) return { ...page, few: take(all, WHOLE_FRONT_PAGE) };

  page.tiles = take(withPicture(news), 2);
  page.tiles.push(...take(news, 2 - page.tiles.length));
  page.latest = take(news, 3);
  if (unused(withPicture(people), used).length >= 2) page.people = take(withPicture(people), 4);
  if (unused(withPicture(news), used).length >= 2) page.large = take(withPicture(news), 2);
  page.opinion = take(opinion, 2);
  return page;
}

const unused = (stories: readonly Story[], used: ReadonlySet<string>): Story[] =>
  stories.filter(({ id, front }) => front !== 'hidden' && !used.has(id));
