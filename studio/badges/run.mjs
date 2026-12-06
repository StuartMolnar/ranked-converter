import {parseArgs} from 'node:util'
import {getCliClient} from 'sanity/cli'
import {describeImport, importBadges} from './import.mjs'

try {
  const {values} = parseArgs({options: {check: {type: 'boolean'}}})
  const token = process.env.SANITY_WRITE_TOKEN || process.env.SANITY_AUTH_TOKEN
  const client = getCliClient({
    apiVersion: '2025-02-19', perspective: 'raw', useCdn: false, ...(token && {token}),
  })
  if (!client.config().token) throw new Error('Run npx sanity login so the importer can see your draft and published ranks.')
  const {projectId, dataset} = client.config()
  console.log(`Checking badges in ${projectId}/${dataset}.`)
  const result = await importBadges(client, {dryRun: values.check})
  console.log(describeImport(result, values.check))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
