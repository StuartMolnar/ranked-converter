import test from 'node:test'
import assert from 'node:assert/strict'
import {baselineSnapshots, snapshotId, withTopPercent} from '../../frontend/lib/rank-content.ts'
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


function regionSnapshot(game, region, sourceMode, period, draft = false) {
  const snapshot = month(game, period, draft)
  const counts = snapshot.rows.map(row => Math.round(row.share * 1000))
  const playerCount = counts.reduce((sum, count) => sum + count, 0)
  const rows = snapshot.rows.map((row, i) => ({...row, count: counts[i], share: counts[i] * 100 / playerCount}))
  return {
    ...snapshot, region, sourceMode, rows: withTopPercent(rows), playerCount,
    measuredAt: period + '-15T00:00:00Z', platform: 'pc', coverage: 'Test region ' + region,
    _id: (draft ? 'drafts.' : '') + snapshotId(game, region, snapshot.queue, period, sourceMode),
  }
}

test('regional previews stay within the selected region and use the corrected cumulative cutoff', () => {
  const leagueEU = regionSnapshot('league', 'eu', 'regional', '2026-11', true)
  leagueEU.rows[0].correctedTopPercent = 0.03
  leagueEU.rows[0].reason = 'Confirmed the Challenger cutoff'
  const valorantNA = regionSnapshot('valorant', 'na', 'regional', '2026-11')
  assert.match(compareSnapshotVersions(leagueEU, {ranks: [], published: [valorantNA], drafts: []}).errors[0], /Europe/)
  const valorantEU = regionSnapshot('valorant', 'eu', 'regional', '2026-11', true)
  const result = compareSnapshotVersions(leagueEU, {ranks: [], published: [valorantNA], drafts: [valorantEU]})
  assert.equal(result.current, undefined)
  assert.equal(result.proposed.league.ranks[0].topEnd, 0.03)
  assert.equal(result.proposed.league.ranks[1].topStart, 0.03)
  assert.equal(result.targetIsDraft, true)
  assert.equal(result.targetId, valorantEU._id.replace('drafts.', ''))
})

test('a tracked all-regions preview cannot borrow the bundled archive counterpart for its month', () => {
  const draft = regionSnapshot('league', 'all', 'regional', '2026-06', true)
  const source = {ranks: [], published: [], drafts: []}
  assert.match(compareSnapshotVersions(draft, source).errors[0], /same source type/)
  const counterpart = regionSnapshot('valorant', 'all', 'regional', '2026-06', true)
  const paired = compareSnapshotVersions(draft, {...source, drafts: [counterpart]})
  assert.equal(paired.targetIsDraft, true)
  assert.equal(paired.targetId, counterpart._id.replace('drafts.', ''))
})

test('the archive preview identifies a tracked pair that takes priority on the published site', () => {
  const archive = month('league', '2026-06', true)
  const published = ['league', 'valorant'].map(game => regionSnapshot(game, 'all', 'regional', '2026-06'))
  const result = compareSnapshotVersions(archive, {ranks: [], published, drafts: []})
  assert.equal(result.trackedPairPreferred, true)
  assert.equal(result.current.snapshots.league.sourceMode, 'regional')
  assert.equal(result.proposed.league.scope, 'Solo queue · All regions')
})
