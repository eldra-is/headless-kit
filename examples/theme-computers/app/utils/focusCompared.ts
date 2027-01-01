/**
 * Moves the focus to the box of the first of these products that is on the page, or to the page's heading.
 * A press with a pointer leaves the page where it is.
 */
export function focusCompared(handles: readonly string[], { detail }: MouseEvent): void {
  const boxes = [...document.querySelectorAll<HTMLElement>('input[data-compare]')];
  const box = handles
    .flatMap((handle) => boxes.find(({ dataset }) => dataset.compare === handle) ?? [])
    .at(0);
  const target = box ?? document.querySelector<HTMLElement>('h1');
  if (target?.matches('h1')) target.tabIndex = -1;
  target?.focus({ preventScroll: detail > 0 });
}
