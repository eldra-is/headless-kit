import { describe, expect, it } from 'vitest';
import { formPrefill, type EldraFormPrefillField } from '../formPrefill';

const field = (over: Partial<EldraFormPrefillField>): EldraFormPrefillField => ({
  id: 'room',
  type: 'text',
  prefill: 'query',
  ...over,
});
const from = (
  over: Partial<EldraFormPrefillField>,
  search: string,
  pageTitle = ''
): string | undefined => formPrefill([field(over)], { search, pageTitle }).room;

describe('formPrefill', () => {
  it('fills a marked field from the address, and no other', () => {
    const fields = [field({}), field({ id: 'name', prefill: undefined })];
    expect(formPrefill(fields, { search: '?room=Sea+room&name=Eve&other=x' })).toEqual({
      room: 'Sea room',
    });
  });

  it('never fills an email, a phone number or a consent, whatever the mark says', () => {
    for (const type of ['email', 'phone', 'checkbox', 'consent'] as const) {
      expect(from({ type }, '?room=true')).toBeUndefined();
    }
  });

  it("fills in the page's title", () => {
    expect(from({ prefill: 'pageTitle' }, '', ' Sea room ')).toBe('Sea room');
    expect(from({ prefill: 'pageTitle', type: 'number' }, '', '12')).toBeUndefined();
  });

  it('takes an option by its value or by its name in any language', () => {
    const options = [
      { value: 'sea', label: { 'en-US': 'Sea room', 'is-IS': 'Sjávarherbergi' } },
      { value: 'loft', label: 'Loft' },
    ];
    expect(from({ type: 'select', options }, '?room=sea')).toBe('sea');
    expect(from({ type: 'select', options }, '?room=sj%C3%A1varherbergi')).toBe('sea');
    expect(from({ type: 'select', options }, '?room=loft')).toBe('loft');
    expect(from({ type: 'select', options }, '?room=cellar')).toBeUndefined();
  });

  it('leaves out what the field would refuse', () => {
    expect(from({ type: 'number' }, '?room=3,5')).toBe('3,5');
    expect(from({ type: 'number' }, '?room=many')).toBeUndefined();
    expect(from({ type: 'date' }, '?room=2027-02-28')).toBe('2027-02-28');
    expect(from({ type: 'date' }, '?room=2027-02-30')).toBeUndefined();
    expect(from({ type: 'url' }, '?room=javascript:alert(1)')).toBeUndefined();
    expect(from({ validation: { maxLength: 3 } }, '?room=abcdef')).toBe('abc');
    expect(from({}, '?room=a%0Ab%00')).toBe('a b');
  });
});
