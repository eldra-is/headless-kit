/** The colours CSS has names for, without `transparent`, `currentcolor` and the system's own. */
const NAMED = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown ' +
    'burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan ' +
    'darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid ' +
    'darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet ' +
    'deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ' +
    'ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki ' +
    'lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow ' +
    'lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine ' +
    'mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise ' +
    'mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab ' +
    'orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru ' +
    'pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown ' +
    'seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan ' +
    'teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' ')
);
/** Properties whose words are the author's own names, never a colour. */
const NAMES =
  /^(--.*font.*|font|font-family|animation(-name)?|grid(-.*)?|container(-name)?|view-transition-.*|anchor-name|position-anchor|counter-.*|will-change)$/;
const FUNCTION =
  /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|device-cmyk)\(\s*(?!from\s+var\()/i;
const UTILITY =
  /-(black|white|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})(?![\w-])/;

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Every declaration of a stylesheet, and every `@apply`, with texts and addresses left out. */
function declarations(css: string): Array<{ property: string; value: string }> {
  const plain = withoutComments(css)
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
    .replace(/url\([^)]*\)/gi, 'url()');
  return [...plain.matchAll(/([^;{}]*)([;{}]|$)/g)]
    .filter(([, , end]) => end !== '{')
    .map(([, text]) => /^\s*(@apply\b|[-\w]+\s*:)([\s\S]*)$/.exec(text!))
    .filter((found) => found !== null)
    .map(([, property, value]) => ({
      property: property!.replace(/\s*:$/, '').toLowerCase(),
      value: value!.trim(),
    }));
}

const hasName = (value: string) =>
  [...value.matchAll(/(?<![\w-])[a-z]+(?![\w(-])/gi)].some(([word]) =>
    NAMED.has(word.toLowerCase())
  );

const NAMING_UTILITY = /^(font|animate|grid|col|row|will-change)-/;
/** What the utilities of an `@apply` say in brackets (`bg-[white]`), without variants and names. */
const ownValues = (value: string) =>
  [...value.matchAll(/(?<=^|[\s:])!?([\w-]*)\[([^\]]*)\](?!:)/g)].map(([, utility, own]) => {
    const [, property, rest] = /^([-\w]+):(.*)$/.exec(own!) ?? [];
    const names = property === undefined ? NAMING_UTILITY.test(utility!) : NAMES.test(property);
    return names ? '' : (rest ?? own!).replaceAll('_', ' ');
  });

function isLiteralColor(property: string, value: string): boolean {
  if (/#[0-9a-f]{3,8}(?![\w-])/i.test(value) || FUNCTION.test(value)) return true;
  if (property === '@apply') return UTILITY.test(value) || ownValues(value).some(hasName);
  if (NAMES.test(property)) return false;
  return hasName(value);
}

/**
 * What a look's stylesheet may not say, one line each: a colour of its own, which would win over the
 * merchant's, in any declaration and in what a `var()` falls back to; a token of the theme's set to
 * anything but another variable; and an `@import`, whose rules nothing here reads.
 */
export function lookStyleErrors(css: string): string[] {
  const errors = /@import\b/i.test(withoutComments(css)) ? ['@import'] : [];
  for (const { property, value } of declarations(css)) {
    const token = /^--eldra-(color|container)-/.test(property);
    if (isLiteralColor(property, value) || (token && !/var\(|^inherit$/.test(value))) {
      errors.push(`${property}${property === '@apply' ? '' : ':'} ${value}`);
    }
  }
  return errors;
}
