import { nextTick, onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/** Everything on the page but the header: it cannot be reached while a panel is open. */
function outside(header: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (let at = header; at.parentElement !== null && at !== document.body; at = at.parentElement) {
    for (const sibling of at.parentElement.children) {
      if (sibling !== at && sibling instanceof HTMLElement && !sibling.inert) found.push(sibling);
    }
  }
  return found;
}

/**
 * The menu and the search under the header, of which one is open at a time. The page behind stands
 * still and cannot be reached; Escape closes the panel and gives the focus back to its button.
 */
export function useHeaderPanel<Name extends string>(header: Ref<HTMLElement | null>) {
  const open = ref<Name | null>(null) as Ref<Name | null>;
  /** How much of the window is left under the header, for the panel to scroll in. */
  const room = ref('100dvh');
  const buttons = new Map<Name, HTMLElement | null>();
  let release: (() => void) | null = null;

  function hold(element: HTMLElement): () => void {
    const held = outside(element);
    const page = document.documentElement;
    const overflow = page.style.overflow;
    for (const other of held) other.inert = true;
    page.style.overflow = 'hidden';
    return () => {
      for (const other of held) other.inert = false;
      page.style.overflow = overflow;
    };
  }

  function show(name: Name): void {
    if (header.value === null) return;
    release ??= hold(header.value);
    const bar = header.value.firstElementChild ?? header.value;
    room.value = `calc(100dvh - ${Math.round(Math.max(0, bar.getBoundingClientRect().bottom))}px)`;
    open.value = name;
  }

  function close(restoreFocus = true): void {
    const name = open.value;
    if (name === null) return;
    open.value = null;
    release?.();
    release = null;
    if (restoreFocus) void nextTick(() => buttons.get(name)?.focus());
  }

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && open.value !== null) {
      event.preventDefault();
      close();
    }
  };
  onMounted(() => document.addEventListener('keydown', onKeydown));
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydown);
    close(false);
  });

  return {
    open,
    room,
    close,
    toggle: (name: Name) => (open.value === name ? close() : show(name)),
    button: (name: Name) => (element: unknown) => {
      const root = (element as { $el?: unknown } | null)?.$el ?? element;
      buttons.set(name, root instanceof HTMLElement ? root : null);
    },
  };
}
