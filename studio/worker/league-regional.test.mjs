import assert from 'node:assert/strict'
import test from 'node:test'
import {collectLeagueRegion, parseLeagueServer} from './league-regional.mjs'

const tracked = ['na', 'euw', 'eune', 'br', 'kr', 'me', 'oce', 'jp', 'las', 'lan', 'ru', 'tr', 'sea', 'tw', 'vn']
const stamp = '2026-12-01T06:00:00+09:00'
const collectedAt = '2026-12-01T00:00:00.000Z'

// Small source-shaped fixtures retain OP.GG's public selection, table, and count metadata.
function page(server, counts, when = stamp, labels = ['Challenger', 'Diamond 1', 'Iron 4']) {
  const choices = ['global', ...tracked]
    .map(id => `<option value="${id}"${id === server ? ' selected' : ''}>${id}</option>`).join('')
  let total = 0
  const rows = counts.map((n, i) => {
    total += n
    return `<tr><td>${labels[i]}</td><td>${n} (0.02%)</td><td>${total} (100%)</td></tr>`
  })
  const payload = JSON.stringify([1, '58:' + JSON.stringify({meta: {total_player: total, created_at: when}})])
  return `<select id="selectChampionRegion">${choices}</select>
    <table><thead><tr><th>Tier</th><th>Summoner count</th><th>Cumulative</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <script>self.__next_f.push(${payload})</script>`
}

function options(pages) {
  return {collectedAt, fetch: async url => {
    const html = pages[new URL(url).searchParams.get('region')]
    return new Response(html || '', {status: html ? 200 : 503, headers: {'content-type': 'text/html'}})
  }}
}

test('OP.GG rank labels, measurement month and totals come from source data', async () => {
  const data = await collectLeagueRegion('na', '2026-11', options({na: page('na', [2, 8, 90])}))
  assert.equal(data.period, '2026-11')
  assert.equal(data.measuredAt, '2026-11-30T21:00:00.000Z')
  assert.equal(data.playerCount, 100)
  assert.deepEqual(data.rows, [
    {label:'Challenger', count:2, share:2}, {label:'Diamond I', count:8, share:8}, {label:'Iron IV', count:90, share:90},
  ])
})

test('combined Europe and Latin America are weighted by counts from both servers', async () => {
  for (const [region, first, second] of [['eu', 'euw', 'eune'], ['latam', 'lan', 'las']]) {
    const data = await collectLeagueRegion(region, undefined, options({
      [first]: page(first, [20, 30, 50]), [second]: page(second, [7, 83, 710]),
    }))
    assert.equal(data.region, region)
    assert.deepEqual(data.sourceUrls.map(url => new URL(url).searchParams.get('region')), [first, second])
    assert.equal(data.playerCount, 900)
    assert.deepEqual(data.rows[0], {label:'Challenger', count:27, share:3})
    assert.ok(data.coverage.includes(first.toUpperCase()) && data.coverage.includes(second.toUpperCase()))
  }
})

test('a region fallback, missing server or mismatched source date or ladder prevents partial pooling', async () => {
  const west = page('euw', [20, 30, 50])
  const collect = other => collectLeagueRegion('eu', undefined, options({euw: west, eune: other}))
  await assert.rejects(collect(page('na', [1, 9, 90])), /requested server/)
  await assert.rejects(collect(undefined), /eune/)
  await assert.rejects(collect(page('eune', [1, 9, 90], '2026-11-29T21:00:00Z')), /UTC dates/)
  await assert.rejects(collect(page('eune', [1, 9, 90], stamp, ['Challenger', 'New Rank', 'Iron 4'])), /ladders/)
  await assert.rejects(collectLeagueRegion('euw', undefined, options({})), /Unsupported/)
  await assert.rejects(collectLeagueRegion('eu', '2026-12', options({euw:west, eune:page('eune', [1,9,90])})), /2026-11/)
})

test('source counts are verified against both running and final totals', () => {
  const original = page('na', [1, 9, 90])
  assert.throws(() => parseLeagueServer(original.replace('10 (100%)', '11 (100%)'), 'na'), /cumulative/)
  assert.throws(() => parseLeagueServer(original.replace('total_player\\":100', 'total_player\\":105'), 'na'), /ranked population/)
  assert.throws(() => parseLeagueServer(original.replaceAll('total_player', 'missing_total'), 'na'), /dated rank distribution/)
  assert.throws(() => parseLeagueServer(original.replace('Diamond 1', 'Challenger'), 'na'), /duplicate/)
})

test('all tracked regions pools every server and fails if OP.GG changes its coverage', async () => {
  const pages = Object.fromEntries(tracked.map(server => [server, page(server, [2, 12, 86])]))
  const data = await collectLeagueRegion('all', undefined, options(pages))
  assert.equal(data.playerCount, 1500)
  assert.equal(data.rows[0].count, 30)
  assert.equal(data.sourceUrls.length, 15)
  pages.jp = pages.jp.replace('</select>', '<option value="new">New</option></select>')
  await assert.rejects(collectLeagueRegion('all', undefined, options(pages)), /set of servers/)
})
