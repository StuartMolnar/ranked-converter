import {defineField, defineType} from 'sanity'

function minimumText(value: string | undefined, length: number) {
  return !value || value.trim().length >= length || `Write at least ${length} characters, excluding outer spaces.`
}

export const converterPage = defineType({
  name: 'converterPage',
  title: 'Converter page',
  type: 'document',
  fields: [
    defineField({
      name: 'introduction',
      title: 'Introduction',
      type: 'text',
      rows: 2,
      description: 'A short invitation below the main heading. Tell players what they can compare.',
      validation: (rule) => rule.required().max(180).custom((value) => minimumText(value, 15)),
    }),
    defineField({
      name: 'methodology',
      title: 'Methodology note',
      type: 'text',
      rows: 3,
      description: 'Add context to the methodology section. Explain how to interpret a comparison.',
      validation: (rule) => rule.required().max(420).custom((value) => minimumText(value, 30)),
    }),
    defineField({
      name: 'faqs', title: 'Frequently asked questions', type: 'array',
      of: [{name: 'faq', type: 'object', fields: [
        defineField({name: 'question', type: 'string', title: 'Question', validation: rule => rule.required().max(180)}),
        defineField({name: 'answer', type: 'text', title: 'Answer', rows: 3, validation: rule => rule.required().max(1200)}),
      ], preview: {select: {title: 'question', subtitle: 'answer'}}}],
    }),
  ],
  preview: {prepare: () => ({title: 'Converter page'})},
})
