import {defineField} from 'sanity'

export const apiVersion = '2025-02-19'
export const games = [
  {title: 'League of Legends', value: 'league'},
  {title: 'Valorant', value: 'valorant'},
]

export const gameField = defineField({
  name: 'game', title: 'Game', type: 'string',
  options: {list: games}, validation: rule => rule.required(),
})

export const periodField = defineField({
  name: 'period', title: 'Measurement month', type: 'string',
  description: 'Use YYYY-MM for the month the source measured.',
  validation: rule => rule.required().regex(/^\d{4}-(0[1-9]|1[0-2])$/, {name: 'YYYY-MM'}),
})

export const sourceUrlField = defineField({
  name: 'sourceUrl', title: 'Source link', type: 'url',
  validation: rule => rule.required().uri({scheme: ['https']}),
})
