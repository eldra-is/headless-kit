import type { EldraWaitlistNotice, EldraWaitlistsClient } from '@eldrajs/sdk';
import type { UiMessages } from '../../messages/en-US';
import type { FormLayoutHeadingLevel } from '../form-layout/types';

/** What the form reads and posts through: `createEldraClient()`'s client, or anything shaped like its `waitlists`. */
export interface NotifyMeFormClient {
  waitlists: Pick<EldraWaitlistsClient, 'notice' | 'join'>;
}

/** Always `pending`: the platform gives one answer whether or not the address already waits. */
export interface NotifyMeFormSuccess {
  status: 'pending';
  /** The address the confirmation went to. */
  email: string;
  /** Whether the newsletter box was ticked. */
  newsletter: boolean;
}

/** `in-stock`, `launched` and `closed` are `409`s (`closed` hides the form), `rate-limited` a `429`, `refused` a `400`, `spam-check` the Turnstile refusal. */
export type NotifyMeFormFailureReason =
  | 'refused'
  | 'spam-check'
  | 'in-stock'
  | 'launched'
  | 'closed'
  | 'rate-limited'
  | 'unavailable';

export interface NotifyMeFormFailure {
  reason: NotifyMeFormFailureReason;
  cause?: unknown;
}

/** The parts `classes` restyles. The root is styled with `class`. */
export type NotifyMeFormPart =
  | 'form'
  | 'heading'
  | 'sentence'
  | 'dropLine'
  | 'field'
  | 'control'
  | 'newsletter'
  | 'turnstile'
  | 'error'
  | 'inStock'
  | 'submit'
  | 'success'
  | 'successTitle'
  | 'successMessage'
  | 'changeEmail';

export interface NotifyMeFormProps {
  /** Posts the sign-up, and reads the notice when there is no `notice`. */
  client: NotifyMeFormClient;
  /** The product the sold-out variant or the drop belongs to. */
  productId: string;
  /** The sold-out variant; changing it starts the form over. Leave it out with `dropId`. */
  variantId?: string;
  /** The product's upcoming drop (`catalog.getProductDrop`): the form signs up to its waiting list instead of a variant's. */
  dropId?: string;
  /** With `dropId`: the drop's quantity, stated in a line under the heading as the law asks. */
  quantity?: number;
  /** With `dropId`: when the drop goes on sale (ISO), stated in the same line in Iceland time. */
  launchAt?: string;
  /** The visitor's locale (`is-IS`): the words shown and the language of the mails. */
  locale: string;
  /** As `client.waitlists.notice()` answers it (with `{ kind: 'DROP' }` for a drop), read in your data loader so the form is server-rendered. */
  notice?: EldraWaitlistNotice | null;
  /** The product page's path, which the back-in-stock mail links to. Defaults to `location.pathname`. */
  pagePath?: string;
  /** The heading over the form. Defaults to the `notifyMeHeading` message; `null` draws none and names the form by its button. */
  heading?: string | null;
  /** The heading's element under the page's own headings. Defaults to `2`. */
  headingLevel?: FormLayoutHeadingLevel;
  /** The submit button's text. Defaults to the `notifyMeSubmit` message. */
  submitLabel?: string;
  messages?: Partial<UiMessages>;
  /** Per-part classes, appended to the part's own. */
  classes?: Partial<Record<NotifyMeFormPart, string>>;
}
