/** What is on the desk, without anything of how it is drawn. */
export const MAX_ITEMS = 8;
/** With fewer things than this there is nothing to arrange, and the desk is drawn as a new shop's. */
export const MIN_ITEMS = 3;
const ON_AT_START = 6;

export interface DeskThing {
  handle: string;
  /** In the shopper's currency, offers included. */
  price: number;
  /** Whether the shop wants it on the desk at the start; the first six when it does not say. */
  onDesk?: boolean;
  soldOut: boolean;
}

export type DeskStatus = 'ready' | 'adding' | 'added';
export interface DeskState {
  chosen: string[];
  status: DeskStatus;
}

const canBeBought = (things: readonly DeskThing[], handle: string): boolean =>
  things.some((thing) => thing.handle === handle && !thing.soldOut);

/** The desk as the shop set it up, or as this visitor left it. */
export function openingState(
  things: readonly DeskThing[],
  kept: string[] | null = null
): DeskState {
  const asSetUp = things
    .filter(({ onDesk }, index) => onDesk ?? index < ON_AT_START)
    .map(({ handle }) => handle);
  return {
    chosen: (kept ?? asSetUp).filter((handle) => canBeBought(things, handle)),
    status: 'ready',
  };
}

/** A press of one thing. Nothing changes while the cart is being filled, nor for what is sold out. */
export function toggled(state: DeskState, things: readonly DeskThing[], handle: string): DeskState {
  if (state.status === 'adding' || !canBeBought(things, handle)) return state;
  const chosen = state.chosen.includes(handle)
    ? state.chosen.filter((one) => one !== handle)
    : [...state.chosen, handle];
  return { chosen, status: 'ready' };
}

export interface DeskTotal {
  count: number;
  amount: number;
}
export function totalOf(state: DeskState, things: readonly DeskThing[]): DeskTotal {
  const chosen = things.filter(({ handle, soldOut }) => !soldOut && state.chosen.includes(handle));
  // Whole hundredths, so that 0.1 and 0.2 are 0.3.
  const hundredths = chosen.reduce((sum, { price }) => sum + Math.round(price * 100), 0);
  return { count: chosen.length, amount: hundredths / 100 };
}

/** The desk once these were put in the cart: all of it when that was the lot, or else what is not there yet. */
export function afterAdding(
  state: DeskState,
  tried: readonly string[],
  failed: readonly string[]
): DeskState {
  const left = state.chosen.filter((handle) => !tried.includes(handle) || failed.includes(handle));
  return left.length === 0 ? { ...state, status: 'added' } : { chosen: left, status: 'ready' };
}

/**
 * Puts things in the cart one after another, since there is no way to add several at once. One that
 * fails does not stop the rest; the answer is what did not make it.
 */
export async function addInTurn<T>(
  things: readonly T[],
  add: (thing: T) => Promise<boolean>
): Promise<T[]> {
  const failed: T[] = [];
  for (const thing of things) {
    const isAdded = await add(thing).catch(() => false);
    if (!isAdded) failed.push(thing);
  }
  return failed;
}

/** What a visitor had on the desk, as it was kept; `null` when there is nothing to go by. */
export function readKept(stored: string | null): string[] | null {
  try {
    const list: unknown = JSON.parse(stored ?? 'null');
    return Array.isArray(list) && list.every((one) => typeof one === 'string') ? list : null;
  } catch {
    return null;
  }
}
