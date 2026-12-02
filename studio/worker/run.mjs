import {randomUUID} from 'node:crypto'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {getCliClient} from 'sanity/cli'
import {importJobType} from '../../frontend/lib/rank-content.ts'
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
  // Existing scheduled commands use the Esports Tales archive. Explicit region requests default to the new feeds.
  const sourceMode = values.source ?? (values.region === undefined ? 'archive' : 'regional')
  if (values.game) checkRequest(values.game, values.period, region, sourceMode)
  const token = process.env.SANITY_WRITE_TOKEN || process.env.SANITY_AUTH_TOKEN
  const client = getCliClient({
    apiVersion: '2025-02-19', useCdn: false, perspective: 'published',
    ...(token && {token}),
  })

  if (values.check) {
    const raw = await collect(values.game, values.period, region, sourceMode)
    const {definitions, decisions} = await readCatalog(client, values.game)
    const {snapshot, reviews} = prepareImport(raw, definitions, decisions)
    const population = snapshot.playerCount == null ? '' : ` ${snapshot.playerCount.toLocaleString('en-US')} ranked accounts.`
    console.log(`${snapshot._id}: ${snapshot.rows.length} rows from ${snapshot.sourceName}, ${reviews.length} unknown labels.${population} Read-only check.`)
    return
  }
  if (!client.config().token) throw new Error('Run npx sanity login followed by npm run worker, or configure a server-side Sanity write token.')
  const user = await client.users.getById('me')
  if (!user?.id) throw new Error('The Sanity credential is invalid.')
  const {projectId, dataset} = client.config()
  console.log(`Rank importer connected to ${projectId}/${dataset}.`)
  if (values.game) {
    const jobType = importJobType(sourceMode)
    const request = await client.create({
      _id: jobType + '.' + randomUUID(), _type: jobType, game: values.game, region, sourceMode,
      status: 'queued', requestedAt: new Date().toISOString(),
      ...(values.period && {requestedPeriod: values.period}),
    })
    const status = await processJob(client, request, collect)
    console.log(`Job ${request._id}: ${status}.`)
    if (status === 'failed') process.exitCode = 1
    return
  }

  for (;;) {
    try {
      const job = await findJob(client)
      let status
      if (job) {
        status = await processJob(client, job, collect)
        console.log(`Job ${job._id}: ${status}.`)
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
