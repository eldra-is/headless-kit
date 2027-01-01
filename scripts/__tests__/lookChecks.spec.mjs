import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkLooks } from '../lib/lookChecks.mjs';
import { STARTER } from '../lib/themes.mjs';

/** A built Storybook of one file, whose stories are drawn in the look the address asks for. */
const PAGE = `<!doctype html><html lang="en"><head><title>Story</title><style>
body { margin: 0; background: #fff; color: #222; font-family: sans-serif }
.label { overflow: hidden; height: 1.5em; width: 12em }
.clamped { overflow: hidden; height: 20px; font-size: 1rem }
[data-eldra-look='calm'] .faint p { color: #ccc }
[data-eldra-look='calm'] .wide p { width: 400px }
[data-eldra-look='calm'] .fixed .label { height: 24px }
</style></head><body><div id="storybook-root"></div><script>
const query = new URLSearchParams(location.search);
document.documentElement.dataset.eldraLook = query.get('globals').replace('look:', '');
document.querySelector('#storybook-root').innerHTML =
  '<main class="' + query.get('id') + '"><h1>Title</h1><p>Some words</p>' +
  '<div class="label">A label</div><div class="clamped">Words that<br>are cut always</div></main>';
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
    expect(await checkLooks(theme)).toEqual({ looks: [], stories: 0, wrong: [] });
  });

  it('finds what one look alone breaks: contrast, a page too wide, text that is cut', async () => {
    looks({ default: 'bold', looks: [{ id: 'bold' }, { id: 'calm' }] });
    stories('good', 'faint', 'wide', 'fixed');
    const { wrong, ...checked } = await checkLooks(theme);
    expect(checked).toEqual({ looks: ['bold', 'calm'], stories: 4 });
    expect(wrong).toEqual([
      expect.stringMatching(/^faint in calm: axe color-contrast/),
      expect.stringMatching(/^fixed in calm: 200% text cuts “A label”/),
      expect.stringMatching(/^wide in calm: 320 px: the page scrolls sideways, 400 px in 320/),
    ]);
  }, 60_000);
});
