import type { EldraFormField } from '@eldrajs/sdk';
import type { Ref } from 'vue';

/** The field types a form definition carries (the platform's `site/v1/forms` contract). */
export type StorefrontFormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'consent'
  | 'number'
  | 'url'
  | 'date';

/**
 * A form field with its text already resolved to the active content locale (`pickLocalized` in
 * `forms.ts`): a block renders strings, never a per-locale map.
 */
export interface StorefrontFormField {
  /** The key of this field's value in a submission and of its messages in a `422`. */
  id: string;
  type: StorefrontFormFieldType;
  required: boolean;
  label: string;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  validation?: EldraFormField['validation'];
  /** The merchant's sentence under the field. */
  helpText?: string;
  /** Where its first answer comes from: the address, or the title of the page. */
  prefill?: EldraFormField['prefill'];
}

/** A form as the platform serves it (`GET /site/v1/forms/{key}`), localized for the page. */
export interface StorefrontFormDefinition {
  key: string;
  name: string;
  fields: StorefrontFormField[];
  /** A field name a person never fills: render it off-screen and send its value as `hp`. */
  honeypotField: string;
  /** Cloudflare Turnstile site key; `null` when the merchant has not turned it on. */
  turnstileSiteKey: string | null;
  /** The merchant's confirmation text. */
  successMessage: string;
  /** Where to send the visitor after a success, or `null` to stay and show the message. */
  successRedirect: string | null;
  /**
   * The consent sentence of a subscribing form, in the page's locale, `{shop}` already replaced.
   * `''` when the form does not subscribe. Rendered as plain text beside the submit button.
   */
  consentText: string;
}

export interface StorefrontFormSubmitInput {
  /** `fieldId` to the entered value; a checkbox is a boolean, every other type a string. */
  values: Record<string, string | boolean>;
  turnstileToken?: string;
  /** The honeypot field's value. */
  hp?: string;
}

/**
 * What a submission came to. `invalid` carries the platform's own field-keyed messages (the
 * `422` body), which a form shows inline under each field; every other failure is a reason the
 * visitor can act on. `pending` on a success means a confirmation email (double opt-in) is on its
 * way, so a block says "check your inbox" rather than "you're subscribed".
 */
export type StorefrontFormSubmitResult =
  | { ok: true; pending: boolean }
  | { ok: false; reason: 'invalid'; errors: Record<string, string[]>; form: string[] }
  | { ok: false; reason: 'rate-limited' | 'too-large' | 'unavailable' | 'unsupported' };

/** A form's definition as it is being read; in a shop a `StorefrontResult`, which has more. */
export interface StorefrontFormRead {
  data: Ref<StorefrontFormDefinition | null>;
  pending: Ref<boolean>;
  error: Ref<string | null>;
  refresh: () => Promise<void>;
}

export interface StorefrontForms {
  /**
   * The definition of the form `key` names, in the page's content locale. Baked into the site at
   * build time when the build could read it (`@eldrajs/theme-nuxt`'s `forms` read); fetched when a
   * visitor opens the page otherwise. `data` stays `null` for a key the platform does not know
   * (`error` is then set), and a block renders nothing for it rather than an empty form.
   */
  definition(key: Ref<string>): StorefrontFormRead;
  /**
   * Sends one submission. Never throws: a refusal is a `{ ok: false, reason }`. With the theme's
   * `formsEndpoint` configured the submission goes there instead of the platform
   * (`{ kind: 'form', key, values, locale, pagePath }` as JSON, any 2xx is a success).
   */
  submit(key: string, input: StorefrontFormSubmitInput): Promise<StorefrontFormSubmitResult>;
}
