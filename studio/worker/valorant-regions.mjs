import {gunzipSync} from 'node:zlib'

const origin = 'https://www.vstats.gg'
const regions = {
  all: 'North America, Europe, Korea, Brazil, Latin America, and Asia-Pacific',
  na: 'North America',
  eu: 'Europe',
  kr: 'Korea',
  br: 'Brazil',
  latam: 'Latin America',
}

async function readSource(url, format, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: {'User-Agent': 'RankAtlas/1.0 (public rank distribution reader)'},
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`VStats returned HTTP ${response.status}.`)
  if (!format.test(response.headers.get('content-type') || '')) {
    throw new Error('VStats returned an unexpected content type.')
  }
  return response
}

function appBundlePath(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*>/gi)].map(([tag]) => tag)
  const bundles = scripts.filter(tag => /\btype=["']module["']/i.test(tag))
    .flatMap(tag => tag.match(/\bsrc=["'](\/assets\/index-[\w-]+\.js)["']/i)?.slice(1) ?? [])
  if (bundles.length !== 1) throw new Error('Could not identify the VStats app bundle.')
  return bundles[0]
}

// VStats publishes the active act ID and numeric tier legend in its web app.
// Read these as data; a changed bundle must never make the worker execute remote code.
function readLegend(script) {
  const actId = /\bACTIVE_ACT\s*:\s*"([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})"/i.exec(script)?.[1]
  const act = /\bACTIVE_ACT_SHORT\s*:\s*"([^"\r\n]{1,80})"/.exec(script)?.[1]
  if (!actId || !act) throw new Error('Could not read the active VStats act.')
  const tables = [...script.matchAll(/\{\s*(?:\d+\s*:\s*"[^"\\]{1,100}"\s*,?\s*)+\}/g)]
    .map(([table]) => table).filter(table => table.includes('"Iron 1"') && table.includes('"Radiant"'))
  if (tables.length !== 1) throw new Error('Could not identify the VStats rank legend.')
  const entries = [...tables[0].matchAll(/(\d+)\s*:\s*"([^"]+)"/g)]
    .map(([, id, label]) => [Number(id), label])
  const ranks = new Map(entries)
  if (ranks.size !== entries.length || new Set(ranks.values()).size !== ranks.size) {
    throw new Error('VStats returned duplicate rank IDs or labels.')
  }
  return {actId, act, ranks}
}

function rankRows(data, ranks) {
  if (!Array.isArray(data) || data.length !== ranks.size) {
    throw new Error('VStats returned an incomplete rank table.')
  }
  const seen = new Set()
  let playerCount = 0
  const rows = data.map(({r, c}) => {
    if (!ranks.has(r) || seen.has(r) || !Number.isSafeInteger(c) || c < 0) {
      throw new Error('VStats returned an invalid rank ID or player count.')
    }
    seen.add(r)
    playerCount += c
    return {id: r, label: ranks.get(r), count: c}
  })
  if (!Number.isSafeInteger(playerCount) || playerCount <= 0) throw new Error('VStats has no valid ranked population.')
  return {
    playerCount,
    rows: rows.sort((a, b) => b.id - a.id)
      .map(({label, count}) => ({label, count, share: count * 100 / playerCount})),
  }
}

/** Read the observed current-act PC rank counts; the data file date determines the snapshot month. */
export async function collectValorantRegion(region, requestedPeriod, fetchImpl = fetch) {
  if (!Object.hasOwn(regions, region)) throw new Error('Unsupported VStats region.')
  const sourceUrl = new URL('/ranks', origin)
  sourceUrl.searchParams.set('platform', 'pc')
  // The combined table is the uppercase ALL file. Omit the region query to use the site's default.
  const shard = region === 'all' ? 'ALL' : region
  if (region !== 'all') sourceUrl.searchParams.set('region', region)
  const page = await readSource(sourceUrl.href, /text\/html/i, fetchImpl)
  const bundleUrl = new URL(appBundlePath(await page.text()), origin)
  const bundle = await readSource(bundleUrl.href, /(?:java|ecma)script/i, fetchImpl)
  const {actId, act, ranks} = readLegend(await bundle.text())
  const countsUrl = `${origin}/statistics/${actId}/${shard}/ranks.json.gz`
  const file = await readSource(countsUrl, /^application\/(?:json|gzip|x-gzip|octet-stream)\b/i, fetchImpl)
  const measured = Date.parse(file.headers.get('last-modified') ?? '')
  const collectedAt = new Date().toISOString()
  if (!Number.isFinite(measured) || measured > Date.parse(collectedAt)) {
    throw new Error('The VStats rank file has no valid observation date.')
  }
  const measuredAt = new Date(measured).toISOString()
  const period = measuredAt.slice(0, 7)
  if (requestedPeriod !== undefined && requestedPeriod !== period) {
    throw new Error(`The current VStats rank file was observed in ${period}.`)
  }
  sourceUrl.searchParams.set('act', actId)
  // Fetch decodes HTTP Content-Encoding. A .gz file served directly still contains gzip bytes.
  const bytes = Buffer.from(await file.arrayBuffer())
  const json = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes, {maxOutputLength: 2_000_000}) : bytes
  const population = rankRows(JSON.parse(json.toString('utf8')), ranks)
  return {
    game: 'valorant', region, queue: 'competitive', platform: 'pc', period, collectedAt, measuredAt, act,
    sourceName: 'VStats', sourceUrl: sourceUrl.href,
    coverage: `Ranked PC accounts tracked by VStats in ${regions[region]}. Percentiles are estimates, especially at Radiant.`,
    ...population,
  }
}
