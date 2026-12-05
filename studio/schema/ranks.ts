import {defineArrayMember, defineField, defineType} from 'sanity'
import {mergeCatalog, normalizeRankLabel, snapshotErrors, type Rank, type RankSnapshot} from '../../frontend/lib/rank-content'
import {apiVersion, gameField, periodField, regionField, sourceModeField, snapshotScope, sourceUrlField} from './fields'
import {ImportedTopInput, RankRowPreview} from '../components/RankRow'

export const rankDefinition = defineType({
  name: 'rankDefinition', title: 'Rank', type: 'document',
  fields: [
    {...gameField, readOnly: true},
    defineField({name: 'name', title: 'Division name', type: 'string', validation: rule => rule.required().min(1)}),
    defineField({name: 'order', title: 'Ladder position', type: 'number', description: 'Smaller numbers are stronger. Existing divisions are spaced 100 apart so you can insert new ranks between them.', validation: rule => rule.required()}),
    defineField({name: 'fromPeriod', title: 'First active month', type: 'string',
      description: 'Optional YYYY-MM. The importer expects this rank starting in this month.',
      validation: rule => rule.regex(/^\d{4}-(0[1-9]|1[0-2])$/, {name: 'YYYY-MM'})}),
    defineField({name: 'toPeriod', title: 'Last active month', type: 'string',
      description: 'Leave blank for a current division. Enter YYYY-MM when a division retires.',
      validation: rule => rule.regex(/^\d{4}-(0[1-9]|1[0-2])$/, {name: 'YYYY-MM'}).custom((end, context) =>
        !end || !context.document?.fromPeriod || end >= String(context.document.fromPeriod) || 'The last month must be on or after the first month.')}),
    defineField({name: 'icon', title: 'Rank badge', type: 'image', description: 'Upload the badge for this game and division. The converter shows its built-in crest until you publish an image.'}),
    defineField({name: 'aliases', title: 'Other names used by sources', type: 'array', of: [{type: 'string'}], options: {layout: 'tags'}, validation: rule => rule.unique()}),
    defineField({name: 'explanation', title: 'Rank explanation', description: 'Optional context shown to players who see this rank.', type: 'text', rows: 2, validation: rule => rule.max(500)}),
  ],
  preview: {select: {title: 'name', subtitle: 'game', media: 'icon'}},
  validation: rule => rule.custom(async (value, context) => {
    if (!value?.name || !value.game || typeof value.order !== 'number') return true
    const rank = value as unknown as Rank
    const id = rank._id.replace(/^drafts\./, '')
    if (!id.startsWith(`rank-${rank.game}-`)) return 'Create a division from Rank catalog so it receives a permanent game-specific ID.'
    const labels = [rank.name, ...(rank.aliases || [])].map(normalizeRankLabel)
    if (labels.some(label => !label) || new Set(labels).size !== labels.length) return 'Give this division a unique name and distinct, nonempty aliases.'
    const docs = await context.getClient({apiVersion}).withConfig({perspective: 'published'}).fetch<Rank[]>('*[_type == "rankDefinition" && game == $game]', {game: rank.game})
    const others = mergeCatalog(docs).filter(other => other.game === rank.game && other._id !== id)
    if (others.some(other => other.order === rank.order)) return 'Another division already uses this ladder position.'
    if (others.some(other => [other.name, ...(other.aliases || [])].some(label => labels.includes(normalizeRankLabel(label))))) return 'One of these names already belongs to another division in this game.'
    return true
  }),
})

const snapshotRow = defineArrayMember({
  name: 'rankRow', title: 'Rank percentile', type: 'object',
  components: {preview: RankRowPreview},
  fields: [
    defineField({name: 'label', title: 'Source label', type: 'string', readOnly: true}),
    defineField({name: 'topPercent', title: 'Imported top % (this rank or higher)', type: 'number', readOnly: true,
      components: {input: ImportedTopInput},
      description: 'Includes every stronger division and this division. For example, 10% above Platinum plus 5% in Platinum puts Platinum at top 15%.'}),
    defineField({name: 'correctedTopPercent', title: 'Corrected top % (this rank or higher)', type: 'number',
      description: 'Override this cutoff and give a reason below. It must fall between the neighboring cutoffs. The weakest rank ends at 100%.',
      validation: rule => rule.positive().max(100)}),
    defineField({name: 'reason', title: 'Reason for correction', type: 'string'}),
    defineField({name: 'share', title: 'Source share in this division (%)', type: 'number', readOnly: true,
      description: 'The original percentage for this division alone, kept for checking the source.'}),
    defineField({name: 'count', title: 'Source player count in this division', type: 'number', readOnly: true,
      hidden: ({value}) => value == null}),
    defineField({name: 'rankId', title: 'Catalog division ID', type: 'string', readOnly: true}),
    defineField({name: 'dismissed', title: 'Dismissed source row', type: 'boolean', hidden: ({value}) => !value, readOnly: true}),
    defineField({name: 'correctedShare', title: 'Earlier correction to this division’s share (%)', type: 'number',
      hidden: ({value}) => value == null, description: 'This correction was saved using the earlier share-based editor.',
      validation: rule => rule.positive().max(100)}),
  ],
  preview: {
    select: {title: 'label', rowKey: '_key', rawTop: 'topPercent', override: 'correctedTopPercent', legacyCorrection: 'correctedShare', dismissed: 'dismissed', rank: 'rankId'},
    prepare: selection => selection,
  },
})

export const rankSnapshot = defineType({
  name: 'rankSnapshot', title: 'Distribution snapshot', type: 'document',
  fields: [
    {...gameField, readOnly: true}, {...periodField, readOnly: true},
    regionField,
    defineField({name: 'coverage', type: 'string', title: 'Source coverage', readOnly: true, hidden: ({value}) => !value}),
    defineField({name: 'platform', type: 'string', title: 'Platform', readOnly: true, hidden: ({value}) => !value}),
    defineField({name: 'act', type: 'string', title: 'Valorant act', readOnly: true, hidden: ({value}) => !value}),
    defineField({name: 'playerCount', type: 'number', title: 'Ranked accounts counted', readOnly: true, hidden: ({value}) => value == null}),
    defineField({name: 'queue', type: 'string', title: 'Queue', readOnly: true}),
    defineField({name: 'sourceName', type: 'string', title: 'Source', readOnly: true}),
    {...sourceUrlField, readOnly: true},
    defineField({name: 'sourceUrls', type: 'array', title: 'Contributing source tables', of: [{type: 'url'}],
      readOnly: true, hidden: ({value}) => !Array.isArray(value) || value.length === 0}),
    sourceModeField,
    defineField({name: 'measuredAt', type: 'datetime', title: 'Source observation time', readOnly: true, hidden: ({value}) => !value}),
    defineField({name: 'collectedAt', type: 'datetime', title: 'Collected at', readOnly: true}),
    defineField({name: 'expectedRankIds', type: 'array', of: [{type: 'string'}], hidden: true, readOnly: true}),
    defineField({name: 'caveat', type: 'text', title: 'Public source note', rows: 2, validation: rule => rule.max(600)}),
    defineField({name: 'rows', type: 'array', title: 'Top % by division', description: 'Each cutoff includes this division and everyone above it. For a whole tier, read its weakest division, such as League Platinum IV or Valorant Platinum 1.', of: [snapshotRow], options: {sortable: false, disableActions: ['add','addAfter','addBefore','remove','duplicate']}}),
  ],
  preview: {
    select: {game: 'game', month: 'period', region: 'region', queue: 'queue', mode: 'sourceMode'},
    prepare: ({game,month,region,queue,mode}) => ({title: `${game === 'league' ? 'League of Legends' : 'Valorant'} · ${month}`, subtitle: `${snapshotScope(region, mode)} · ${queue}`}),
  },
  validation: rule => rule.custom(async (value, context) => {
    if (!value) return true
    if (!Array.isArray(value.rows) || !Array.isArray(value.expectedRankIds)) return 'A complete imported distribution is required.'
    const client = context.getClient({apiVersion}).withConfig({perspective: 'published'})
    const catalog = mergeCatalog(await client.fetch<Rank[]>('*[_type == "rankDefinition"]'))
    return snapshotErrors(value as unknown as RankSnapshot, catalog).join(' ') || true
  }),
})

export const rankNote = defineType({
  name: 'rankNote', title: 'Ladder-change note', type: 'document',
  fields: [gameField, {...periodField, name: 'fromPeriod', title: 'Starting month'},
    defineField({name: 'toPeriod', title: 'Ending month', description: 'Leave blank to show only in the starting month.', type: 'string',
      validation: rule => rule.regex(/^\d{4}-(0[1-9]|1[0-2])$/, {name: 'YYYY-MM'}).custom((end, context) => !end || !context.document?.fromPeriod || end >= String(context.document.fromPeriod) || 'Enter the starting month or a later month.')}),
    defineField({name: 'text', type: 'text', title: 'What changed?', validation: rule => rule.required().min(4).max(600)}), sourceUrlField],
  preview: {select: {title: 'text', subtitle: 'fromPeriod'}},
})

export const rankReview = defineType({
  name: 'rankReview', title: 'Unrecognized rank', type: 'document',
  fields: [
    {...gameField, readOnly: true},
    ...['label', 'previousLabel', 'nextLabel','status','rankId'].map((name, index) => defineField({
      name, title: ['Source label', 'Previous source row', 'Next source row', 'Decision', 'Catalog division ID'][index], type: 'string', readOnly: true,
    })),
    {...sourceUrlField, readOnly: true},
    defineField({name: 'pendingDraftIds', type: 'array', of: [{type: 'string'}], hidden: true, readOnly: true}),
  ],
  preview: {select: {title: 'label', subtitle: 'game'}},
})

export const rankImportJob = defineType({
  name: 'rankImportJob', title: 'Scraper run', type: 'document', readOnly: true,
  fields: [
    gameField, regionField, sourceModeField,
    {...periodField, name: 'requestedPeriod', title: 'Requested month', validation: rule => rule.regex(/^\d{4}-(0[1-9]|1[0-2])$/, {name: 'YYYY-MM'})},
    defineField({name: 'leaseUntil', title: 'Worker lease expiry', type: 'datetime', hidden: true}),
    ...['status','message','snapshotId'].map(name => defineField({name, type: 'string'})),
    ...['requestedAt','startedAt','finishedAt'].map(name => defineField({name, type: 'datetime'})),
  ],
  preview: {select: {title: 'game', subtitle: 'status'}},
})

export const rankRegionalImportJob = defineType({
  ...rankImportJob, name: 'rankRegionalImportJob', title: 'Regional scraper run',
})
