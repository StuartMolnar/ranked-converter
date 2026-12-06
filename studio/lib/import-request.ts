import type {SanityClient} from 'sanity'
import {importJobType, type GameId, type RegionId} from '../../frontend/lib/rank-content.ts'

export type GameSelection = GameId | 'both'

export function selectedGames(selection: GameSelection): GameId[] {
  if (selection === 'both') return ['league', 'valorant']
  if (selection === 'league' || selection === 'valorant') return [selection]
  throw new Error('Choose both games, League of Legends, or Valorant.')
}

export function makeImportJobs(
  selection: GameSelection,
  region: RegionId,
  sourceMode: 'archive' | 'regional',
  requestedPeriod?: string,
  requestId: string = crypto.randomUUID(),
  requestedAt: string = new Date().toISOString(),
) {
  const jobType = importJobType(sourceMode)
  return selectedGames(selection).map(game => ({
    _id: `${jobType}.${requestId}.${game}`, _type: jobType,
    game, region, sourceMode, status: 'queued' as const, requestedAt,
    ...(requestedPeriod && {requestedPeriod}),
  }))
}

export async function enqueueImportJobs(client: Pick<SanityClient, 'transaction'>, jobs: ReturnType<typeof makeImportJobs>) {
  const transaction = client.transaction()
  for (const job of jobs) transaction.createIfNotExists(job)
  await transaction.commit({visibility: 'sync'})
}
