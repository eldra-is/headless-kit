import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import Button from '../components/button/Button.vue';
import FieldWrapper from '../components/field-wrapper/FieldWrapper.vue';
import Link from '../components/link/Link.vue';
import FieldCheckbox from './FieldCheckbox.vue';
import FieldInput from './FieldInput.vue';
import FieldSelect from './FieldSelect.vue';
import FieldTextarea from './FieldTextarea.vue';
import Form from './Form.vue';
import { defineValidationRules } from './defineRules';

// What an app does once where it starts; the Rules story uses the kit's rule strings.
defineValidationRules();

/**
 * The optional `@eldrajs/ui/vee-validate` entry. One story per shape the design spec's Form layout
 * section draws with a real form behind it: the inline newsletter, the single-column contact form,
 * and a form carrying the server's own field errors.
 */
const meta = {
  title: 'Forms/Form',
  component: Form,
  tags: ['autodocs'],
  argTypes: {
    classes: { table: { disable: true } },
    validationSchema: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          '`Form` is `FormLayout` with a vee-validate form behind it, from the optional',
          '`@eldrajs/ui/vee-validate` entry. Every `FormLayout` prop passes straight through, so the',
          'layout, the heading, the actions row and the two-column container query are the ones the',
          'agnostic component ships; what this adds is `useForm`, a `submit` that only fires with',
          'valid values, the error summary, and somewhere for a server response to attach to.',
          '',
          '```ts',
          "import { Form, FieldInput } from '@eldrajs/ui/vee-validate';",
          "import { FieldWrapper, Button } from '@eldrajs/ui';",
          '```',
          '',
          '**The `FieldWrapper` pattern.** A `Field*` renders **only** the control — the label, the',
          "help text and the error row are the `FieldWrapper`'s, exactly as they are without",
          "validation. So the message reaches the wrapper through the form's default slot:",
          '',
          '```vue',
          '<Form :validation-schema="schema" @submit="send">',
          '  <template #default="{ errors }">',
          '    <FieldWrapper label="Email address" :error="errors.email">',
          '      <FieldInput name="email" type="email" rules="required|email" />',
          '    </FieldWrapper>',
          '  </template>',
          '  <template #actions>',
          '    <Button variant="primary" type="submit">Send</Button>',
          '  </template>',
          '</Form>',
          '```',
          '',
          'Vue refuses a `v-slot` on the component when named slot templates are also children, so the',
          'fields go in an explicit `<template #default="{ errors }">` whenever there is an actions',
          'row — which there almost always is.',
          '',
          "`errors` is keyed by each field's `name`, and it holds only the messages that should",
          '**show**: a field appears there once it has been touched or the form has been submitted.',
          'That is the same gate each `Field*` puts on its own `aria-invalid`, so the wrapper and the',
          'control cannot disagree. The other slot props are `values`, `meta`, `isSubmitting` and',
          '`submitCount`.',
          '',
          '**Three controls draw their own error row** when they stand *outside* a `FieldWrapper` —',
          '`FieldRadioGroup`, `FieldCheckboxGroup` and `FieldQuantityStepper`, the three agnostic',
          'components that own an `error` prop. Inside a wrapper they stay quiet and the wrapper says',
          'it once.',
          '',
          "**`name` and `path`.** `name` is the control's native form field name, and by default the",
          "field's path as well. The one control where the two differ is `FieldVariantPicker`: a",
          '`VariantPicker`\'s `name` is the *visible* option name ("Size", "Colour"), so `path` says',
          'where the value lives — `<FieldVariantPicker name="Size" path="size" />` keeps the legend',
          'reading "Size" while `values.size` holds the choice.',
          '',
          '**Validation.** Either a form-level `validationSchema` (a vee-validate rule map, or a typed',
          'schema through yup / `@vee-validate/zod`) or `rules` on each `Field*`. `label` on a',
          '`Field*` is the name a rule message uses for it, not a visible label.',
          '',
          "**Rules.** `defineValidationRules()`, called once where the app starts, registers the kit's",
          'own rules under `@vee-validate/rules`\' names, so `rules="required|email|max:254"` reads',
          'as it does in Eldra Studio. A `required` rule puts the `*` on the wrapper and native',
          '`required` on the control; a `max` rule sets `maxlength`. The messages are the',
          "package's own (`ruleRequired`, `ruleEmail`…), in the field's locale; `ruleMessages`",
          'words one rule differently for one field. See the Rules story.',
          '',
          '**When a field validates.** When it loses focus and when the form is submitted. A typed',
          'field (`FieldInput`, `FieldTextarea`…) never validates while typing, so no message appears',
          'under a half-typed value and one already showing stays until the next blur or submit. A',
          'choice field (`FieldCheckbox`, `FieldSelect`…) also validates on each change, because one',
          'click is the whole value. Three props per `Field*` change that: `validateOnBlur` (default',
          '`true`), `validateOnValueUpdate` (default `false` typed, `true` choice; the message',
          'follows every change once the field is touched or the form submitted) and',
          '`validateOnMount` (default `false`; validates and shows the message at once). See the',
          'four "Validation" stories.',
          '',
          "**Submit.** `submit` fires with `(values, ctx)` — vee-validate's own submission context, so",
          '`ctx.resetForm()` and `ctx.setErrors()` are to hand — and never with values that failed',
          'validation. A failed attempt emits `invalid` with the messages instead, after focus has',
          'already moved to the first invalid field. `submitting` comes from `isSubmitting`, so the',
          'primary button goes busy and the other actions disable themselves; because `submit` is an',
          'event rather than an awaited handler, bind `submitting` yourself for a request you own.',
          '',
          "**Error summary.** After a failed submit the spec's alert box appears above the fields",
          'with a link to each error (the link text *is* the message; the link points at the',
          "control's own id, which is the one the `FieldWrapper` generated). Fill the `errorSummary`",
          'slot to replace the list — the box, its border and its icon are still drawn for you.',
          '',
          '**Server errors.** `apiErrors` is a `{ [name]: message }` map applied with `setErrors`.',
          'Each entry disappears the moment its own field changes, because a server error is a',
          'statement about the value that was sent. A `Field*` can read the same map through',
          '`API_ERRORS_KEY` outside a `Form`.',
          '',
          "**Success.** `successMessage` is announced in the form's polite live region after a submit",
          'passes validation. It is never visible — replacing the form with a confirmation, or',
          'navigating, is still the page\'s job (spec "Form layout" → States, Success).',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof Form>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Rule functions, so the stories need no `defineRule` set-up and no rule-string parser. */
const email = (value: unknown) =>
  (typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) ||
  'Enter an email like name@example.com.';

const required = (message: string) => (value: unknown) =>
  (typeof value === 'string' ? value.trim() !== '' : Boolean(value)) || message;

/**
 * Rule strings and objects, with no `required` prop anywhere: the wrappers take their `*` from the
 * rules, the name field its `maxlength`, and the email field words its `required` rule its own way.
 */
export const Rules: Story = {
  args: { heading: 'Ask the studio' },
  render: (args) => ({
    components: { Form, FieldWrapper, FieldInput, FieldTextarea, Button },
    setup: () => ({ args, orderRules: { regex: /^[0-9]{4,8}$/ } }),
    template: `
      <div class="max-w-narrow">
        <Form v-bind="args">
          <template #default="{ errors }">
          <FieldWrapper label="Name" :error="errors.name">
            <FieldInput name="name" autocomplete="name" rules="required|max:80" />
          </FieldWrapper>
          <FieldWrapper label="Email address" :error="errors.email">
            <FieldInput
              name="email"
              type="email"
              autocomplete="email"
              rules="required|email|max:254"
              :rule-messages="{ required: 'Enter the address we should reply to.' }"
            />
          </FieldWrapper>
          <FieldWrapper label="Order number" optional :error="errors.order">
            <FieldInput name="order" :rules="orderRules" inputmode="numeric" />
          </FieldWrapper>
          <FieldWrapper label="Message" :error="errors.message">
            <FieldTextarea name="message" :rules="{ required: true, min: 10, max: 2000 }" />
          </FieldWrapper>
          </template>
          <template #actions>
            <Button variant="primary" type="submit" label="Sending">Send message</Button>
          </template>
        </Form>
      </div>
    `,
  }),
};

/**
 * The inline newsletter row, validated. One `FieldWrapper`, one `FieldInput`, one button — and the
 * error takes a full-width row below both, which is the inline layout's own geometry.
 */
export const Newsletter: Story = {
  args: { layout: 'inline', ariaLabel: 'Newsletter sign-up' },
  render: (args) => ({
    components: { Form, FieldWrapper, FieldInput, Button },
    setup: () => ({ args, email }),
    template: `
      <div class="max-w-narrow">
        <Form v-bind="args" success-message="Thanks, you're subscribed.">
          <template #default="{ errors }">
          <FieldWrapper
            label="Email address"
            :error="errors.email"
            help="One letter a month: new glazes, restocks and studio notes. Unsubscribe anytime."
          >
            <FieldInput
              name="email"
              :rules="email"
              label="Email address"
              type="email"
              placeholder="you@example.com"
              autocomplete="email"
            />
          </FieldWrapper>
          </template>
          <template #actions>
            <Button variant="primary" type="submit" label="Subscribing">Subscribe</Button>
          </template>
        </Form>
      </div>
    `,
  }),
};

/**
 * The single-column contact form with real `FieldWrapper`s: each one takes its message from the
 * form's `errors` slot prop, so the label, the help text, the required mark and the error row are
 * the agnostic wrapper's, and the `Field*` inside renders only the control.
 */
export const Contact: Story = {
  args: { heading: 'Ask the studio' },
  render: (args) => ({
    components: {
      Form,
      FieldWrapper,
      FieldInput,
      FieldTextarea,
      FieldSelect,
      FieldCheckbox,
      Button,
    },
    setup: () => ({
      args,
      schema: {
        name: required('Enter your name.'),
        email,
        topic: required('Choose what your message is about.'),
        message: required('Write your message.'),
        consent: required('Agree to be contacted so we can reply.'),
      },
      topics: [
        { value: 'order', label: 'An order' },
        { value: 'wholesale', label: 'Wholesale' },
        { value: 'workshops', label: 'Workshops' },
      ],
    }),
    template: `
      <div class="max-w-narrow">
        <Form v-bind="args" :validation-schema="schema">
          <template #default="{ errors }">
          <FieldWrapper label="Name" required :error="errors.name">
            <FieldInput name="name" autocomplete="name" />
          </FieldWrapper>

          <FieldWrapper label="Email address" required :error="errors.email">
            <FieldInput name="email" type="email" autocomplete="email" />
          </FieldWrapper>

          <FieldWrapper label="What is it about?" required :error="errors.topic">
            <FieldSelect name="topic" :options="topics" placeholder="Choose a topic" />
          </FieldWrapper>

          <FieldWrapper label="Message" required :error="errors.message">
            <FieldTextarea
              name="message"
              placeholder="Questions about sizing, glazes or a wholesale order"
            />
          </FieldWrapper>

          <!-- The spec's single-consent shape: \`group\` keeps the sentence beside the box (a
               \`<legend>\` is not a \`<label>\`), and the wrapper still owns the error row. -->
          <FieldWrapper group label="Consent" required :error="errors.consent">
            <FieldCheckbox name="consent">Yes, the studio may email me back</FieldCheckbox>
          </FieldWrapper>
          </template>

          <template #actions>
            <Button variant="primary" type="submit" label="Sending your message">Send message</Button>
          </template>
        </Form>
      </div>
    `,
  }),
};

/**
 * The server answered. `apiErrors` attaches each message to the field it belongs to rather than to
 * a banner over the form, and each one clears the moment its own field changes.
 */
export const ApiErrors: Story = {
  args: { layout: 'two', heading: 'Create your account' },
  render: (args) => ({
    components: { Form, FieldWrapper, FieldInput, Button, Link },
    setup: () => ({
      args,
      apiErrors: ref<Record<string, string>>({
        email: 'That address already has an account.',
        postcode: 'We do not deliver to this postcode yet.',
      }),
      initialValues: {
        first: 'Maren',
        last: 'Holt',
        email: 'maren@example.com',
        postcode: 'BS1 4XE',
      },
    }),
    template: `
      <div class="max-w-3xl">
        <Form
          v-bind="args"
          :api-errors="apiErrors"
          :initial-values="initialValues"
        >
          <template #default="{ errors }">
          <FieldWrapper label="First name" required :error="errors.first">
            <FieldInput name="first" autocomplete="given-name" />
          </FieldWrapper>
          <FieldWrapper label="Last name" required :error="errors.last">
            <FieldInput name="last" autocomplete="family-name" />
          </FieldWrapper>
          <FieldWrapper label="Email address" required full :error="errors.email">
            <FieldInput name="email" type="email" autocomplete="email" />
          </FieldWrapper>
          <FieldWrapper label="Postcode" required :error="errors.postcode">
            <FieldInput name="postcode" autocomplete="postal-code" />
          </FieldWrapper>
          </template>
          <template #actions>
            <Link href="/basket" variant="standalone">Return to basket</Link>
            <Button variant="primary" type="submit" label="Creating your account">Create account</Button>
          </template>
        </Form>
      </div>
    `,
  }),
};

/**
 * The three validation props, one story per mode. Each form is the same two fields, so the only
 * difference is when a message appears: type an invalid value, leave the field, fix it, submit.
 */
function validationStory(
  fieldProps: Record<string, boolean>,
  note: string,
  initialValues: Record<string, string> = {}
): Story {
  return {
    args: { ariaLabel: 'Validation timing' },
    render: (args) => ({
      components: { Form, FieldWrapper, FieldInput, FieldCheckbox, Button },
      setup: () => ({ args, email, required, fieldProps, note, initialValues }),
      template: `
        <div class="max-w-narrow flex flex-col gap-4">
          <p class="text-body-sm text-muted">{{ note }}</p>
          <Form v-bind="args" :initial-values="initialValues">
            <template #default="{ errors }">
              <FieldWrapper label="Name" required :error="errors.name">
                <FieldInput
                  name="name"
                  :rules="required('Enter your name.')"
                  autocomplete="off"
                  v-bind="fieldProps"
                />
              </FieldWrapper>
              <FieldWrapper label="Email address" required :error="errors.email">
                <FieldInput
                  name="email"
                  :rules="email"
                  type="text"
                  autocomplete="off"
                  v-bind="fieldProps"
                />
              </FieldWrapper>
              <FieldCheckbox
                name="terms"
                :rules="required('Accept the terms to continue.')"
                :error="errors.terms"
                v-bind="fieldProps"
              >
                I accept the terms
              </FieldCheckbox>
            </template>
            <template #actions>
              <Button variant="primary" type="submit" label="Sending">Send</Button>
            </template>
          </Form>
        </div>
      `,
    }),
  };
}

/** The defaults: a field validates when it is left and when the form is submitted. */
export const ValidationOnBlur: Story = {
  name: 'Validation: on blur (default)',
  ...validationStory(
    {},
    'Defaults. Nothing appears while you type in a text field: its message appears when you leave it, stays while you fix it, and goes when you leave it again. The checkbox is a choice, so after a submit its message goes the moment you tick it.'
  ),
};

/** `validateOnValueUpdate`: the message follows every change once the field has been touched. */
export const ValidationLive: Story = {
  name: 'Validation: live (validateOnValueUpdate)',
  ...validationStory(
    { validateOnValueUpdate: true },
    'validate-on-value-update on every field. Nothing appears on the first pass through a field; once you have left it (or submitted), its message follows every keystroke.'
  ),
};

/** `validateOnBlur: false`: nothing until the form is submitted. */
export const ValidationOnSubmit: Story = {
  name: 'Validation: on submit only (validateOnBlur off)',
  ...validationStory(
    { validateOnBlur: false, validateOnValueUpdate: false },
    ':validate-on-blur="false" and :validate-on-value-update="false" on every field. Leaving a field shows nothing. Messages appear when you submit, and change only at the next submit.'
  ),
};

/** `validateOnMount`: validated and shown at once, for a form opened on values already wrong. */
export const ValidationOnMount: Story = {
  name: 'Validation: on mount (validateOnMount)',
  ...validationStory(
    { validateOnMount: true },
    'validate-on-mount. The stored email address is wrong and says so as soon as the form opens; from there it behaves like the default.',
    { name: 'Maren Holt', email: 'maren.example.com' }
  ),
};
