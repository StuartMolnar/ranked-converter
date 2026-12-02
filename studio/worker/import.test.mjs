import assert from 'node:assert/strict'
import test from 'node:test'
import {baselineSnapshots, snapshotErrors, baselineCatalog} from '../../frontend/lib/rank-content.ts'
import {prepareImport, processJob, reviewId} from './import.mjs'

const league = baselineSnapshots.find((entry) => entry.game === 'league')
function source() {
  return {...league, collectedAt: '2026-12-01T00:00:00Z', rows: league.rows.map(({label, share}) => ({label, share}))}
}

test('known source validates against the frozen roster and retains its measured month', () => {
  const {snapshot, reviews} = prepareImport(source(), [], [])
  assert.deepEqual(snapshotErrors(snapshot, baselineCatalog), [])
  assert.equal(snapshot.period, '2026-06')
  assert.equal(reviews.length, 0)
  assert.equal(snapshot._id.includes('.'), false, 'published snapshot should allow anonymous reads')
})

test('unknown labels retain neighboring context, map or dismiss only by an explicit decision', () => {
  const raw = source()
  const former = league.rows[1]
  raw.rows[1].label = 'Renamed Rank'
  const {snapshot, reviews: [review]} = prepareImport(raw, [], [])
  assert.equal(snapshot.rows[1].rankId, undefined)
  assert.equal(review.previousLabel, raw.rows[0].label)
  assert.equal(review.nextLabel, raw.rows[2].label)
  assert.equal(review._id, reviewId('league', ' RENAMED   Rank '))
  assert.ok(snapshotErrors(snapshot, baselineCatalog).length)
  const mapped = prepareImport(raw, [], [{...review, status: 'mapped', rankId: former.rankId}])
  assert.equal(mapped.snapshot.rows[1].rankId, former.rankId)
  assert.equal(mapped.reviews.length, 0)
  assert.throws(() => prepareImport(raw, [], [{...review, status: 'dismissed'}]), /full expected roster/)
})

test('empty, duplicate and incomplete tables fail before saving a live distribution', () => {
  const raw = source()
  assert.throws(() => prepareImport({...raw, rows: []}, [], []), /empty/)
  assert.throws(() => prepareImport({...raw, rows: [...raw.rows, raw.rows[0]]}, [], []), /duplicate/)
  assert.throws(() => prepareImport({...raw, rows: raw.rows.slice(1)}, [], []), /full expected roster/)
})

// A small store models the atomic create/patch/revision operations exercised by two workers.
function testClient() {
  const docs = new Map()
  let revision = 0
  const save = (doc) => {
    const saved = {...doc, _rev: String(++revision)}
    docs.set(saved._id, saved)
    return saved
  }
  const fail = () => { throw Object.assign(new Error('Revision conflict'), {statusCode: 409}) }
  function patch(id) {
    let rev
    let values
    let removed = []
    const p = {
      ifRevisionId(r) { rev = r; return p },
      set(fields) { values = fields; return p },
      unset(keys) { removed = keys; return p },
      commit() {
        const doc = docs.get(id)
        if (!doc || doc._rev !== rev) fail()
        const next = {...doc, ...values}
        removed.forEach((key) => { delete next[key] })
        return save(next)
      },
    }
    return p
  }
  return {
    docs, save, patch,
    getDocument: async (id) => docs.get(id),
    getDocuments: async (ids) => ids.map((id) => docs.get(id) || null),
    fetch: async () => ({definitions: [], decisions: [...docs.values()].filter((d) => d._type === 'rankReview')}),
    transaction() {
      const ops = []
      const tx = {
        create(doc) { ops.push(() => { if (docs.has(doc._id)) fail(); save(doc) }); return tx },
        createIfNotExists(doc) { ops.push(() => { if (!docs.has(doc._id)) save(doc) }); return tx },
        patch(id, fn) { ops.push(() => fn(patch(id)).commit()); return tx },
        async commit() {
          const before = new Map(docs)
          try { ops.forEach((apply) => apply()) } catch (e) {
            docs.clear()
            before.forEach((value, key) => docs.set(key, value))
            throw e
          }
        },
      }
      return tx
    },
  }
}
function enqueue(client, id) {
  return client.save({_id: id, _type: 'rankImportJob', game: 'league', requestedPeriod: '2026-06', status: 'queued'})
}

test('concurrent claims and repeat imports preserve an editor correction and a published snapshot', async () => {
  const client = testClient()
  const job = enqueue(client, 'job1')
  const results = await Promise.all([processJob(client, job, source), processJob(client, job, source)])
  assert.deepEqual(results.sort(), ['completed', 'skipped'])
  const id = client.docs.get('job1').snapshotId
  const draft = client.docs.get('drafts.' + id)
  assert.ok(draft)
  assert.equal(client.docs.has(id), false)
  const rows = structuredClone(draft.rows)
  rows[0].correctedShare = rows[0].share + 0.01
  rows[0].reason = 'Source verification'
  const edited = client.save({...draft, rows})
  assert.equal(await processJob(client, enqueue(client, 'job2'), source), 'completed')
  assert.deepEqual(client.docs.get(draft._id), edited)
  client.docs.delete(draft._id)
  const published = client.save({...edited, _id: id})
  await processJob(client, enqueue(client, 'job3'), source)
  assert.equal(client.docs.has(draft._id), false)
  assert.deepEqual(client.docs.get(id), published)
})

test('failed, stale and superseded jobs leave live data intact', async () => {
  const client = testClient()
  const stale = client.save({_id: 'stale', game: 'league', status: 'running', leaseUntil: '2000-01-01T00:00:00Z'})
  assert.equal(await processJob(client, stale, source), 'completed')
  const expired = enqueue(client, 'other')
  assert.equal(await processJob(client, expired, () => {
    client.save({...expired, status: 'running', leaseUntil: '2200-01-01T00:00:00Z'})
    return source()
  }), 'skipped')
  assert.equal(client.docs.get('other').status, 'running')
  const invalid = enqueue(client, 'bad')
  assert.equal(await processJob(client, invalid, () => ({...source(), rows: []})), 'failed')
  assert.match(client.docs.get('bad').message, /empty/)
})

test('historical imports use ranks active in that month, and missing an active division fails', () => {
  const newRank = {_type: 'rankDefinition', _id: 'rank-league-example', game: 'league', name: 'Example', order: 150, fromPeriod: '2026-07'}
  assert.equal(prepareImport(source(), [newRank], []).snapshot.expectedRankIds.includes(newRank._id), false)
  assert.throws(() => prepareImport({...source(), period: '2026-08'}, [newRank], []), /full expected roster/)
})

test('a changed source proposes a new draft over a published period and never replaces in-progress edits', async () => {
  const client = testClient()
  const published = client.save({...league, caveat: 'Original context', rows: league.rows.map((r, i) =>
    i === 1 ? {...r, correctedShare: r.share + 0.01, reason: 'Verified'} : {...r})})
  const updated = () => {
    const raw = source()
    raw.rows[0].share += 0.01
    raw.rows[1].share -= 0.01
    return raw
  }
  assert.equal(await processJob(client, enqueue(client, 'first'), updated), 'completed')
  const draft = client.docs.get('drafts.' + published._id)
  assert.equal(draft.rows[1].correctedShare, published.rows[1].correctedShare)
  assert.equal(draft.caveat, published.caveat)
  const next = () => {
    const raw = updated()
    raw.rows[2].label = 'Changed label'
    return raw
  }
  assert.equal(await processJob(client, enqueue(client, 'second'), next), 'failed')
  assert.match(client.docs.get('second').message, /Changed label/)
  assert.equal(client.docs.has(reviewId('league', 'Changed label')), false)
  assert.deepEqual(client.docs.get(draft._id), draft)
  assert.deepEqual(client.docs.get(published._id), published)
})

test('a review resolved while the draft is being prepared is re-read before commit', async () => {
  const client = testClient()
  const raw = source()
  raw.rows[0].label = 'Renamed Challenger'
  const id = reviewId(raw.game, raw.rows[0].label)
  const open = client.save({_id: id, _type: 'rankReview', game: raw.game, label: raw.rows[0].label, status: 'open'})
  const transaction = client.transaction.bind(client)
  let first = true
  client.transaction = () => {
    const tx = transaction()
    const commit = tx.commit.bind(tx)
    tx.commit = async () => {
      if (first) {
        first = false
        client.save({...open, status: 'mapped', rankId: league.rows[0].rankId})
      }
      await commit()
    }
    return tx
  }
  assert.equal(await processJob(client, enqueue(client, 'race'), () => raw), 'completed')
  const draft = client.docs.get('drafts.' + league._id)
  assert.equal(draft.rows[0].rankId, league.rows[0].rankId)
  assert.equal(client.docs.get(id).status, 'mapped')
})

test('a single review tracks open drafts across source months', async () => {
  const client = testClient()
  for (const period of ['2026-06', '2026-07']) {
    const job = client.save({...enqueue(client, period), requestedPeriod: period})
    const value = {...source(), period}
    value.rows[0].label = 'Unknown'
    assert.equal(await processJob(client, job, () => value), 'completed')
  }
  const issues = [...client.docs.values()].filter((doc) => doc._type === 'rankReview')
  assert.equal(issues.length, 1)
  assert.equal(issues[0].pendingDraftIds.length, 2)
})
