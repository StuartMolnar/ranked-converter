import {defineField} from 'sanity'
import {isRegion, regionLabels} from '../../frontend/lib/rank-content'

export const apiVersion = '2025-02-19'
export const games = [
  {title: 'League of Legends', value: 'league'},
  {title: 'Valorant', value: 'valorant'},
]

export const regionOptions = Object.entries(regionLabels).map(([value, title]) => ({value, title}))

function regionTitle(region: unknown) {
  return isRegion(region) ? regionLabels[region] : 'Unknown region'
}

export function snapshotScope(region: unknown, mode: unknown) {
  if (region === 'all' && mode !== 'regional') return 'All regions · Esports Tales archive'
  return regionTitle(region)
}

export const regionField = defineField({
  name: 'region', title: 'Region', type: 'string', options: {list: regionOptions}, readOnly: true,
})

export const sourceModeField = defineField({
  name: 'sourceMode', type: 'string', title: 'Source type', readOnly: true, hidden: ({value}) => !value,
  options: {list: [{value: 'regional', title: 'Regional counts'}, {value: 'archive', title: 'Monthly archive'}]},
})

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
