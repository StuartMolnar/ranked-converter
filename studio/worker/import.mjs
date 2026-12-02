import {createHash} from 'node:crypto'
import {
  mergeCatalog, normalizeRankLabel, rosterForPeriod, resolveRankLabel, snapshotErrors, snapshotId,
} from '../../frontend/lib/rank-content.ts'

const games = {league: 'solo', valorant: 'competitive'}
const month = /^\d{4}-(0[1-9]|1[0-2])$/
const shortHash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 24)
const conflict = (error) => error?.statusCode === 409 || error?.response?.statusCode === 409

/** Only these controlled diagnostics may appear in publicly readable job records. */
class ImportIssue extends Error {}

export function checkRequest(game, period) {
  if (!Object.hasOwn(games, game)) throw new ImportIssue('Choose League of Legends or Valorant.')
  if (period !== undefined && (typeof period !== 'string' || !month.test(period))) {
    throw new ImportIssue('The requested measurement period must use YYYY-MM.')
  }
}

export function reviewId(game, label) {
  return `rankReview.${game}.${shortHash(normalizeRankLabel(label))}`
}

export function prepareImport(raw, definitions, decisions) {
  checkRequest(raw.game, raw.period)
  if (!raw.period || raw.queue !== games[raw.game] || !['all', 'na'].includes(raw.region) ||
      !raw.sourceName || !URL.canParse(raw.sourceUrl) || new URL(raw.sourceUrl).protocol !== 'https:' ||
      !Number.isFinite(Date.parse(raw.collectedAt))) {
    throw new ImportIssue('The source is missing valid date, game, queue, region or attribution information.')
  }
  if (!Array.isArray(raw.rows) || !raw.rows.length || raw.rows.length > 200) {
    throw new ImportIssue('The source returned an empty or unrecognized rank table.')
  }

  const catalog = mergeCatalog(definitions)
  const roster = rosterForPeriod(catalog, raw.game, raw.period)
  const byId = new Map(roster.map((rank) => [rank._id, rank]))
  const byLabel = new Map(decisions.map((item) => [normalizeRankLabel(item.label), item]))
  const seen = new Set()
  const reviews = []
  const rows = raw.rows.map(({label, share}, index) => {
    if (typeof label !== 'string' || !label.trim() || label.length > 120 ||
        !Number.isFinite(share) || share < 0 || share > 100) {
      throw new ImportIssue('A source row has an invalid rank label or percentage.')
    }
    const key = normalizeRankLabel(label)
    if (seen.has(key)) throw new ImportIssue('The source contains duplicate rank labels.')
    seen.add(key)
    const row = {_type: 'rankRow', _key: shortHash(key), label, share}
    const decision = byLabel.get(key)
    if (decision?.status === 'dismissed') return {...row, dismissed: true}

    const rank = decision && ['added', 'mapped'].includes(decision.status)
      ? byId.get(decision.rankId)
      : resolveRankLabel(roster, raw.game, label)
    if (rank) return {...row, rankId: rank._id}

    reviews.push({
      _id: reviewId(raw.game, label), _type: 'rankReview', game: raw.game, label,
      sourceUrl: raw.sourceUrl, status: 'open',
      ...(index > 0 && {previousLabel: raw.rows[index - 1].label}),
      ...(index + 1 < raw.rows.length && {nextLabel: raw.rows[index + 1].label}),
    })
    return row
  })

  const id = snapshotId(raw.game, raw.region, raw.queue, raw.period)
  const snapshot = {
    _id: id, _type: 'rankSnapshot', game: raw.game, queue: raw.queue, region: raw.region,
    period: raw.period, sourceName: raw.sourceName, sourceUrl: raw.sourceUrl, collectedAt: raw.collectedAt,
    expectedRankIds: roster.map((rank) => rank._id), rows,
  }
  const errors = snapshotErrors(snapshot, catalog)
  if (!reviews.length && errors.length) throw new ImportIssue(errors.join(' ').slice(0, 500))
  return {snapshot, reviews}
}

export async function readCatalog(client, game) {
  return client.fetch(`{
    "definitions": *[_type == "rankDefinition" && game == $game],
    "decisions": *[_type == "rankReview" && game == $game]
  }`, {game}, {perspective: 'published'})
}

function sameSourceRows(first, second) {
  const fingerprint = (doc) => JSON.stringify(doc.rows?.map(({label, share}) => [label, share]))
  return fingerprint(first) === fingerprint(second)
}

/**
 * The receipt and initial draft are created in the same transaction. Even when a
 * simultaneous run finishes during Studio publication, it cannot recreate a draft.
 */
async function saveResult(client, job, raw) {
  const id = snapshotId(raw.game, raw.region, raw.queue, raw.period)
  const draftId = 'drafts.' + id
  const receiptId = 'rankImportReceipt.' + id
  for (let attempt = 0; attempt < 4; attempt++) {
    const [draft, published, receipt] = await client.getDocuments([draftId, id, receiptId])
    const {definitions, decisions} = await readCatalog(client, job.game)
    const first = prepareImport(raw, definitions, decisions)
    // GROQ is indexed asynchronously. Read each open candidate by ID so a review
    // decision and the matching draft membership can be committed in either order.
    const previous = first.reviews.length
      ? (await client.getDocuments(first.reviews.map((r) => r._id))).filter(Boolean)
      : []
    const latestDecisions = new Map(decisions.map((r) => [r._id, r]))
    const missingRankIds = new Set()
    for (const item of previous) {
      latestDecisions.set(item._id, item)
      if (item.rankId && !definitions.some((r) => r._id === item.rankId)) missingRankIds.add(item.rankId)
    }
    if (missingRankIds.size) definitions.push(...(await client.getDocuments([...missingRankIds])).filter(Boolean))
    const {snapshot, reviews} = previous.length
      ? prepareImport(raw, definitions, [...latestDecisions.values()])
      : first
    const existing = draft || published
    const transaction = client.transaction()
    let status = 'completed'
    let message
    if (existing && sameSourceRows(existing, snapshot)) {
      message = draft ? 'This source table already has a draft. Existing edits were preserved.'
        : 'This source table is already published.'
    } else if (draft) {
      status = 'failed'
      const labels = reviews.map((r) => r.label).join(', ').slice(0, 220)
      message = 'The source changed after this draft was created. Review and publish or discard the current draft, then run the importer again.'
      if (labels) message += ' New source labels: ' + labels
    } else {
      if (receipt) {
        transaction.patch(receiptId, (p) => p.ifRevisionId(receipt._rev).set({jobId: job._id}))
      } else {
        transaction.create({_id: receiptId, _type: 'rankImportReceipt', jobId: job._id})
      }
      if (published) {
        // A revision to the same measurement period is another proposal. Preserve
        // its editorial caveat and corrections; the published version stays live.
        if (published.caveat) snapshot.caveat = published.caveat
        const priorRows = new Map(published.rows.map((r) => [normalizeRankLabel(r.label), r]))
        snapshot.rows = snapshot.rows.map((row) => {
          const prior = priorRows.get(normalizeRankLabel(row.label))
          return prior?.correctedShare != null && prior.rankId === row.rankId
            ? {...row, correctedShare: prior.correctedShare, reason: prior.reason}
            : row
        })
      }
      transaction.create({...snapshot, _id: draftId})
      for (const review of reviews) {
        const current = latestDecisions.get(review._id)
        const pendingDraftIds = [...new Set([...(current?.pendingDraftIds || []), draftId])]
        if (current) {
          // An obsolete mapping whose target was removed or is no longer active
          // becomes reviewable again. Never silently inherit that old decision.
          transaction.patch(review._id, (p) => p.ifRevisionId(current._rev).set({
            status: 'open', sourceUrl: review.sourceUrl, pendingDraftIds,
          }).unset(['rankId']))
        } else {
          transaction.create({...review, pendingDraftIds})
        }
      }
      message = reviews.length
        ? `Draft saved with ${reviews.length} unrecognized rank label(s). Open Needs review.`
        : published ? 'Updated source data saved as a draft. Review any retained corrections before publishing.'
          : 'Draft validated and ready for review.'
    }
    transaction.patch(job._id, (p) => p.ifRevisionId(job._rev).set({
      status, finishedAt: new Date().toISOString(), message, snapshotId: id,
    }).unset(['leaseUntil']))
    try {
      await transaction.commit({visibility: 'sync'})
      return status
    } catch (error) {
      if (!conflict(error) || attempt === 3) throw error
      const current = await client.getDocument(job._id)
      if (current?._rev !== job._rev) return 'skipped'
    }
  }
}

export async function findJob(client) {
  return client.fetch(`*[_type == "rankImportJob" && !(_id in path("drafts.**")) &&
    (status == "queued" || (status == "running" && leaseUntil <= $now))
  ] | order(requestedAt asc, _id asc)[0]`, {now: new Date().toISOString()}, {perspective: 'published'})
}

export async function processJob(client, request, collect) {
  // findJob's query may lag another worker's claim. Guard both claim and final
  // writes by revision, including after a crashed process's lease expires.
  if (!request || !(request.status === 'queued' ||
      (request.status === 'running' && Date.parse(request.leaseUntil) <= Date.now()))) return 'skipped'
  let job
  try {
    job = await client.patch(request._id).ifRevisionId(request._rev).set({
      status: 'running', startedAt: new Date().toISOString(),
      leaseUntil: new Date(Date.now() + 5 * 60_000).toISOString(), message: 'Reading the source table.',
    }).commit()
  } catch (error) {
    if (conflict(error)) return 'skipped'
    throw error
  }

  let stage = 'collect'
  try {
    checkRequest(job.game, job.requestedPeriod)
    const raw = await collect(job.game, job.requestedPeriod)
    if (raw.game !== job.game || (job.requestedPeriod && raw.period !== job.requestedPeriod)) {
      throw new ImportIssue('The source returned a different game or measurement period than requested.')
    }
    stage = 'save'
    return await saveResult(client, job, raw)
  } catch (error) {
    // Network/SDK errors can contain request details. Store only fixed public diagnostics.
    const message = error instanceof ImportIssue ? error.message : stage === 'collect'
      ? 'Could not read the requested period and rank table from the source.'
      : 'Could not validate or save this import. Check the worker terminal and retry.'
    if (!(error instanceof ImportIssue)) console.error('Rank import failed:', error.name, error.statusCode || '', error.message?.split('\n')[0]?.slice(0, 280))
    try {
      await client.patch(job._id).ifRevisionId(job._rev).set({
        status: 'failed', message, finishedAt: new Date().toISOString(),
      }).unset(['leaseUntil']).commit()
    } catch (failure) {
      if (conflict(failure)) return 'skipped'
      throw failure
    }
    return 'failed'
  }
}
