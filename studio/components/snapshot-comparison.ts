import {
  approvedPeriods, baselineSnapshots, gameQueues, mergeCatalog,
  snapshotDataset, snapshotErrors, snapshotId,
  type GameId, type Rank, type RankSnapshot,
} from '../../frontend/lib/rank-content.ts'

export interface PreviewSource {
  ranks: Rank[]
  published: RankSnapshot[]
  drafts: RankSnapshot[]
}

export function compareSnapshotVersions(draft: RankSnapshot, source: PreviewSource) {
  const catalog = mergeCatalog(source.ranks)
  const errors = snapshotErrors(draft, catalog)
  if (errors.length) return {errors}
  if (draft.region !== 'all') {
    return {errors: ['The public converter pairs all-region ladders. This regional snapshot has no public comparison.']}
  }

  const periods = approvedPeriods(source.published, catalog)
  const current = periods.find((pair) => pair.period === draft.period) ?? periods[0]
  const other: GameId = draft.game === 'league' ? 'valorant' : 'league'
  const targetId = snapshotId(other, draft.region, gameQueues[other], draft.period)
  const publishedTarget = [...source.published, ...baselineSnapshots].find(
    (s) => s._id === targetId && snapshotErrors(s, catalog).length === 0,
  )
  const draftTarget = source.drafts.find(
    (s) => s._id === `drafts.${targetId}` && snapshotErrors(s, catalog).length === 0,
  )
  const counterpart = publishedTarget ?? draftTarget
  if (!counterpart) {
    return {errors: [`Import and review the other game's all-region ladder for ${draft.period} to preview a comparison. The converter will keep its latest complete pair.`]}
  }

  const candidateDataset = snapshotDataset(draft, catalog)
  const counterpartDataset = snapshotDataset(counterpart, catalog)
  const proposed = draft.game === 'league'
    ? {league: candidateDataset, valorant: counterpartDataset}
    : {league: counterpartDataset, valorant: candidateDataset}
  return {current, proposed, targetIsDraft: !publishedTarget, targetId}
}
