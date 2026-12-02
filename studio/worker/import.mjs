import {createHash} from 'node:crypto'
import {
  isRegion, mergeCatalog, normalizeRankLabel, regionalPopulationError, rosterForPeriod, resolveRankLabel,
  snapshotErrors, snapshotId, snapshotSourceMode, withTopPercent,
} from '../../frontend/lib/rank-content.ts'

const games = {league: 'solo', valorant: 'competitive'}
const month = /^\d{4}-(0[1-9]|1[0-2])$/
const shortHash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 24)
const conflict = (error) => error?.statusCode === 409 || error?.response?.statusCode === 409

/** Only these controlled diagnostics may appear in publicly readable job records. */
class ImportIssue extends Error {}

const sourceModeFor = (region) => region === 'all' ? 'archive' : 'regional'
function sourceUrlAllowed(value) {
  if (typeof value !== 'string' || !URL.canParse(value)) return false
  const {protocol, username, password} = new URL(value)
  return protocol === 'https:' && !username && !password
}

export function checkRequest(game, period, region = 'all', sourceMode = sourceModeFor(region)) {
  if (!Object.hasOwn(games, game)) throw new ImportIssue('Choose League of Legends or Valorant.')
  if (!isRegion(region)) throw new ImportIssue('Choose a supported region.')
  if (!(sourceMode === 'regional' || (sourceMode === 'archive' && region === 'all'))) {
    throw new ImportIssue('Choose a regional source, or use the archive for all regions.')
  }
  if (period !== undefined && (typeof period !== 'string' || !month.test(period))) {
    throw new ImportIssue('The requested measurement period must use YYYY-MM.')
  }
}

export function reviewId(game, label) {
  return `rankReview.${game}.${shortHash(normalizeRankLabel(label))}`
}

export function prepareImport(raw, definitions, decisions) {
  const sourceMode = snapshotSourceMode(raw)
  checkRequest(raw.game, raw.period, raw.region, sourceMode)
  if (!raw.period || raw.queue !== games[raw.game] || !isRegion(raw.region) ||
      typeof raw.sourceName !== 'string' || !raw.sourceName.trim() || !sourceUrlAllowed(raw.sourceUrl) ||
      (raw.sourceUrls != null && (!Array.isArray(raw.sourceUrls) || !raw.sourceUrls.every(sourceUrlAllowed))) ||
      !Number.isFinite(Date.parse(raw.collectedAt))) {
    throw new ImportIssue('The source is missing valid date, game, queue, region or attribution information.')
  }
  if (!Array.isArray(raw.rows) || !raw.rows.length || raw.rows.length > 200) {
    throw new ImportIssue('The source returned an empty or unrecognized rank table.')
  }

  if (sourceMode === 'regional') {
    const error = regionalPopulationError(raw)
    if (error) throw new ImportIssue(error)
  }

  const catalog = mergeCatalog(definitions)
  const roster = rosterForPeriod(catalog, raw.game, raw.period)
  const byId = new Map(roster.map((rank) => [rank._id, rank]))
  const byLabel = new Map(decisions.map((item) => [normalizeRankLabel(item.label), item]))
  const seen = new Set()
  const reviews = []
  const rows = raw.rows.map(({label, share, count}, index) => {
    if (typeof label !== 'string' || !label.trim() || label.length > 120 ||
        !Number.isFinite(share) || share < 0 || share > 100) {
      throw new ImportIssue('A source row has an invalid rank label or percentage.')
    }
    const key = normalizeRankLabel(label)
    if (seen.has(key)) throw new ImportIssue('The source contains duplicate rank labels.')
    seen.add(key)
    const row = {_type: 'rankRow', _key: shortHash(key), label, share, ...(count != null && {count})}
    const decision = byLabel.get(key)
    // The archive may have included a stray label. If a regional feed counts
    // actual accounts under that name, resolve it again without dropping players.
    if (decision?.status === 'dismissed' && !(sourceMode === 'regional' && count > 0)) {
      return {...row, dismissed: true}
    }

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

  let measuredRows = rows
  try {
    measuredRows = withTopPercent(rows)
  } catch (error) {
    // A stray source row can temporarily inflate the total. Its review decision
    // triggers a fresh calculation over the remaining rows in Studio.
    if (!reviews.length) throw new ImportIssue(error.message)
  }
  const id = snapshotId(raw.game, raw.region, raw.queue, raw.period, sourceMode)
  const snapshot = {
    _id: id, _type: 'rankSnapshot', game: raw.game, queue: raw.queue, region: raw.region,
    period: raw.period, sourceName: raw.sourceName, sourceUrl: raw.sourceUrl, collectedAt: raw.collectedAt,
    sourceMode,
    ...(sourceMode === 'regional' && {
      measuredAt: raw.measuredAt, playerCount: raw.playerCount, coverage: raw.coverage,
      platform: raw.platform, ...(raw.act && {act: raw.act}),
      ...(raw.sourceUrls?.length && {sourceUrls: [...new Set(raw.sourceUrls)]}),
    }),
    expectedRankIds: roster.map((rank) => rank._id), rows: measuredRows,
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

function sourceFingerprint(doc) {
  // Collection time changes on every retry. A new measurement or population
  // matters even when the rounded division shares are identical.
  return JSON.stringify([
    snapshotSourceMode(doc), doc.sourceName, doc.sourceUrl,
    doc.measuredAt, doc.playerCount, doc.coverage, doc.platform, doc.act, [...(doc.sourceUrls ?? [])].sort(),
    doc.rows.map(({label, share, count}) => [label, share, count]),
  ])
}

/**
 * The receipt and initial draft are created in the same transaction. Even when a
 * simultaneous run finishes during Studio publication, it cannot recreate a draft.
 */
async function saveResult(client, job, raw) {
  const id = snapshotId(raw.game, raw.region, raw.queue, raw.period, snapshotSourceMode(raw))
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
    const unchanged = existing && sourceFingerprint(existing) === sourceFingerprint(snapshot)
    const upgrade = unchanged && snapshot.rows.some(row => row.topPercent != null) &&
      existing.rows.some(row => !row.dismissed && row.topPercent == null)
    if ([draft, published].some(doc => doc && snapshotSourceMode(doc) === snapshot.sourceMode &&
        doc.sourceName === snapshot.sourceName && Date.parse(doc.measuredAt) > Date.parse(snapshot.measuredAt))) {
      status = 'failed'
      message = 'The source returned an older measurement than this month already contains. The newer snapshot was preserved.'
    } else if (upgrade && draft) {
      // Add the derived values without replacing an editor's labels, decisions,
      // or corrections. A conflicting edit retries this transaction.
      transaction.patch(draftId, p => p.ifRevisionId(draft._rev).set({rows: withTopPercent(draft.rows)}))
      message = 'Added top-percent cutoffs to the existing draft and preserved its edits.'
    } else if (unchanged && !upgrade) {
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
      if (upgrade && published) {
        snapshot.rows = withTopPercent(published.rows)
        snapshot.expectedRankIds = published.expectedRankIds
      }
      if (published) {
        // A revision to the same measurement period is another proposal. Preserve
        // its editorial caveat and corrections; the published version stays live.
        if (published.caveat) snapshot.caveat = published.caveat
        const priorRows = new Map(published.rows.map((r) => [normalizeRankLabel(r.label), r]))
        snapshot.rows = snapshot.rows.map((row) => {
          const prior = priorRows.get(normalizeRankLabel(row.label))
          if (!prior || prior.rankId !== row.rankId ||
              (prior.correctedShare == null && prior.correctedTopPercent == null)) return row
          return {
            ...row, reason: prior.reason,
            ...(prior.correctedShare != null && {correctedShare: prior.correctedShare}),
            ...(prior.correctedTopPercent != null && {correctedTopPercent: prior.correctedTopPercent}),
          }
        })
      }
      transaction.create({...snapshot, _id: draftId})
      // Upgrading an old published document preserves its frozen mappings.
      const pendingReviews = upgrade ? reviews.filter(review => snapshot.rows.some(row =>
        !row.rankId && !row.dismissed && normalizeRankLabel(row.label) === normalizeRankLabel(review.label))) : reviews
      for (const review of pendingReviews) {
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
      message = pendingReviews.length
        ? `Draft saved with ${pendingReviews.length} unrecognized rank label(s). Open Needs review.`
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
  // Old workers poll only rankImportJob. Regional jobs use a separate type so a
  // worker installed before regional support cannot fulfill one from the archive.
  return client.fetch(`*[_type in $jobTypes && !(_id in path("drafts.**")) && !(_id in path("versions.**")) &&
    (status == "queued" || (status == "running" && leaseUntil <= $now))
  ] | order(requestedAt asc, _id asc)[0]`, {
    jobTypes: ['rankImportJob', 'rankRegionalImportJob'], now: new Date().toISOString(),
  }, {perspective: 'published'})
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
    const region = job.region ?? 'all'
    const sourceMode = job.sourceMode ?? (job._type === 'rankRegionalImportJob' ? 'regional' : sourceModeFor(region))
    if (job._type === 'rankRegionalImportJob' && sourceMode !== 'regional') {
      throw new ImportIssue('This job requires a regional source.')
    }
    checkRequest(job.game, job.requestedPeriod, region, sourceMode)
    const raw = await collect(job.game, job.requestedPeriod, region, sourceMode)
    if (raw.game !== job.game || raw.region !== region || snapshotSourceMode(raw) !== sourceMode ||
        (job.requestedPeriod && raw.period !== job.requestedPeriod)) {
      throw new ImportIssue('The source returned a different game, region, source mode or measurement month than requested.')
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
