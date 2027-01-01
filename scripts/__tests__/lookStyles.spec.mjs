import { describe, expect, it } from 'vitest';
import { lookStyleErrors } from '../theme-shared/every/test/support/lookStyles.ts';

const under = (declarations) => `html[data-eldra-look='calm'] .hero:hover { ${declarations} }`;

describe('lookStyleErrors', () => {
  it.each([
    'background: #fff',
    'box-shadow: 0 1px 2px rgb(0 0 0 / 20%)',
    'border: 1px solid Red',
    'background-image: linear-gradient(var(--panel), oklch(70% 0.1 200))',
    '--panel: white',
    '--color-surface: #eef2f6',
    '--eldra-color-primary: teal',
    '--eldra-container-content-max-width: 40rem',
    'color: var(--panel-text, #222)',
    'color: var(--a, var(--b, black))',
    'color: color-mix(in oklab, var(--panel) 80%, black)',
    'fill: color(display-p3 1 0 0)',
    '@apply bg-red-500 p-4',
    '@apply text-white',
    '@apply p-4 bg-[white]',
    '@apply hover:bg-[White]',
    '@apply border-[1px_solid_red]',
    '@apply [color:teal]',
    '@apply bg-[white]/50',
  ])('refuses a colour of the look’s own: %s', (declaration) => {
    expect(lookStyleErrors(under(declaration))).toEqual([declaration]);
    expect(
      lookStyleErrors(`@media (width > 40rem) { ${under(`gap: 1rem; ${declaration};`)} }`)
    ).toEqual([declaration]);
  });

  it.each([
    'background: transparent',
    'border-color: currentColor',
    'color: inherit',
    'color: var(--panel-text, currentColor)',
    'background: color-mix(in oklab, var(--panel) 80%, transparent)',
    'background: rgb(from var(--panel) r g b / 50%)',
    '--eldra-color-surface: var(--eldra-color-background)',
    '--panel: var(--eldra-color-white-wine)',
    '--hero-title-size: 4rem',
    "--eldra-font-heading: 'Silver', Georgia, serif",
    'animation: snow 1s linear',
    'grid-area: gold',
    'white-space: nowrap',
    "content: '#fff'",
    'background-image: url(/red.webp#abc)',
    '@apply bg-surface text-text',
    '@apply font-[Silver] animate-[snow_1s_linear] [&_.red]:bg-surface',
    '@apply data-[tone=red]:bg-[var(--panel)] [animation-name:snow]',
    '@apply grid-cols-[gold_1fr]',
  ])('takes %s', (declaration) => {
    expect(lookStyleErrors(under(declaration))).toEqual([]);
  });

  it('refuses an @import, and reads no comment', () => {
    expect(lookStyleErrors("@import './more.css';")).toEqual(['@import']);
    expect(lookStyleErrors("/* @import './more.css'; color: red; */")).toEqual([]);
  });
});
