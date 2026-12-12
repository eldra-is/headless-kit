import { describe, expect, it } from 'vitest';
import { phoneText } from '../app/utils/phoneText';

describe('phoneText', () => {
  it('spaces a number of the shop’s own country the way the country writes it', () => {
    expect(phoneText('+3545812345', 'IS')).toBe('581 2345');
  });

  it('writes a number from another country with its dialling code', () => {
    expect(phoneText('+4532123456', 'IS')).toBe('+45 32 12 34 56');
  });

  it('reads a number saved before the phone field, without a dialling code, as the shop’s', () => {
    expect(phoneText('5812345', 'IS')).toBe('581 2345');
  });

  it('leaves text that is no number as it was', () => {
    expect(phoneText('ask at the desk', 'IS')).toBe('ask at the desk');
  });
});
