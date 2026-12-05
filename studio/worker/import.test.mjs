import assert from 'node:assert/strict'
import test from 'node:test'
import {baselineSnapshots, snapshotErrors, baselineCatalog} from '../../frontend/lib/rank-content.ts'
import {findJob, prepareImport, processJob, reviewId} from './import.mjs'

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

function regionalSource(region = 'eu', measuredAt = '2026-06-18T00:00:00Z') {
  const raw = source()
  // Ten percent in the first rank and five percent in the next rank.
  const counts = raw.rows.map((_, i) => i === 0 ? 1000 : i === 1 ? 500 : 100)
  counts[counts.length - 1] += 10000 - counts.reduce((a, b) => a + b)
  return {...raw, region, sourceMode: 'regional', sourceName: 'Example ladder', sourceUrl: 'https://example.org/ladder',
    platform: 'pc', coverage: region === 'eu' ? 'EU West + EU Nordic & East' : region,
    measuredAt, playerCount: 10000,
    rows: raw.rows.map(({label}, i) => ({label, share: counts[i] / 100, count: counts[i]})),
  }
}

test('regional snapshots capture inclusive percent from the top, sample counts and scope', () => {
  const raw = regionalSource()
  raw.sourceUrls = ['https://example.org/euw', 'https://example.org/eune']
  const {snapshot} = prepareImport(raw, [], [])
  assert.deepEqual(snapshot.sourceUrls, raw.sourceUrls)
  assert.throws(() => prepareImport({...raw, sourceUrls: ['http://example.org/euw']}, [], []), /attribution/)
  assert.equal(snapshot.rows[1].share, 5)
  assert.equal(snapshot.rows[1].topPercent, 15)
  assert.equal(snapshot.rows[1].count, 500)
  assert.equal(snapshot.rows.at(-1).topPercent, 100)
  assert.equal(snapshot.coverage, raw.coverage)
  assert.equal(snapshot.measuredAt, raw.measuredAt)
  assert.equal(snapshot.playerCount, 10000)
  assert.notEqual(snapshot._id, prepareImport(regionalSource('na'), [], []).snapshot._id)
  assert.notEqual(prepareImport(regionalSource('all'), [], []).snapshot._id, league._id)
  assert.throws(() => prepareImport({...raw, sourceMode: 'archive'}, [], []), /archive/)
  assert.throws(() => prepareImport({...raw, measuredAt: '2026-05-21'}, [], []), /dated/)
  const changedCount = structuredClone(raw)
  changedCount.rows[1].count -= 10
  assert.throws(() => prepareImport(changedCount, [], []), /count/)
})

test('a worker forwards the region and source mode, and rejects a mismatched population', async () => {
  const client = testClient()
  const enqueueRegion = (id, region, sourceMode) => client.save({...enqueue(client, id), region, sourceMode})
  const request = enqueueRegion('eu', 'eu')
  assert.equal(await processJob(client, request, (...args) => {
    assert.deepEqual(args, ['league', '2026-06', 'eu', 'regional'])
    return regionalSource('na')
  }), 'failed')
  assert.match(client.docs.get('eu').message, /different game, region/)
  const all = enqueueRegion('all', 'all', 'regional')
  assert.equal(await processJob(client, all, source), 'failed')
  assert.equal(client.docs.has('drafts.' + league._id), false)
})

test('a new measurement with identical shares is a draft revision; count changes and older polls preserve editors', async () => {
  const client = testClient()
  const queue = id => client.save({...enqueue(client, id), region: 'eu'})
  const original = prepareImport(regionalSource(), [], []).snapshot
  original.rows[1].correctedTopPercent = 14
  original.rows[1].reason = 'Verified against the regional ladder'
  const published = client.save(original)
  const next = regionalSource('eu', '2026-06-19T00:00:00Z')
  assert.equal(await processJob(client, queue('later'), () => next), 'completed')
  const id = 'drafts.' + original._id
  const draft = client.docs.get(id)
  assert.equal(draft.measuredAt, next.measuredAt)
  assert.equal(draft.rows[1].correctedTopPercent, 14)
  assert.equal(draft.rows[1].reason, original.rows[1].reason)
  assert.deepEqual(client.docs.get(original._id), published)
  assert.equal(await processJob(client, queue('older'), () => regionalSource()), 'failed')
  assert.match(client.docs.get('older').message, /older/)
  assert.deepEqual(client.docs.get(id), draft)
  const moreAccounts = {...next, playerCount: next.playerCount * 2, rows: next.rows.map(r => ({...r, count: r.count * 2}))}
  assert.equal(await processJob(client, queue('resample'), () => moreAccounts), 'failed')
  assert.deepEqual(client.docs.get(id), draft)
})

test('rerunning a legacy table stages or backfills cutoffs without losing old corrections or changing live content', async () => {
  for (const draftAlreadyExists of [false, true]) {
    const client = testClient()
    const id = 'drafts.' + league._id
    const old = {...league, _id: draftAlreadyExists ? id : league._id, rows: league.rows.map(row => {
      const {topPercent, ...legacy} = row
      return legacy
    })}
    old.rows[1].correctedShare = old.rows[1].share + 0.001
    old.rows[1].reason = 'Historic adjustment'
    const existing = client.save(old)
    assert.equal(await processJob(client, enqueue(client, 'upgrade'), source), 'completed')
    const draft = client.docs.get(id)
    assert.equal(typeof draft.rows[1].topPercent, 'number')
    assert.equal(draft.rows[1].correctedShare, old.rows[1].correctedShare)
    assert.equal(draft.rows[1].reason, old.rows[1].reason)
    if (!draftAlreadyExists) assert.deepEqual(client.docs.get(league._id), existing)
    assert.equal(await processJob(client, enqueue(client, 'repeat-upgrade'), source), 'completed')
    assert.deepEqual(client.docs.get(id), draft)
  }
})

test('a stray source row can be reviewed before calculating inclusive cutoffs', () => {
  const raw = source()
  raw.rows.splice(1, 0, {label: 'Header subtotal', share: 5})
  const open = prepareImport(raw, [], [])
  assert.equal(open.reviews.length, 1)
  assert.equal(open.snapshot.rows[0].topPercent, undefined)
  const {snapshot, reviews} = prepareImport(raw, [], [{label: 'Header subtotal', status: 'dismissed'}])
  assert.equal(reviews.length, 0)
  assert.equal(snapshot.rows[1].dismissed, true)
  assert.equal(snapshot.rows[1].topPercent, undefined)
  assert.equal(snapshot.rows.at(-1).topPercent, 100)
  assert.deepEqual(snapshotErrors(snapshot, baselineCatalog), [])
})

test('upgrading an archived source preserves its frozen rank mapping', async () => {
  const client = testClient()
  const old = structuredClone(league)
  const raw = source()
  const label = 'Historic name for challenger'
  old.rows[0].label = label
  raw.rows[0].label = label
  for (const row of old.rows) delete row.topPercent
  client.save(old)
  assert.equal(await processJob(client, enqueue(client, 'historic-map'), () => raw), 'completed')
  assert.equal(client.docs.has(reviewId('league', label)), false)
  assert.equal(client.docs.get('drafts.' + old._id).rows[0].rankId, old.rows[0].rankId)
})


test('the worker polls both job types and safely retries an expired regional lease', async () => {
  const client = testClient()
  const expired = client.save({_id: 'regional-expired', _type: 'rankRegionalImportJob', game: 'league',
    region: 'all', status: 'running', leaseUntil: '2000-01-01T00:00:00Z'})
  const job = await findJob({...client, fetch: async (query, {jobTypes, now}, {perspective}) => {
    assert.match(query, /_type in \$jobTypes/)
    assert.match(query, /leaseUntil <= \$now/)
    assert.deepEqual(jobTypes, ['rankImportJob', 'rankRegionalImportJob'])
    assert.equal(perspective, 'published')
    return jobTypes.includes(expired._type) && expired.leaseUntil < now ? expired : undefined
  }})
  const collector = (...args) => {
    assert.deepEqual(args, ['league', undefined, 'all', 'regional'])
    return regionalSource('all')
  }
  assert.equal(await processJob(client, job, collector), 'completed')
  assert.equal(await processJob(client, expired, collector), 'skipped')
  assert.equal(client.docs.has('drafts.' + league._id), false)
  assert.equal(client.docs.get('drafts.' + client.docs.get(expired._id).snapshotId).sourceMode, 'regional')
})

test('an archived dismissal reopens for a regional label with ranked accounts', async () => {
  const client = testClient()
  const raw = regionalSource()
  const label = 'Former archive subtotal'
  raw.rows[1].label = label
  const id = reviewId('league', label)
  client.save({_id: id, _type: 'rankReview', game: 'league', label, status: 'dismissed'})
  const job = client.save({_id: 'counted-rank', _type: 'rankRegionalImportJob', game: 'league', region: 'eu', status: 'queued'})
  assert.equal(await processJob(client, job, () => raw), 'completed')
  const draftId = 'drafts.' + client.docs.get(job._id).snapshotId
  const rank = client.docs.get(draftId).rows[1]
  assert.equal(rank.count, 500)
  assert.equal(rank.dismissed, undefined)
  assert.equal(rank.rankId, undefined)
  assert.equal(client.docs.get(id).status, 'open')
  assert.deepEqual(client.docs.get(id).pendingDraftIds, [draftId])
})
