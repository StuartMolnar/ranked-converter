import assert from 'node:assert/strict'
import test from 'node:test'
import {gzipSync} from 'node:zlib'
import {collectValorantRegion} from './valorant-regions.mjs'

const actId = '12345678-abcd-1234-abcd-abcdef098765'
const bundlePath = '/assets/index-sample.js'
const html = `<script type="module" crossorigin src="${bundlePath}"></script>`
const script = `let cfg={ACTIVE_ACT:"${actId}",ACTIVE_ACT_SHORT:"V26 - Act 6"},
  legend={3:"Iron 1",24:"Immortal 1",25:"Immortal 2",26:"Immortal 3",27:"New rank",28:"Radiant"};`
const data = [{r: 3, c: 620}, {r: 24, c: 12}, {r: 25, c: 5}, {r: 26, c: 1}, {r: 27, c: 0}, {r: 28, c: 2}]
const modified = 'Sun, 01 Nov 2026 23:07:14 GMT'

function responses(changes = {}) {
  const calls = []
  const fetcher = async url => {
    calls.push(new URL(url))
    if (calls.length === 1) return new Response(changes.html ?? html, {headers: {'content-type': 'text/html'}})
    if (calls.length === 2) return new Response(changes.script ?? script, {headers: {'content-type': 'text/javascript'}})
    return new Response(changes.body ?? JSON.stringify(changes.data ?? data), {headers: {
      'content-type': changes.contentType ?? 'application/json', 'last-modified': changes.modified ?? modified,
    }})
  }
  return {fetcher, calls}
}

test('reads PC counts for the selected region and derives shares from the same measured population', async () => {
  const {fetcher, calls} = responses()
  const snapshot = await collectValorantRegion('eu', '2026-11', fetcher)
  assert.equal(calls[0].searchParams.get('region'), 'eu')
  assert.equal(calls[1].pathname, bundlePath)
  assert.equal(calls[2].pathname, `/statistics/${actId}/eu/ranks.json.gz`)
  assert.equal(snapshot.region, 'eu')
  assert.equal(snapshot.platform, 'pc')
  assert.equal(snapshot.act, 'V26 - Act 6')
  assert.equal(snapshot.measuredAt, '2026-11-01T23:07:14.000Z')
  assert.equal(new URL(snapshot.sourceUrl).searchParams.get('act'), actId)
  assert.equal(snapshot.playerCount, 640)
  assert.match(snapshot.coverage, /Ranked PC accounts tracked by VStats in Europe/)
  assert.match(snapshot.coverage, /estimates, especially at Radiant/)
  assert.deepEqual(snapshot.rows.map(r => r.label), ['Radiant', 'New rank', 'Immortal 3', 'Immortal 2', 'Immortal 1', 'Iron 1'])
  assert.deepEqual(snapshot.rows[0], {label: 'Radiant', count: 2, share: 0.3125})
  assert.equal(snapshot.rows[1].share, 0)
  assert.equal(snapshot.rows.reduce((sum, row) => sum + row.share, 0), 100)
})

test('selects the combined PC file explicitly, and rejects an unsupported shard', async () => {
  const {fetcher, calls} = responses()
  const snapshot = await collectValorantRegion('all', undefined, fetcher)
  assert.equal(calls[2].pathname, `/statistics/${actId}/ALL/ranks.json.gz`)
  assert.equal(snapshot.region, 'all')
  assert.match(snapshot.coverage, /North America, Europe, Korea, Brazil, Latin America, and Asia-Pacific/)
  await assert.rejects(collectValorantRegion('euw', undefined, fetcher), /Unsupported/)
})

test('reads the same counts from a gzip file and rejects truncated gzip', async () => {
  const body = gzipSync(JSON.stringify(data))
  const fetcher = responses({body, contentType: 'application/gzip'}).fetcher
  const compressed = await collectValorantRegion('na', undefined, fetcher)
  const decoded = await collectValorantRegion('na', undefined, responses().fetcher)
  assert.deepEqual(compressed.rows, decoded.rows)
  assert.equal(compressed.playerCount, decoded.playerCount)
  await assert.rejects(collectValorantRegion('na', undefined, responses({body: body.subarray(0, 4), contentType: 'application/gzip'}).fetcher))
})

test('rejects a month different from the file date and missing measurement dates', async () => {
  await assert.rejects(collectValorantRegion('na', '2026-10', responses().fetcher), /observed in 2026-11/)
  await assert.rejects(collectValorantRegion('na', undefined, responses({modified: ''}).fetcher), /observation date/)
})

test('rejects unknown structure, ambiguous legends, and incomplete or malformed counts', async () => {
  for (const [change, error] of [
    [{html: '<script type="module" src="https://other.example/main.js"></script>'}, /app bundle/],
    [{script: script + 'let duplicate={3:"Iron 1",28:"Radiant"};'}, /rank legend/],
    [{data: data.slice(1)}, /incomplete/],
    [{data: [...data.slice(1), data[1]]}, /invalid rank ID/],
    [{data: [{r: 777, c: 30}, ...data.slice(1)]}, /invalid rank ID/],
    [{data: [{r: 3, c: -1}, ...data.slice(1)]}, /player count/],
  ]) {
    await assert.rejects(collectValorantRegion('kr', undefined, responses(change).fetcher), error)
  }
})
