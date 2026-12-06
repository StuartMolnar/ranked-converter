import assert from 'node:assert/strict'
import test from 'node:test'
import {baselineCatalog} from '../../frontend/lib/rank-content.ts'
import {badgeFile, importBadges, planBadges} from '../badges/import.mjs'

const ranks = baselineCatalog.filter(rank => rank.game === 'league' && rank.name.startsWith('Gold '))
const [one, two, three, four] = ranks
const manualIcon = {_type: 'image', asset: {_type: 'reference', _ref: 'editor-badge'}}

test('the official image mapping covers every catalog division', () => {
  const files = baselineCatalog.map(badgeFile)
  assert.equal(files.length, 56)
  assert.equal(new Set(files.filter(path => path.startsWith('league/'))).size, 10)
  assert.equal(new Set(files.filter(path => path.startsWith('valorant/'))).size, 25)
  assert.deepEqual(files.slice(-3), ['valorant/iron-3.png', 'valorant/iron-2.png', 'valorant/iron-1.png'])
  for (const rank of ranks) assert.equal(badgeFile(rank), 'league/gold.png')
})

test('existing editor choices and custom identities block new defaults', () => {
  const docs = [
    {...one, icon: manualIcon}, {...one, _id: `drafts.${one._id}`},
    {...two, _id: `drafts.${two._id}`, icon: manualIcon}, {...two},
    {...three, _id: 'rank-league-custom', name: 'Custom name', order: 250, aliases: [three.name]},
    {...four, _type: 'otherType'},
  ]
  const {updates, skipped} = planBadges(docs, ranks)
  assert.equal(updates.length, 0)
  assert.deepEqual(skipped.map(x => x.id), ranks.map(x => x._id))
})

function testClient(initial = []) {
  const docs = new Map(initial.map(doc => [doc._id, {...doc, _rev: '1'}]))
  const uploads = []
  let transactions = 0
  return {
    docs, uploads, get transactions() { return transactions },
    fetch: async (_query, {ids}) => _query.includes('icon.asset->url')
      ? ids.map(id => ({_id: id, reference: docs.get(id)?.icon?.asset._ref, url: 'https://cdn.sanity.io/test.png'}))
      : [...docs.values()],
    assets: {upload: async (type, bytes, {filename}) => {
      assert.equal(type, 'image')
      assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
      uploads.push(filename)
      return {_id: `image-${filename}`}
    }},
    mutate: async (mutations, options) => {
      assert.equal(options.visibility, 'sync')
      transactions++
      for (const {create, patch} of mutations) {
        if (create) {
          assert.equal(docs.has(create._id), false)
          docs.set(create._id, {...create, _rev: '2'})
        } else {
          const doc = docs.get(patch.id)
          assert.equal(patch.ifRevisionID, doc._rev)
          assert.deepEqual(Object.keys(patch.set), ['icon'])
          docs.set(patch.id, {...doc, ...patch.set, _rev: '2'})
        }
      }
    },
  }
}

test('fresh, published, draft-only, and draft-plus-published ranks receive verified badges without promoting edits', async () => {
  const client = testClient([
    {...two, name: 'Renamed', explanation: 'Existing explanation'},
    {...three, _id: `drafts.${three._id}`, order: 1777, explanation: 'Unpublished explanation'},
    {...four, explanation: 'Public'}, {...four, _id: `drafts.${four._id}`, explanation: 'Draft'},
  ])
  const check = await importBadges(client, {dryRun: true, ranks})
  assert.equal(check.updates.length, 4)
  assert.equal(client.uploads.length, 0)
  assert.equal(client.transactions, 0)

  const applied = await importBadges(client, {ranks})
  assert.equal(applied.verified.length, 5)
  assert.equal(client.transactions, 1)
  assert.deepEqual(client.uploads, ['riot-league-gold.png'])
  assert.equal(client.docs.get(one._id).order, one.order)
  assert.equal(client.docs.get(two._id).name, 'Renamed')
  assert.equal(client.docs.has(three._id), false)
  assert.equal(client.docs.get(`drafts.${three._id}`).order, 1777)
  assert.equal(client.docs.get(four._id).explanation, 'Public')
  assert.equal(client.docs.get(`drafts.${four._id}`).explanation, 'Draft')

  const repeat = await importBadges(client, {ranks})
  assert.equal(repeat.verified.length, 0)
  assert.equal(repeat.skipped.length, 4)
  assert.equal(client.transactions, 1)
  assert.equal(client.uploads.length, 1)
})

test('an editor choosing a draft image during uploads wins', async () => {
  const client = testClient()
  const upload = client.assets.upload
  client.assets.upload = async (...args) => {
    client.docs.set(`drafts.${one._id}`, {...one, _id: `drafts.${one._id}`, icon: manualIcon, _rev: '2'})
    return upload(...args)
  }
  const result = await importBadges(client, {ranks: [one]})
  assert.equal(result.skipped.length, 1)
  assert.equal(client.transactions, 0)
  assert.equal(client.docs.has(one._id), false)
})
