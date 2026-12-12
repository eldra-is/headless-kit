import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import type { EldraAddressLookup, EldraAddressSuggestion } from '@eldrajs/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { isIS } from '../../../messages/is-IS';
import { axe } from '../../../test/axe';
import { mountNarrow, mountWith } from '../../../test/mount';
import { panelOf } from '../../../test/popover';
import AddressFields from '../AddressFields.vue';

const TOWNS: Record<string, string> = { '101': 'Reykjavík', '201': 'Kópavogur', '600': 'Akureyri' };
const REGISTER: EldraAddressSuggestion[] = [
  { street: 'Bæjarlind 1', postcode: '201', city: 'Kópavogur' },
  { street: 'Bæjarlind 8', postcode: '201', city: 'Kópavogur' },
  { street: 'Bæjarlind 12', postcode: '201', city: 'Kópavogur' },
  { street: 'Laugavegur 1', postcode: '101', city: 'Reykjavík' },
];

/** The SDK's two reads over a fixed register, counting what is asked. */
function fakeLookup(): EldraAddressLookup & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    lookupPostcode: async (country, code) => {
      asked.push(`postcode ${country} ${code}`);
      return country === 'IS' && TOWNS[code] ? { city: TOWNS[code] } : null;
    },
    suggestAddresses: async (country, text) => {
      asked.push(`addresses ${country} ${text}`);
      if (country !== 'IS' || text.trim().length < 3) return [];
      const typed = text.trim().toLowerCase();
      return REGISTER.filter(({ street }) => street.toLowerCase().startsWith(typed));
    },
  };
}

const COUNTRIES = [
  { value: 'IS', label: 'Iceland' },
  { value: 'DK', label: 'Denmark' },
];

const mounted: VueWrapper[] = [];

/** A host binding every field with `v-model`, as a form does. */
function mountForm(props: Record<string, unknown> = {}, initial: Record<string, string> = {}) {
  const values = {
    country: ref(initial.country ?? 'IS'),
    street: ref(initial.street ?? ''),
    postcode: ref(initial.postcode ?? ''),
    city: ref(initial.city ?? ''),
  };
  const Host = defineComponent({
    setup: () => () =>
      h(AddressFields, {
        ...props,
        country: values.country.value,
        street: values.street.value,
        postcode: values.postcode.value,
        city: values.city.value,
        'onUpdate:country': (value: string) => (values.country.value = value),
        'onUpdate:street': (value: string) => (values.street.value = value),
        'onUpdate:postcode': (value: string) => (values.postcode.value = value),
        'onUpdate:city': (value: string) => (values.city.value = value),
      }),
  });
  const wrapper = mountWith(Host);
  mounted.push(wrapper as unknown as VueWrapper);
  return { wrapper, values };
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

type Mounted = ReturnType<typeof mountForm>['wrapper'];

const input = (wrapper: Mounted, field: string) =>
  wrapper.find<HTMLInputElement>(`input[name="${field}"]`);

/** What a person does: focus the field, type into it, and wait out the typing pause. */
async function type(wrapper: Mounted, field: string, text: string): Promise<void> {
  const target = input(wrapper, field);
  target.element.focus();
  await target.setValue(text);
  await vi.advanceTimersByTimeAsync(200);
  await flushPromises();
}

async function press(wrapper: Mounted, field: string, key: string): Promise<void> {
  input(wrapper, field).element.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  );
  await nextTick();
  await nextTick();
}

const rowsOf = (wrapper: Mounted) => {
  const panel = panelOf(input(wrapper, 'street').element);
  return panel.exists() ? panel.findAll('[role="option"]') : [];
};

describe('AddressFields', () => {
  it('labels each field and keeps the browser autofill tokens', async () => {
    const { wrapper } = mountForm({ countries: COUNTRIES, lookup: fakeLookup() });
    const labels = wrapper.findAll('label').map((label) => label.text());
    expect(labels).toEqual(expect.arrayContaining(['Country', 'Address', 'Postcode', 'Town']));
    expect(input(wrapper, 'street').attributes('autocomplete')).toBe('address-line1');
    expect(input(wrapper, 'postcode').attributes('autocomplete')).toBe('postal-code');
    expect(input(wrapper, 'city').attributes('autocomplete')).toBe('address-level2');
    expect(input(wrapper, 'street').attributes('role')).toBe('combobox');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('has no country field for one country, and a plain street without a lookup', () => {
    const { wrapper } = mountForm({ countries: [COUNTRIES[0]] });
    expect(wrapper.find('[data-testid="address-country"]').exists()).toBe(false);
    expect(input(wrapper, 'street').attributes('role')).toBeUndefined();
  });

  it('offers no suggestions where the country has no register', async () => {
    vi.useFakeTimers();
    const lookup = fakeLookup();
    const { wrapper } = mountForm({ countries: COUNTRIES, lookup }, { country: 'DK' });
    expect(input(wrapper, 'street').attributes('role')).toBeUndefined();
    await type(wrapper, 'street', 'Strøget 1');
    expect(lookup.asked).toEqual([]);
  });

  it('fills in the town of a whole postcode, never over a town typed by hand', async () => {
    vi.useFakeTimers();
    const lookup = fakeLookup();
    const { wrapper, values } = mountForm({ lookup });
    await type(wrapper, 'postcode', '60');
    expect(values.city.value).toBe('');
    await type(wrapper, 'postcode', '600');
    expect(values.city.value).toBe('Akureyri');
    // The filled-in town follows the postcode...
    await type(wrapper, 'postcode', '101');
    expect(values.city.value).toBe('Reykjavík');
    // ...until the person writes their own.
    await type(wrapper, 'city', 'Vesturbær');
    await type(wrapper, 'postcode', '201');
    expect(values.city.value).toBe('Vesturbær');
  });

  it('suggests addresses, and a pick with the keyboard fills the postcode and the town', async () => {
    vi.useFakeTimers();
    const lookup = fakeLookup();
    const { wrapper, values } = mountForm({ lookup });
    await type(wrapper, 'street', 'bæjarl');
    expect(rowsOf(wrapper).map((row) => row.text())).toEqual([
      'Bæjarlind 1201 Kópavogur',
      'Bæjarlind 8201 Kópavogur',
      'Bæjarlind 12201 Kópavogur',
    ]);
    const panel = panelOf(input(wrapper, 'street').element);
    expect(panel.text()).toContain('Based on information from HMS');
    await press(wrapper, 'street', 'ArrowDown');
    await press(wrapper, 'street', 'ArrowDown');
    await press(wrapper, 'street', 'Enter');
    await vi.advanceTimersByTimeAsync(200);
    await flushPromises();
    expect(values.street.value).toBe('Bæjarlind 8');
    expect(values.postcode.value).toBe('201');
    expect(values.city.value).toBe('Kópavogur');
  });

  it('fills in the postcode of an address typed out in full, once the field is left', async () => {
    vi.useFakeTimers();
    const { wrapper, values } = mountForm({ lookup: fakeLookup() });
    await type(wrapper, 'street', 'Laugavegur 1');
    expect(values.postcode.value).toBe('101');
    await type(wrapper, 'street', 'Bæjarlind 1');
    // "Bæjarlind 1" is the only row that says it, but the field still has focus and another row
    // is offered: it may be on its way to "Bæjarlind 12".
    expect(values.postcode.value).toBe('101');
    input(wrapper, 'street').element.blur();
    await flushPromises();
    // A postcode filled in for the person is replaced; one they typed would not be.
    expect(values.postcode.value).toBe('201');
  });

  it('never fills a postcode over one typed by hand', async () => {
    vi.useFakeTimers();
    const { wrapper, values } = mountForm({ lookup: fakeLookup() });
    await type(wrapper, 'postcode', '600');
    await type(wrapper, 'street', 'Laugavegur 1');
    input(wrapper, 'street').element.blur();
    await flushPromises();
    expect(values.postcode.value).toBe('600');
  });

  it('works without v-model, and shows the errors it is given', async () => {
    vi.useFakeTimers();
    const wrapper = mountNarrow(AddressFields, {
      props: {
        lookup: fakeLookup(),
        names: { street: 'addressLine1', postcode: 'postalCode' },
        errors: { street: 'Enter an address.' },
        required: true,
      },
    });
    mounted.push(wrapper as unknown as VueWrapper);
    const postcode = wrapper.find<HTMLInputElement>('input[name="postalCode"]');
    await postcode.setValue('600');
    await flushPromises();
    expect(wrapper.find<HTMLInputElement>('input[name="city"]').element.value).toBe('Akureyri');
    const street = wrapper.find('input[name="addressLine1"]');
    expect(street.attributes('aria-invalid')).toBe('true');
    expect(wrapper.text()).toContain('Enter an address.');
    vi.useRealTimers();
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('speaks Icelandic through the messages', () => {
    const { wrapper } = mountForm({ countries: COUNTRIES, messages: isIS });
    const labels = wrapper.findAll('label').map((label) => label.text());
    expect(labels).toEqual(expect.arrayContaining(['Land', 'Heimilisfang', 'Póstnúmer', 'Staður']));
  });

  it('puts the default slot after the street', () => {
    const wrapper = mountWith(AddressFields, {
      slots: { default: () => h('p', { 'data-testid': 'line-2' }, 'Line 2') },
    });
    mounted.push(wrapper as unknown as VueWrapper);
    const html = wrapper.html();
    expect(html.indexOf('line-2')).toBeGreaterThan(html.indexOf('name="street"'));
    expect(html.indexOf('line-2')).toBeLessThan(html.indexOf('name="postcode"'));
  });
});
