import {
  DesignTokenValidationError,
  normalizeLookDesignTokens,
  normalizeThemeDesignTokens,
} from '@eldrajs/theme-core/design-tokens';
import type { ManifestLook, ManifestLooks, ThemeManifest } from './types';
import { codePointLength, isRecord } from './util';

const FILE = 'looks.json';
const LOOK_ID_PATTERN = /^[a-z][a-z0-9-]{0,30}$/;
const LOCALE_TAG_PATTERN = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;
const CONTROL_CHARS = /[\p{Cc}\p{Cf}\u2028\u2029]/u;
const MIN_LOOKS = 2;
const MAX_LOOKS = 4;
const TEXT_LIMITS = { name: 30, description: 120 } as const;

/**
 * `looks.json` held to what Core accepts, in the one form the manifest carries. The default look may
 * have no `tokens`: `tokens.json` is the default look, so a site that never chose needs nothing on top.
 */
export function validateLooks(
  value: Record<string, unknown>,
  themeTokens: ThemeManifest['tokens'],
  errors: string[]
): ManifestLooks | undefined {
  const found = errors.length;
  const fail = (at: string, message: string) => errors.push(`${FILE}: ${at} — ${message}`);
  for (const key of Object.keys(value)) {
    if (key !== 'default' && key !== 'looks') fail(key, 'unknown key');
  }
  const declared = value.looks;
  if (!Array.isArray(declared) || declared.length < MIN_LOOKS || declared.length > MAX_LOOKS) {
    fail('looks', `must list ${MIN_LOOKS} to ${MAX_LOOKS} looks; a theme with one has no ${FILE}`);
    return undefined;
  }
  const seen = new Set<string>();
  const looks = declared.flatMap((entry: unknown, index): ManifestLook[] => {
    const at = `looks[${index}]`;
    if (!isRecord(entry)) {
      fail(at, 'must be an object');
      return [];
    }
    for (const key of Object.keys(entry)) {
      if (!['id', 'name', 'description', 'tokens'].includes(key))
        fail(`${at}.${key}`, 'unknown key');
    }
    const id = entry.id;
    if (typeof id !== 'string' || !LOOK_ID_PATTERN.test(id)) {
      fail(`${at}.id`, `must match ${LOOK_ID_PATTERN}`);
      return [];
    }
    if (seen.has(id)) fail(`${at}.id`, `"${id}" is used twice`);
    seen.add(id);
    const look: ManifestLook = {
      id,
      name: readText(entry.name, `${at}.name`, TEXT_LIMITS.name, fail),
      description: readText(entry.description, `${at}.description`, TEXT_LIMITS.description, fail),
    };
    if (entry.tokens !== undefined) {
      if (id === value.default) {
        fail(`${at}.tokens`, 'the default look is tokens.json itself; put its values there');
      }
      try {
        const tokens = normalizeLookDesignTokens(
          entry.tokens,
          normalizeThemeDesignTokens(themeTokens)
        );
        if (Object.keys(tokens).length > 0) look.tokens = tokens;
      } catch (error) {
        if (!(error instanceof DesignTokenValidationError)) throw error;
        fail(`${at}.tokens${error.path}`, error.code);
      }
    }
    return [look];
  });
  if (typeof value.default !== 'string' || !seen.has(value.default)) {
    fail('default', `must be the id of one of the looks (got ${JSON.stringify(value.default)})`);
  }
  return errors.length === found ? { default: value.default as string, looks } : undefined;
}

function readText(
  value: unknown,
  at: string,
  limit: number,
  fail: (at: string, message: string) => void
): Record<string, string> {
  if (!isRecord(value) || Object.keys(value).length === 0) {
    fail(at, 'must give the text in at least one language, like { "en-US": "…" }');
    return {};
  }
  const texts: Record<string, string> = {};
  for (const [locale, text] of Object.entries(value)) {
    if (!LOCALE_TAG_PATTERN.test(locale)) {
      fail(`${at}.${locale}`, 'not a language tag like "en-US"');
    } else if (
      typeof text !== 'string' ||
      text.trim() === '' ||
      CONTROL_CHARS.test(text) ||
      codePointLength(text) > limit
    ) {
      fail(`${at}.${locale}`, `must be one line of at most ${limit} characters`);
    } else {
      texts[locale] = text;
    }
  }
  return texts;
}
