import assert from 'node:assert/strict'
import test from 'node:test'
import { baselineCatalog, baselineSnapshots } from '../lib/rank-content.ts'
import { rankPageContent } from '../lib/rank-reader.ts'

test('publishes badges and explanations without requiring a new monthly snapshot', () => {
  const gold = baselineCatalog.find(rank => rank.name === 'Gold II')!
  const data = rankPageContent({ ranks: [{
    ...gold, iconUrl: 'https://cdn.sanity.io/images/exampleid/production/badge-96x96.png',
    explanation: 'Gold is the fourth named tier in this ladder.',
  }] })
  assert.equal(data.editions[0].period, '2026-06')
  assert.equal(data.ranks[0].game, 'league')
  assert.match(data.ranks[0].iconUrl!, /^https:\/\/cdn.sanity.io\/images\//)
  assert.match(data.ranks[0].explanation!, /Gold/)
  const unsafe = rankPageContent({ ranks: [{ ...gold, iconUrl: 'https://other.invalid/badge.png' }] })
  assert.deepEqual(unsafe.ranks, [])
})

test('unpaired months stay off the public selector, and source metadata belongs to its selected month', () => {
  const snapshots = baselineSnapshots.map(snapshot => ({ ...snapshot, period: '2026-07',
    _id: snapshot._id.replace('2026-06','2026-07'), collectedAt: '2026-08-01T12:00:00Z', caveat: 'This is an example.'
  }))
  assert.equal(rankPageContent({snapshots: snapshots.slice(0,1)}).editions.length, 1)
  const [newer, earlier] = rankPageContent({snapshots}).editions
  assert.equal(newer.datasets.league.collectedAt, '2026-08-01T12:00:00Z')
  assert.equal(newer.datasets.valorant.caveat, 'This is an example.')
  assert.equal(earlier.datasets.league.collectedAt, null)
})

test('accepts sourced contextual notes and complete FAQs independently', () => {
  const good = {_id: 'note1', game: 'league' as const, fromPeriod: '2026-06', text: 'A sourced note.', sourceUrl: 'https://example.org/notes'}
  const faqs = [{question:'What does percentile mean?', answer:'The share of ranked players.'}]
  const data = rankPageContent({notes: [good, {...good, sourceUrl:'javascript:alert(1)'}, {...good,toPeriod:'2026-05'}], faqs:[...faqs, {question:'',answer:'Missing question.'}]})
  assert.deepEqual(data.notes, [good])
  assert.deepEqual(data.faqs, faqs)
})
