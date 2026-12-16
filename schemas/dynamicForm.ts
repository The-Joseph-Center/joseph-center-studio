import { defineType, defineField } from 'sanity';
import { HiClipboardDocumentList } from 'react-icons/hi2';

// CMS-driven form document. Field shape mirrors what
// netlify/functions/submit-dynamic-form.ts and get-form.ts already query:
//   title, slug, active, activeDates{start,end}, description, fields[],
//   successMessage, notifyEmail.
//
// Used for seasonal forms (Easter Basket, Angel Tree) and any future
// editor-managed form that doesn't need bespoke server logic.
// Both boxes below name a question on this same form. They are free text, and
// a value that matches no question fails silently: the dashboard looks it up,
// finds nothing, and reports zero. That is exactly how the Angel Tree cap came
// to hold the string "98" — the number from the box beside it — while the
// estimate it feeds read as nothing for the whole of December.
//
// Checked, not constrained to a dropdown: the questions are edited in the same
// document, so a name can legitimately be typed before the question it points
// at exists. A warning says so without blocking the save.
const namesAQuestion = (Rule: any) =>
  Rule.custom((value: unknown, context: any) => {
    if (typeof value !== 'string' || value.trim() === '') return true;
    const names: string[] = (context?.document?.fields ?? [])
      .map((f: { name?: string }) => f?.name)
      .filter(Boolean);
    if (names.includes(value.trim())) return true;
    return (
      `No question on this form is called "${value}". ` +
      (names.length
        ? `The questions are: ${names.join(', ')}.`
        : 'This form has no questions yet.') +
      ' This box takes the name of a question, not a number.'
    );
  }).warning();

export default defineType({
  name: 'dynamicForm',
  title: 'Dynamic Form',
  type: 'document',
  icon: HiClipboardDocumentList,
  fields: [
    defineField({
      name: 'title',
      title: 'Form title',
      description: 'Shown in the green banner on the form page (e.g. "Easter Basket Order").',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      description: 'Used to reference this form in the URL/route props. e.g. "easter-basket-order".',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'active',
      title: 'Form is open',
      description: 'Uncheck to close the form and show an "unavailable" message instead.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'activeDates',
      title: 'Active date range (optional)',
      description: 'When set, the form is only open between these dates AND the "Form is open" toggle must be checked.',
      type: 'object',
      fields: [
        defineField({ name: 'start', title: 'Opens at', type: 'datetime' }),
        defineField({ name: 'end', title: 'Closes at', type: 'datetime' }),
      ],
    }),
    /**
     * A ceiling on how many can be served, for the forms where there is one.
     *
     * Angel Tree is the reason: the Center can buy for about 150 children, and
     * before this the form closed when somebody remembered to close it. The
     * count is derived from the submissions rather than stored, so it cannot
     * drift out of step with them.
     */
    defineField({
      name: 'cap',
      title: 'Limit on how many can be served (optional)',
      description:
        'Leave the limit blank for a form with no ceiling. When the limit is reached the form stops accepting sign-ups by itself.',
      type: 'object',
      options: { collapsible: true, collapsed: true },
      fields: [
        defineField({
          name: 'limit',
          title: 'Stop at',
          description: 'e.g. 150 children. Blank means no limit.',
          type: 'number',
          validation: (Rule) => Rule.min(1).integer(),
        }),
        defineField({
          name: 'countField',
          title: 'Count this field',
          description:
            'The field name whose numbers are added up — e.g. "childrenCount". Leave blank to count sign-ups instead of people. One sign-up is a family, so these are very different numbers.',
          type: 'string',
          validation: namesAQuestion,
        }),
        defineField({
          name: 'alreadyCounted',
          title: 'Counted before the form tracked it',
          description:
            'Added to the total. For a form that ran before the counting field existed, this is your own figure for everyone already signed up — the earlier submissions carry no number to add up. Set it once and leave it.',
          type: 'number',
          validation: (Rule) => Rule.min(0).integer(),
        }),
        defineField({
          name: 'estimateField',
          title: 'Use this answer as evidence',
          description:
            'Only to help decide the figure above: the sign-ups with no count are added up by this answer instead and reported in the dashboard. Never used to close the form — counting adults as children would shut the sign-up early and turn families away.',
          type: 'string',
          validation: namesAQuestion,
        }),
        defineField({
          name: 'fullMessage',
          title: 'What to say when it is full',
          description: 'Shown in place of the form. Leave blank for the default.',
          type: 'text',
          rows: 2,
        }),
      ],
    }),
    defineField({
      name: 'description',
      title: 'Description',
      description: 'Shown above the form fields. Plain text only.',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'fields',
      title: 'Form fields',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'formField',
          fields: [
            defineField({
              name: 'label',
              title: 'Label',
              type: 'string',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'name',
              title: 'Field name (key)',
              description: 'Used as the JSON key when the submission is stored. Use camelCase, no spaces. e.g. "firstName".',
              type: 'string',
              validation: (Rule) => Rule.required().regex(/^[a-zA-Z][a-zA-Z0-9]*$/, { name: 'camelCase identifier' }),
            }),
            defineField({
              name: 'type',
              title: 'Type',
              type: 'string',
              options: {
                list: [
                  { title: 'Text (single line)', value: 'text' },
                  { title: 'Email', value: 'email' },
                  { title: 'Phone', value: 'phone' },
                  { title: 'Number', value: 'number' },
                  { title: 'Textarea (multi-line)', value: 'textarea' },
                  { title: 'Select (dropdown)', value: 'select' },
                ],
                layout: 'dropdown',
              },
              initialValue: 'text',
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'required',
              title: 'Required',
              type: 'boolean',
              initialValue: false,
            }),
            defineField({
              name: 'options',
              title: 'Options',
              description: 'For Select fields only. One option per line.',
              type: 'array',
              of: [{ type: 'string' }],
              hidden: ({ parent }: any) => parent?.type !== 'select',
            }),
          ],
          preview: {
            select: { title: 'label', subtitle: 'type', required: 'required' },
            prepare: ({ title, subtitle, required }: { title?: string; subtitle?: string; required?: boolean }) => ({
              title: title || 'Field',
              subtitle: `${subtitle ?? 'text'}${required ? ' · required' : ''}`,
            }),
          },
        },
      ],
    }),
    defineField({
      name: 'successMessage',
      title: 'Success message',
      description: 'Shown after the form is successfully submitted.',
      type: 'text',
      rows: 2,
    }),
    defineField({
      name: 'notifyEmail',
      title: 'Notification email',
      description: 'Staff member who hears about submissions. Leave blank for no notifications at all — the submissions are still stored and visible in the dashboard.',
      type: 'string',
    }),
    defineField({
      name: 'notifyMode',
      title: 'How often to notify',
      description:
        'Every submission suits a form that needs answering. A weekly summary suits a seasonal sign-up, where what matters is the list rather than each arrival — it is sent on Fridays while the form is open, and once more after it closes.',
      type: 'string',
      options: {
        list: [
          { title: 'Every submission', value: 'each' },
          { title: 'Weekly summary, Fridays', value: 'weekly' },
        ],
        layout: 'radio',
      },
      initialValue: 'each',
    }),
  ],
  preview: {
    select: { title: 'title', active: 'active' },
    prepare: ({ title, active }: { title?: string; active?: boolean }) => ({
      title: title || 'Dynamic Form',
      subtitle: active ? 'Open' : 'Closed',
    }),
  },
});
