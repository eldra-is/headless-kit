import '../../app/assets/main.css';
import { generateDesignTokenCss, type ThemeDesignTokens } from '@eldrajs/theme-core/design-tokens';
import { Container, Section } from '@eldrajs/ui';
import { createApp, h } from 'vue';
import tokens from '../../tokens.json';

/* As the platform writes them for the theme's own values. */
document.head.appendChild(document.createElement('style')).textContent = generateDesignTokenCss(
  tokens as ThemeDesignTokens
);

/** What `../containerSettings.browser.spec.ts` opens: a `Container` of each width, as a block has it. */
createApp(() =>
  (['narrow', 'content', 'wide'] as const).map((width) =>
    h(Section, () => h(Container, { width, id: width }, () => width))
  )
).mount('#app');
