import { authorText } from './authorText';

/** "Sleeps 2, 26 m²" */
export const roomLine = (room: { guests?: string; size?: string }): string =>
  [room.guests, room.size].map(authorText).filter(Boolean).join(', ');
