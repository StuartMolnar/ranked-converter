import {useState} from 'react'
import {Button, Card, Flex, Heading, Select, Stack, Text} from '@sanity/ui'
import {useClient, type SanityDocument} from 'sanity'
import {normalizeRankLabel, withTopPercent, type GameId, type Rank, type RankSnapshot} from '../../frontend/lib/rank-content'
import {apiVersion} from '../schema/fields'
import {CreateRank, useRankOptions} from './RankCatalog'

type Decision = 'mapped' | 'added' | 'dismissed'
type Review = SanityDocument & {game: GameId; label: string; status: string; sourceUrl?: string; previousLabel?: string; nextLabel?: string; pendingDraftIds?: string[]}

function sourceMonth(review: Review) {
  const periods = (review.pendingDraftIds || []).map(id => id.match(/-(\d{4}-(?:0[1-9]|1[0-2]))$/)?.[1]).filter(Boolean).sort()
  return periods[0]
}

function addExpectedRank(expected: string[], rank: Rank, roster: Rank[]) {
  if (expected.includes(rank._id)) return expected
  const position = expected.findIndex(id => {
    const neighbor = roster.find(entry => entry._id === id)
    return neighbor && neighbor.order > rank.order
  })
  const index = position < 0 ? expected.length : position
  return [...expected.slice(0, index), rank._id, ...expected.slice(index)]
}

export function ReviewResolution({document}: {document: {displayed: SanityDocument}}) {
  const review = document.displayed as Review
  const client = useClient({apiVersion})
  const {options, error: catalogError} = useRankOptions(review.game)
  const [rankId, setRankId] = useState('')
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState('')
  const rank = options.find(option => option._id === rankId)
  async function resolve(decision: Decision) {
    if ((decision !== 'dismissed' && !rank) || busy) return
    setBusy(true); setResult('')
    try {
      const api = client.withConfig({perspective: 'raw'})
      const current = await api.getDocument<Review>(review._id.replace(/^drafts\./, ''))
      if (!current || current.status !== 'open') throw Error('This item was already reviewed. Reopen Needs review to see the remaining labels.')
      const matchingDrafts = await api.fetch<(RankSnapshot & {_rev: string})[]>('*[_type == "rankSnapshot" && game == $game && _id in path("drafts.**")]', {game: review.game})
      const pending = (current.pendingDraftIds || []).filter(id => id.startsWith('drafts.'))
      const registeredDrafts = pending.length ? await api.getDocuments<RankSnapshot & {_rev: string}>(pending) : []
      const drafts = new Map(matchingDrafts.map(draft => [draft._id, draft]))
      pending.forEach((id, index) => {
        const draft = registeredDrafts[index]
        if (draft?.game === review.game && draft._type === 'rankSnapshot') drafts.set(id, draft)
        else drafts.delete(id)
      })
      const transaction = api.transaction()
      let changed = 0
      for (const draft of drafts.values()) {
        const sourceRow = draft.rows?.find(row => !row.rankId && !row.dismissed && normalizeRankLabel(row.label) === normalizeRankLabel(review.label))
        if (!sourceRow) continue
        if (decision === 'dismissed' && draft.sourceMode === 'regional' && (sourceRow.count ?? 0) > 0) {
          throw Error('This row contains ranked accounts. Map its label or add its division to keep those players in the regional total.')
        }
        if (rank && decision !== 'dismissed' && ((rank.fromPeriod && draft.period < rank.fromPeriod) || (rank.toPeriod && draft.period > rank.toPeriod))) {
          throw Error(`This division was outside its active months in ${draft.period}. Verify the source and its catalog dates before resolving the label.`)
        }
        if (decision === 'mapped' && rank && !draft.expectedRankIds.includes(rank._id)) {
          throw Error('This division is missing from the expected ladder. Choose “Add to ladder” to insert it in the affected drafts.')
        }
        const rows = draft.rows.map(row => {
          if (row.rankId || row.dismissed || normalizeRankLabel(row.label) !== normalizeRankLabel(review.label)) return row
          return decision === 'dismissed' ? {...row, dismissed: true} : {...row, rankId: rank!._id}
        })
        const expectedRankIds = rank && decision === 'added' ? addExpectedRank(draft.expectedRankIds, rank, options) : draft.expectedRankIds
        let updatedRows
        try {
          updatedRows = withTopPercent(rows)
        } catch {
          // Further review decisions can restore a complete distribution. Any
          // cutoffs from before this decision no longer describe the active rows.
          updatedRows = rows.map(({topPercent, ...row}) => row)
        }
        transaction.patch(draft._id, patch => patch.ifRevisionId(draft._rev).set({rows: updatedRows, expectedRankIds}))
        changed++
      }
      const update = decision === 'dismissed' ? {status: decision} : {status: decision, rankId: rank!._id}
      transaction.patch(current._id, patch => patch.ifRevisionId(current._rev).set(update).unset(['pendingDraftIds']))
      await transaction.commit({visibility: 'sync'})
      setResult(`Decision saved. Updated ${changed} snapshot draft${changed === 1 ? '' : 's'}.`)
    } catch (error) {setResult(error instanceof Error ? error.message : String(error))}
    finally {setBusy(false)}
  }
  const source = review.sourceUrl && /^https?:\/\//i.test(review.sourceUrl) ? review.sourceUrl : undefined
  return <Card padding={4}><Stack gap={4}>
    <Heading size={1}>{review.label}</Heading>
    <Text size={1}>{review.game === 'league' ? 'League of Legends' : 'Valorant'} · {review.status}</Text>
    {(review.previousLabel || review.nextLabel) && <Text size={1}>Source order: {[review.previousLabel, review.label, review.nextLabel].filter(Boolean).join(' → ')}</Text>}
    {source && <Text size={1}><a href={source} target="_blank" rel="noreferrer">Open the source table</a></Text>}
    {review.status === 'open' && <>
      <label><Stack gap={2}><Text size={1}>Division in the published catalog</Text>
        <Select value={rankId} onChange={e => setRankId(e.currentTarget.value)}><option value="">Select a division</option>
          {options.map(option => <option key={option._id} value={option._id}>{option.name} · position {option.order}</option>)}</Select>
      </Stack></label>
      <Flex wrap="wrap" gap={2}><Button text="Map label" tone="primary" disabled={busy || !rank} onClick={() => resolve('mapped')} />
        <Button text="Add to ladder" mode="ghost" disabled={busy || !rank} onClick={() => resolve('added')} />
        <Button text="Dismiss source row" mode="ghost" disabled={busy} onClick={() => resolve('dismissed')} /></Flex>
      <Text size={1} muted>Map a renamed label to an existing division. For a new division, publish its catalog entry, then add it to the ladder.</Text>
      <Button text={creating ? 'Close new division form' : 'Create a new division'} mode="ghost" onClick={() => setCreating(!creating)} />
      {creating && <CreateRank game={review.game} initialName={review.label} initialMonth={sourceMonth(review)} />}
    </>}
    {(catalogError || result) && <Text role="status" size={1}>{catalogError || result}</Text>}
  </Stack></Card>
}
