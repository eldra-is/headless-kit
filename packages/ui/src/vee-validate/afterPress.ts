import { onMounted, onScopeDispose } from 'vue';

/**
 * Work that waits for the mouse button, or the finger, to be let go of.
 *
 * Pressing a button while a field has focus takes the focus from the field before the button is
 * clicked. A message drawn, or taken away, in between moves the button out from under the pointer,
 * and the browser then sends no click: a form's first press on Send did nothing.
 *
 * Only real presses count (`isTrusted`): a script that dispatches `pointerdown` and nothing after it
 * moves no pointer, and must not hold a message back.
 */
let pressed = false;
let waiting: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let users = 0;

function press(event: Event): void {
  if (!event.isTrusted) return;
  clearTimeout(timer);
  pressed = true;
}

/** The click has its target now, so nothing drawn from here on can lose it. */
function release(): void {
  clearTimeout(timer);
  pressed = false;
  const work = waiting;
  waiting = [];
  for (const run of work) run();
}

/** A press that may still become a click: the browser sends the two in one task, `click` last. */
function letGo(): void {
  if (!pressed) return;
  clearTimeout(timer);
  timer = setTimeout(release);
}

/** A tap focuses and clicks with the mouse events that follow it, so both kinds are heard. */
const LISTENERS: readonly (readonly [string, (event: Event) => void])[] = [
  ['pointerdown', press],
  ['mousedown', press],
  ['pointerup', letGo],
  ['mouseup', letGo],
  ['pointercancel', letGo],
  ['contextmenu', letGo],
  ['click', release],
  ['keydown', release],
];

/**
 * Returns a function that runs what it is given at once, or, while the pointer is down, when the
 * press has ended: as its click is sent and before the click's own handlers, so a submit still finds
 * the field already left. What a field is still waiting for when it goes is dropped.
 */
export function useAfterPress(): (run: () => void) => void {
  let gone = false;
  let listening = false;
  onMounted(() => {
    listening = true;
    users += 1;
    if (users > 1) return;
    for (const [type, listener] of LISTENERS) window.addEventListener(type, listener, true);
  });
  onScopeDispose(() => {
    gone = true;
    if (!listening) return;
    users -= 1;
    if (users > 0) return;
    for (const [type, listener] of LISTENERS) window.removeEventListener(type, listener, true);
    release();
  });
  return (run) => {
    if (!pressed) run();
    else
      waiting.push(() => {
        if (!gone) run();
      });
  };
}
