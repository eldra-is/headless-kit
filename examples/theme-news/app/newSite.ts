/**
 * What a new site says where the sample pages speak as one newspaper, by page and block. A name, an
 * address and an hour nobody has written are left out. Everything else of a sample page is seeded as it is.
 */
const text = (english: string, icelandic: string) => ({ 'en-US': english, 'is-IS': icelandic });
const paragraphs = (...lines: string[]) => ({
  type: 'doc',
  content: lines.map((line) => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })),
});

const NAME = { brandText: text('Your newspaper', 'Fréttamiðillinn') };
/** The header and the footer. */
export const NEW_SITE_ROLES = { header: NAME, footer: { ...NAME, address: undefined } };

type BlockData = Readonly<Record<string, unknown>>;
const NEW_SITE: Readonly<Record<string, Readonly<Record<string, BlockData>>>> = {
  newsroom: {
    'contact-panel': {
      email: undefined,
      phone: undefined,
      text: text(
        'Say here how to reach you, and when somebody answers.',
        'Segðu hér hvernig er best að ná í ykkur og hvenær einhver svarar.'
      ),
    },
    team: { people: [] },
    about: {
      heading: text('About us', 'Um okkur'),
      text: {
        'en-US': paragraphs(
          'Say who you are, what you write about and how you put a mistake right.'
        ),
        'is-IS': paragraphs(
          'Segðu hver þið eruð, um hvað þið skrifið og hvernig þið leiðréttið það sem er rangt.'
        ),
      },
    },
  },
  tips: { 'tip-form': { photoNote: undefined, photoEmail: undefined } },
};

interface SampleStory {
  slug: string;
  title: string;
  article: BlockData;
}
const story = (slug: string, section: string, english: string, icelandic: string): SampleStory => ({
  slug,
  title: icelandic,
  article: {
    section,
    headline: text(english, icelandic),
    standfirst: text(
      'One or two sentences on why it matters to the reader.',
      'Ein eða tvær setningar um af hverju þetta skiptir lesandann máli.'
    ),
    authorName: undefined,
    authorNote: undefined,
    factsHeading: undefined,
    facts: undefined,
    body: {
      'en-US': paragraphs('Begin with what is new. The rest of the story follows from it.'),
      'is-IS': paragraphs(
        'Byrjaðu á því sem er nýtt. Restin af fréttinni kemur í framhaldi af því.'
      ),
    },
  },
});
/** A sample story that is a page of the theme too, as the story a newsroom writes over. */
const NEW_STORIES: Readonly<Record<string, SampleStory>> = {
  'school-starts-at-nine': story('first-story', 'town', 'Your first story', 'Fyrsta fréttin'),
  'the-horse-that-goes-shopping': story(
    'first-interview',
    'people',
    'Your first interview',
    'Fyrsta viðtalið'
  ),
  'benches-facing-the-sea': story(
    'first-opinion',
    'opinion',
    'Your first opinion piece',
    'Fyrsti pistillinn'
  ),
};

/** The address and the title a sample page has on a new site. */
export const newPage = (slug: string, title: string): { slug: string; title: string } => {
  const { slug: newSlug = slug, title: newTitle = title } = NEW_STORIES[slug] ?? {};
  return { slug: newSlug, title: newTitle };
};

/** A block's data as a new site has it: an empty field is left out of a seed altogether. */
export function newData(slug: string, apiId: string, data: BlockData): Record<string, unknown> {
  const own = apiId === 'article' ? NEW_STORIES[slug]?.article : NEW_SITE[slug]?.[apiId];
  return withoutEmpty({ ...data, ...own });
}
export const withoutEmpty = (data: BlockData): Record<string, unknown> =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
