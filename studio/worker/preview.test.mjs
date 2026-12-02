import test from 'node:test'
import assert from 'node:assert/strict'
import {baselineSnapshots, snapshotId} from '../../frontend/lib/rank-content.ts'
import {compareSnapshotVersions} from '../components/snapshot-comparison.ts'

function month(game, period, draft = false) {
  const doc = structuredClone(baselineSnapshots.find((s) => s.game === game))
  doc.period = period
  doc._id = (draft ? 'drafts.' : '') + snapshotId(game, doc.region, doc.queue, period)
  return doc
}

test('a same-month draft correction updates the proposed midpoint and keeps the published view intact', () => {
  const draft = month('league', '2026-06', true)
  draft.rows[0].correctedShare = draft.rows[0].share + 0.05
  draft.rows[0].reason = 'Checked the original table'
  const result = compareSnapshotVersions(draft, {ranks: [], published: [], drafts: []})
  assert.equal(result.current.period, '2026-06')
  assert.equal(result.targetIsDraft, false)
  assert.notEqual(result.proposed.league.ranks[0].topEnd, result.current.datasets.league.ranks[0].topEnd)
})

test('only same-month peers may complete a proposed comparison; two drafts are labeled', () => {
  const draft = month('league', '2026-10', true)
  const source = {ranks: [], published: [month('valorant', '2026-09')], drafts: []}
  assert.match(compareSnapshotVersions(draft, source).errors[0], /other game's all-region ladder for 2026-10/)
  const peer = month('valorant', '2026-10', true)
  const paired = compareSnapshotVersions(draft, {...source, drafts: [peer]})
  assert.equal(paired.targetIsDraft, true)
  assert.equal(paired.current.period, '2026-06')
  assert.equal(paired.proposed.league.period, paired.proposed.valorant.period)
  const publishedPeer = month('valorant', '2026-10')
  assert.equal(compareSnapshotVersions(draft, {...source, published: [publishedPeer], drafts: [peer]}).targetIsDraft, false)
})

test('invalid draft cannot look publishable in the preview', () => {
  const draft = month('valorant', '2026-06', true)
  draft.rows[0].rankId = undefined
  assert.match(compareSnapshotVersions(draft, {ranks: [], published: [], drafts: []}).errors.join(' '), /resolve/i)
})
