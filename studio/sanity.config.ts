import {defineConfig, defineField, defineType} from 'sanity'
import {structureTool} from 'sanity/structure'
import {api} from './environment'

function minimumText(value: string | undefined, length: number) {
  return !value || value.trim().length >= length || `Write at least ${length} characters, excluding outer spaces.`
}

const converterPage = defineType({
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
  ],
  preview: {prepare: () => ({title: 'Converter page'})},
})

export default defineConfig({
  ...api,
  name: 'ranked-converter',
  title: 'Ranked Converter',
  plugins: [structureTool()],
  schema: {types: [converterPage]},
  document: {singletons: ['converterPage']},
})
