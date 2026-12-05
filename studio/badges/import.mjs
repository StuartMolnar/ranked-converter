import {readFile} from 'node:fs/promises'
import {baselineCatalog, normalizeRankLabel} from '../../frontend/lib/rank-content.ts'

const draftId = id => `drafts.${id}`
const publishedId = id => id.replace(/^drafts\./, '')
const assetsDir = new URL('./assets/', import.meta.url)
const documentsQuery = `*[
  !(_id in path("versions.**")) && (_type == "rankDefinition" || _id in $ids)
]{_id, _rev, _type, game, name, aliases, order, icon}`

export function badgeFile(rank) {
  const slug = rank._id.slice(`rank-${rank.game}-`.length)
  return `${rank.game}/${rank.game === 'league' ? slug.replace(/-(i|ii|iii|iv)$/, '') : slug}.png`
}

export function planBadges(documents, ranks = baselineCatalog) {
  const byId = new Map(documents.map(doc => [doc._id, doc]))
  const updates = []
  const skipped = []
  for (const rank of ranks) {
    const versions = [byId.get(rank._id), byId.get(draftId(rank._id))].filter(Boolean)
    let reason
    if (versions.some(doc => doc._type !== rank._type || doc.game !== rank.game)) {
      reason = 'document identity differs'
    } else if (versions.some(doc => doc.icon != null)) {
      // A different image in a draft, or its removal from a published document, is an editor decision.
      reason = 'badge already set in published content or draft'
    } else if (!versions.length && documents.some(doc =>
      doc.game === rank.game && (doc.order === rank.order ||
        [doc.name, ...(Array.isArray(doc.aliases) ? doc.aliases : [])].some(label =>
          typeof label === 'string' && normalizeRankLabel(label) === normalizeRankLabel(rank.name))))) {
      reason = 'another rank has this name, alias or ladder position'
    }
    if (reason) skipped.push({id: rank._id, reason})
    else updates.push({rank, versions, file: badgeFile(rank)})
  }
  return {updates, skipped}
}

export async function importBadges(client, {dryRun = false, ranks = baselineCatalog} = {}) {
  const ids = ranks.flatMap(rank => [rank._id, draftId(rank._id)])
  const readPlan = async () => planBadges(await client.fetch(documentsQuery, {ids}), ranks)
  let plan = await readPlan()
  const images = new Map()
  for (const {file} of plan.updates) {
    if (!images.has(file)) images.set(file, await readFile(new URL(file, assetsDir)))
  }
  if (dryRun || !plan.updates.length) return {...plan, verified: []}

  const references = new Map()
  for (const [file, bytes] of images) {
    const [game, filename] = file.split('/')
    const name = filename.replace(/\.png$/, '').replace(/^./, letter => letter.toUpperCase()).replace('-', '_')
    const source = game === 'league'
      ? {id: `Rank=${name}.png`, name: 'Riot Games Developer Portal', url: 'https://developer.riotgames.com/docs/lol#ranked-info_icons-and-emblems'}
      : {id: `${name}_Rank.png`, name: 'Official VALORANT Wiki', url: `https://wiki.playvalorant.com/en-us/images/${name}_Rank.png`}
    const asset = await client.assets.upload('image', bytes, {
      filename: `riot-${file.replace('/', '-')}`, contentType: 'image/png', creditLine: 'Riot Games', source,
    })
    references.set(file, asset._id)
  }
  // A curator can publish or add a draft while the uploads run. Use the latest documents and revisions.
  plan = await readPlan()
  const mutations = []
  const expected = new Map()
  for (const {rank, versions, file} of plan.updates) {
    if (!references.has(file)) throw new Error('The catalog changed during upload. Run the badge import again.')
    const ref = references.get(file)
    const icon = {_type: 'image', asset: {_type: 'reference', _ref: ref}}
    if (!versions.length) {
      mutations.push({create: {...rank, icon}})
      expected.set(rank._id, ref)
    }
    for (const version of versions) {
      mutations.push({patch: {id: version._id, ifRevisionID: version._rev, set: {icon}}})
      expected.set(version._id, ref)
    }
  }
  if (!mutations.length) return {...plan, verified: []}
  await client.mutate(mutations, {visibility: 'sync', returnDocuments: false})
  const verified = await client.fetch(
    '*[_id in $ids]{_id, "reference": icon.asset._ref, "url": icon.asset->url}',
    {ids: [...expected.keys()]},
  )
  const actual = new Map(verified.map(doc => [doc._id, doc]))
  for (const [id, ref] of expected) {
    const result = actual.get(id)
    if (result?.reference !== ref || !result.url) throw new Error(`Could not verify the saved badge on ${id}.`)
  }
  return {...plan, verified: [...expected.keys()]}
}

export function describeImport({updates, skipped, verified}, dryRun) {
  const ranks = new Set(verified.map(publishedId))
  const draftOnly = updates.filter(entry => entry.versions.length && entry.versions.every(doc => doc._id.startsWith('drafts.')))
  const summary = dryRun
    ? `${updates.length} ranks would receive a badge (${draftOnly.length} draft-only).`
    : `Verified badges on ${ranks.size} updated ranks (${draftOnly.length} draft-only).`
  return [summary + ` ${skipped.length} skipped.`, ...skipped.map(({id, reason}) => `  ${id} — ${reason}.`)].join('\n')
}
