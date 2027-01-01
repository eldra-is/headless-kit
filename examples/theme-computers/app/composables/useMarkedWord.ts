import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue';
import { highlight } from '../utils/highlight';

const NAME = 'found';

/** Draws the word a visitor searched for in the theme's colour inside the names of the products. */
export function useMarkedWord(
  root: Ref<HTMLElement | null>,
  word: () => string,
  names: () => unknown
): void {
  const canMark = (): boolean => typeof CSS !== 'undefined' && 'highlights' in CSS;
  async function mark(): Promise<void> {
    await nextTick();
    if (!canMark()) return;
    const ranges = [...(root.value?.querySelectorAll('[data-part=title] a') ?? [])].flatMap(
      ({ childNodes }) => {
        const text = [...childNodes].find((node) => node.textContent?.trim());
        const found = highlight(text?.textContent ?? '', word());
        if (found === null || !(text instanceof Text)) return [];
        const range = new Range();
        range.setStart(text, found.before.length);
        range.setEnd(text, found.before.length + found.match.length);
        return [range];
      }
    );
    CSS.highlights.set(NAME, new Highlight(...ranges));
  }
  onMounted(() => watch([word, names], mark, { immediate: true }));
  onBeforeUnmount(() => canMark() && CSS.highlights.delete(NAME));
}
