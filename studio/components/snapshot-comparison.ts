import {
  approvedPeriods, baselineSnapshots, gameQueues, mergeCatalog,
  regionLabels, isRegion, snapshotDataset, snapshotErrors, snapshotId, snapshotSourceMode,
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
  const region = draft.region
  if (!isRegion(region)) return {errors: ['Choose a supported region.']}
  const sourceMode = snapshotSourceMode(draft)
  const periods = approvedPeriods(source.published, catalog).filter(pair => pair.region === region)
  const current = periods.find((pair) => pair.period === draft.period) ?? periods[0]
  const other: GameId = draft.game === 'league' ? 'valorant' : 'league'
  const targetId = snapshotId(other, draft.region, gameQueues[other], draft.period, sourceMode)
  const publishedTarget = [...source.published, ...baselineSnapshots].find(
    (s) => s._id === targetId && snapshotSourceMode(s) === sourceMode && snapshotErrors(s, catalog).length === 0,
  )
  const draftTarget = source.drafts.find(
    (s) => s._id === `drafts.${targetId}` && snapshotSourceMode(s) === sourceMode && snapshotErrors(s, catalog).length === 0,
  )
  const counterpart = publishedTarget ?? draftTarget
  if (!counterpart) {
    const scope = region === 'all' && sourceMode === 'archive' ? 'all-region' : regionLabels[region]
    return {errors: [`Import and review the other game's ${scope} ladder for ${draft.period} using the same source type (${sourceMode}) to preview this comparison.`]}
  }

  const candidateDataset = snapshotDataset(draft, catalog)
  const counterpartDataset = snapshotDataset(counterpart, catalog)
  const proposed = draft.game === 'league'
    ? {league: candidateDataset, valorant: counterpartDataset}
    : {league: counterpartDataset, valorant: candidateDataset}
  const trackedPairPreferred = sourceMode === 'archive' && current?.period === draft.period &&
    snapshotSourceMode(current.snapshots[draft.game]) === 'regional'
  return {current, proposed, targetIsDraft: !publishedTarget, targetId, trackedPairPreferred}
}
