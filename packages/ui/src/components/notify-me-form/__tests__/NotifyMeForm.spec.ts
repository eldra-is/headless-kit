import type { EldraWaitlistJoinInput, EldraWaitlistNotice } from '@eldrajs/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { isIS } from '../../../messages/is-IS';
import { axe } from '../../../test/axe';
import { mountWith } from '../../../test/mount';
import { resetTurnstileLoaderForTests, type TurnstileApi } from '../../site-form/turnstile';
import NotifyMeForm from '../NotifyMeForm.vue';
import type { NotifyMeFormClient } from '../types';

const NOTICE: EldraWaitlistNotice = {
  show: true,
  version: '2026-12-07',
  sentence: {
    'is-IS':
      'Við sendum þér póst til að staðfesta netfangið. Þú færð svo einn póst þegar varan kemur aftur.',
    'en-US':
      "We'll email you a link to confirm your address, then one email when this is back in stock.",
  },
  newsletterLabel: {
    'is-IS': 'Já takk, sendið mér líka fréttir og tilboð frá Prófunarbúð í tölvupósti',
    'en-US': 'Yes, also send me news and offers from Prófunarbúð by email',
  },
};

function problem(status: number, errorId: string, errors?: Record<string, unknown>): Error {
  return Object.assign(new Error('refused'), { status, errorId, errors });
}

function clientWith(join: (input: EldraWaitlistJoinInput) => Promise<unknown>, notice = NOTICE) {
  const waitlists = {
    notice: vi.fn(async () => notice),
    join: vi.fn(join),
  };
  return { client: { waitlists } as unknown as NotifyMeFormClient, waitlists };
}

const settle = async () => {
  for (let tick = 0; tick < 4; tick += 1) await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

function mountForm(client: NotifyMeFormClient, props: Record<string, unknown> = {}) {
  return mountWith(NotifyMeForm, {
    props: {
      client,
      productId: 'p-1',
      variantId: 'v-1',
      locale: 'en-US',
      pagePath: '/products/tee',
      ...props,
    } as never,
  });
}

async function fill(wrapper: ReturnType<typeof mountForm>, email: string) {
  await wrapper.find('input[type="email"]').setValue(email);
}

async function submit(wrapper: ReturnType<typeof mountForm>) {
  await wrapper.find('form').trigger('submit');
  await settle();
}

afterEach(() => {
  document.body.innerHTML = '';
  delete (window as { turnstile?: TurnstileApi }).turnstile;
  resetTurnstileLoaderForTests();
});

describe('NotifyMeForm', () => {
  it('reads the notice and shows its sentence and an unticked newsletter box', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();

    expect(waitlists.notice).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("We'll email you a link to confirm your address");
    const box = wrapper.find('input[type="checkbox"]');
    expect((box.element as HTMLInputElement).checked).toBe(false);
    expect(wrapper.text()).toContain('Yes, also send me news and offers from Prófunarbúð by email');
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('draws nothing while the shop takes no sign-ups', async () => {
    const { client } = clientWith(async () => ({ status: 'pending' }), { show: false });
    const wrapper = mountForm(client);
    await settle();
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('uses a notice read on the server and does not read it again', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client, { notice: NOTICE, locale: 'is-IS', messages: isIS });
    await settle();
    expect(waitlists.notice).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Láttu mig vita');
    expect(wrapper.text()).toContain('Við sendum þér póst til að staðfesta netfangið.');
    expect(wrapper.find('h2').text()).toBe('Uppselt');
  });

  it('sends the notice version, the variant and the newsletter choice, and says check your inbox', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, '  a@b.is ');
    await wrapper.find('input[type="checkbox"]').setValue(true);
    await submit(wrapper);

    expect(waitlists.join).toHaveBeenCalledWith({
      productId: 'p-1',
      variantId: 'v-1',
      email: 'a@b.is',
      locale: 'en-US',
      pagePath: '/products/tee',
      noticeVersion: '2026-12-07',
      newsletter: true,
    });
    expect(wrapper.emitted('success')).toEqual([
      [{ status: 'pending', email: 'a@b.is', newsletter: true }],
    ]);
    const success = wrapper.find('[data-part="success"]');
    expect(success.text()).toContain('Check your inbox');
    expect(success.find('strong').text()).toBe('a@b.is');
    expect(success.find('[data-part="successNewsletter"]').text()).toContain(
      'also signs you up for the shop’s news'
    );
    expect(document.activeElement).toBe(success.element);
  });

  it('shows the same pending state whatever the platform answers, so nobody learns who waits', async () => {
    const { client } = clientWith(async () => ({ status: 'waiting' }));
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    const success = wrapper.find('[data-part="success"]');
    expect(success.text()).toContain('Check your inbox');
    expect(success.text()).not.toContain('on the list');
    expect(wrapper.emitted('success')?.[0]?.[0]).toMatchObject({ status: 'pending' });
  });

  it('says nothing about news when the box was left unticked', async () => {
    const { client } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    const success = wrapper.find('[data-part="success"]');
    expect(success.exists()).toBe(true);
    expect(success.find('[data-part="successNewsletter"]').exists()).toBe(false);
    expect(success.text()).not.toMatch(/news/i);
  });

  it('goes back to the form with the address kept to fix a typo', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.si');
    await submit(wrapper);
    await wrapper.find('[data-part="changeEmail"]').trigger('click');
    expect(wrapper.find('form').exists()).toBe(true);
    expect((wrapper.find('input[type="email"]').element as HTMLInputElement).value).toBe('a@b.si');
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(waitlists.join).toHaveBeenCalledTimes(2);
    expect(waitlists.join.mock.calls[1]![0]).toMatchObject({ email: 'a@b.is' });
  });

  it('heads the form with Sold out by default, and with no heading when told so', async () => {
    const { client } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    expect(wrapper.find('h2').text()).toBe('Sold out');
    expect(wrapper.find('form').attributes('aria-labelledby')).toBeDefined();
    await wrapper.setProps({ heading: null } as never);
    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.find('form').attributes('aria-label')).toBe('Notify me');
  });

  it('sends what a bot typed into the hidden field, and no hp for a person', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(waitlists.join.mock.calls[0]![0]).not.toHaveProperty('hp');

    await wrapper.find('[data-part="changeEmail"]').trigger('click');
    const trap = wrapper.find('input[name="website"]');
    expect(trap.attributes('tabindex')).toBe('-1');
    expect(trap.element.closest('[aria-hidden="true"]')).not.toBeNull();
    await trap.setValue('spam');
    await submit(wrapper);
    expect(waitlists.join.mock.calls[1]![0]).toMatchObject({ hp: 'spam' });
  });

  it('refuses an empty or malformed address without sending', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    await submit(wrapper);
    expect(wrapper.text()).toContain('This field is required.');
    await fill(wrapper, 'not-an-address');
    await submit(wrapper);
    expect(wrapper.text()).toContain('Enter a valid email address.');
    expect(waitlists.join).not.toHaveBeenCalled();
  });

  it('tells the variant is back as news, not as an error, and emits in-stock', async () => {
    const { client } = clientWith(async () => {
      throw problem(409, 'MARKETING_WAITLIST_IN_STOCK');
    });
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    const notice = wrapper.find('[data-part="inStock"]');
    expect(notice.text()).toBe('This is back in stock. Reload the page to buy it.');
    expect(notice.attributes('role')).toBe('status');
    expect(wrapper.find('[data-part="errorSummary"]').exists()).toBe(false);
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.emitted('error')?.[0]?.[0]).toMatchObject({ reason: 'in-stock' });
  });

  it('hides itself when the shop stopped taking sign-ups', async () => {
    const { client } = clientWith(async () => {
      throw problem(409, 'MARKETING_WAITLIST_CLOSED');
    });
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.emitted('error')?.[0]?.[0]).toMatchObject({ reason: 'closed' });
  });

  it('puts the platform refusal of the address on the field', async () => {
    const { client } = clientWith(async () => {
      throw problem(400, 'MARKETING_WAITLIST_INVALID', { field: 'email', detail: 'bad' });
    });
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(wrapper.find('input[type="email"]').attributes('aria-invalid')).toBe('true');
    expect(wrapper.text()).toContain('Enter a valid email address.');
  });

  it('starts over for another variant', async () => {
    const { client } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(wrapper.find('[data-part="success"]').exists()).toBe(true);
    await wrapper.setProps({ variantId: 'v-2' } as never);
    expect(wrapper.find('form').exists()).toBe(true);
  });
});

describe('NotifyMeForm: a drop', () => {
  const dropProps = { variantId: undefined, dropId: 'd-1' };

  it('reads the drop list words and signs up to the drop, not a variant', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client, dropProps);
    await settle();
    expect(waitlists.notice).toHaveBeenCalledWith(undefined, { kind: 'DROP' });
    expect(wrapper.find('h2').text()).toBe('Coming soon');
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);

    const sent = waitlists.join.mock.calls[0]![0];
    expect(sent.dropId).toBe('d-1');
    expect('variantId' in sent).toBe(false);
    expect(wrapper.find('[data-part="successMessage"]').text()).toContain(
      'when you can buy, before everyone else'
    );
  });

  it('states the quantity and the launch in Iceland time when given, and nothing when not', async () => {
    const { client } = clientWith(async () => ({ status: 'pending' }));
    const launch = { quantity: 1200, launchAt: '2026-12-12T12:00:00Z' };
    const english = mountForm(client, { ...dropProps, ...launch });
    await settle();
    expect(english.find('[data-part="dropLine"]').text()).toBe(
      '1,200 units go on sale on Dec 12 at 12:00.'
    );

    const icelandic = mountForm(client, {
      ...dropProps,
      ...launch,
      locale: 'is-IS',
      messages: isIS,
    });
    await settle();
    expect(icelandic.find('[data-part="dropLine"]').text()).toBe(
      '1.200 stk. fara í sölu 12. des. kl. 12:00.'
    );

    const quantityOnly = mountForm(client, { ...dropProps, quantity: 100 });
    await settle();
    expect(quantityOnly.find('[data-part="dropLine"]').text()).toBe('100 units available.');

    const bare = mountForm(client, dropProps);
    const variant = mountForm(client, launch);
    await settle();
    expect(bare.find('[data-part="dropLine"]').exists()).toBe(false);
    expect(variant.find('[data-part="dropLine"]').exists()).toBe(false);
  });

  it('reads the variant list words for a variant', async () => {
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }));
    mountForm(client);
    await settle();
    expect(waitlists.notice).toHaveBeenCalledWith(undefined, undefined);
  });

  it('tells the drop opened as news and emits launched', async () => {
    const { client } = clientWith(async () => {
      throw problem(409, 'MARKETING_WAITLIST_DROP_LAUNCHED');
    });
    const wrapper = mountForm(client, dropProps);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(wrapper.find('[data-part="inStock"]').text()).toBe(
      'This is on sale now. Reload the page to buy it.'
    );
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.emitted('error')?.[0]?.[0]).toMatchObject({ reason: 'launched' });
  });

  it('starts over for another drop', async () => {
    const { client } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client, dropProps);
    await settle();
    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    await wrapper.setProps({ dropId: 'd-2' } as never);
    expect(wrapper.find('form').exists()).toBe(true);
  });

  it('has Icelandic words for each drop state', () => {
    expect(isIS.notifyMeDropHeading).toBe('Væntanlegt');
    expect(isIS.notifyMeDropPendingMessage).toBeTruthy();
    expect(isIS.notifyMeDropOpen).toBeTruthy();
  });
});

describe('NotifyMeForm: Turnstile', () => {
  const WITH_TURNSTILE: EldraWaitlistNotice = {
    ...NOTICE,
    turnstileSiteKey: '0x4AAAAAAA-site-key',
  };

  function stubTurnstile() {
    const options: Array<{ callback: (token: string) => void; sitekey: string }> = [];
    const api = {
      render: vi.fn((_element: HTMLElement, rendered: (typeof options)[number]) => {
        options.push(rendered);
        return 'widget-1';
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    (window as { turnstile?: TurnstileApi }).turnstile = api as unknown as TurnstileApi;
    return { api, options };
  }

  beforeEach(() => {
    vi.spyOn(document.head, 'append').mockImplementation(() => undefined);
  });

  it('loads no widget when the notice has no site key', async () => {
    const { api } = stubTurnstile();
    const { client } = clientWith(async () => ({ status: 'pending' }));
    const wrapper = mountForm(client);
    await settle();
    expect(wrapper.find('[data-part="turnstile"]').exists()).toBe(false);
    expect(api.render).not.toHaveBeenCalled();
  });

  it('asks for the spam check, then sends its token', async () => {
    const { api, options } = stubTurnstile();
    const { client, waitlists } = clientWith(async () => ({ status: 'pending' }), WITH_TURNSTILE);
    const wrapper = mountForm(client);
    await settle();
    expect(api.render.mock.calls[0]![0]).toBe(wrapper.find('[data-part="turnstile"]').element);
    expect(options[0]!.sitekey).toBe('0x4AAAAAAA-site-key');

    await fill(wrapper, 'a@b.is');
    await submit(wrapper);
    expect(waitlists.join).not.toHaveBeenCalled();
    expect(wrapper.find('[data-part="errorSummary"]').text()).toContain(
      'Complete the spam check and try again.'
    );

    options[0]!.callback('turnstile-token');
    await submit(wrapper);
    expect(waitlists.join.mock.calls[0]![0]).toMatchObject({ turnstileToken: 'turnstile-token' });
  });

  it('shows the platform refusal of the token and asks for a fresh one', async () => {
    const { api, options } = stubTurnstile();
    const { client } = clientWith(async () => {
      throw problem(400, 'MARKETING_WAITLIST_INVALID', {
        field: 'turnstileToken',
        detail: 'The spam check failed. Try again.',
      });
    }, WITH_TURNSTILE);
    const wrapper = mountForm(client);
    await settle();
    await fill(wrapper, 'a@b.is');
    options[0]!.callback('spent-token');
    await submit(wrapper);
    expect(wrapper.find('[data-part="errorSummary"]').text()).toContain(
      'The spam check failed. Try again.'
    );
    expect(wrapper.find('input[type="email"]').attributes('aria-invalid')).not.toBe('true');
    expect(api.reset).toHaveBeenCalledWith('widget-1');
    expect(wrapper.emitted('error')?.[0]?.[0]).toMatchObject({ reason: 'spam-check' });
  });
});
