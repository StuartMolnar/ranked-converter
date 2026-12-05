import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {getCliClient} from 'sanity/cli'
import {enqueueImportJobs, makeImportJobs, selectedGames} from '../lib/import-request.ts'
import {collect} from './collect.mjs'
import {checkRequest, findJob, prepareImport, processJob, readCatalog} from './import.mjs'

async function main() {
  const {values} = parseArgs({options: {
    game: {type: 'string'}, period: {type: 'string'}, region: {type: 'string'}, source: {type: 'string'},
    once: {type: 'boolean'}, check: {type: 'boolean'},
  }})
  if ((values.period || values.region || values.source || values.check) && !values.game) {
    throw new Error('--period, --region, --source and --check require --game.')
  }
  const region = values.region ?? 'all'
  // Preserve existing single-game schedules. Paired imports use the same current feeds as Studio.
  const sourceMode = values.source ?? (values.region === undefined && values.game !== 'both' ? 'archive' : 'regional')
  const games = values.game === undefined ? [] : selectedGames(values.game)
  for (const game of games) checkRequest(game, values.period, region, sourceMode)
  const token = process.env.SANITY_WRITE_TOKEN || process.env.SANITY_AUTH_TOKEN
  const client = getCliClient({
    apiVersion: '2025-02-19', useCdn: false, perspective: 'published',
    ...(token && {token}),
  })

  if (values.check) {
    for (const game of games) {
      try {
        const raw = await collect(game, values.period, region, sourceMode)
        const {definitions, decisions} = await readCatalog(client, game)
        const {snapshot, reviews} = prepareImport(raw, definitions, decisions)
        const population = snapshot.playerCount == null ? '' : ` ${snapshot.playerCount.toLocaleString('en-US')} ranked accounts.`
        console.log(`${snapshot._id}: ${snapshot.rows.length} rows from ${snapshot.sourceName}, ${reviews.length} unknown labels.${population} Read-only check.`)
      } catch (error) {
        console.error(`${game} (${region}): ${error.message?.split('\n')[0]?.slice(0, 400)}`)
        process.exitCode = 1
      }
    }
    return
  }
  if (!client.config().token) throw new Error('Run npx sanity login followed by npm run worker, or configure a server-side Sanity write token.')
  const user = await client.users.getById('me')
  if (!user?.id) throw new Error('The Sanity credential is invalid.')
  const {projectId, dataset} = client.config()
  console.log(`Rank importer connected to ${projectId}/${dataset}.`)
  if (values.game) {
    const jobs = makeImportJobs(values.game, region, sourceMode, values.period)
    await enqueueImportJobs(client, jobs)
    for (const request of await client.getDocuments(jobs.map(job => job._id))) {
      if (!request) throw new Error('Could not read a queued job from Sanity.')
      const status = await processJob(client, request, collect)
      console.log(`${request.game} (${region}) job ${request._id}: ${status}.`)
      if (status === 'failed') process.exitCode = 1
    }
    return
  }

  for (;;) {
    try {
      const job = await findJob(client)
      let status
      if (job) {
        status = await processJob(client, job, collect)
        console.log(`${job.game} (${job.region ?? 'all'}) job ${job._id}: ${status}.`)
        if (values.once && status === 'failed') process.exitCode = 1
      }
      if (values.once) break
      if (job && status !== 'skipped') continue
    } catch (error) {
      if (values.once || [401, 403].includes(error.statusCode)) throw error
      console.error('Could not poll Sanity. Retrying in 15 seconds.', error.statusCode || error.name)
    }
    await delay(15_000)
  }
}

try {
  await main()
} catch (error) {
  console.error(error.message?.split('\n')[0]?.slice(0, 400))
  process.exitCode = 1
}
