import {parse} from 'parse5'

const tracked = ['na', 'euw', 'eune', 'br', 'kr', 'me', 'oce', 'jp', 'las', 'lan', 'ru', 'tr', 'sea', 'tw', 'vn']
const regions = {na: ['na'], eu: ['euw', 'eune'], latam: ['lan', 'las'], br: ['br'], kr: ['kr'], all: tracked}
const sourceUrlFor = server => 'https://op.gg/lol/statistics/tiers?region=' + server
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value

function* elements(node, tag) {
  for (const child of node.childNodes ?? []) {
    if (child.tagName === tag) yield child
    yield* elements(child, tag)
  }
}

function content(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(content).join('')
}

function summoners(cell) {
  const match = /^([\d,]+)\s*\(\s*\d+(?:\.\d+)?\s*%\s*\)$/.exec(content(cell).trim())
  if (!match || !/^(?:0|[1-9]\d{0,2}(?:,\d{3})*|[1-9]\d*)$/.test(match[1])) {
    throw new Error('OP.GG returned an invalid ranked account count.')
  }
  const count = Number(match[1].replaceAll(',', ''))
  if (!Number.isSafeInteger(count)) throw new Error('OP.GG returned an invalid ranked account count.')
  return count
}

// The visible table rounds percentages. Its hydration data also contains the exact
// population and the timezone-qualified timestamp for the source's aggregate.
function metadata(document) {
  const matches = []
  for (const script of elements(document, 'script')) {
    const match = /^self\.__next_f\.push\((\[.*\])\);?$/s.exec(content(script).trim())
    if (!match) continue
    const [, chunk] = JSON.parse(match[1])
    if (typeof chunk !== 'string') continue
    for (const meta of chunk.matchAll(/"meta"\s*:\s*(\{[^{}]*"total_player"[^{}]*\})/g)) {
      matches.push(JSON.parse(meta[1]))
    }
  }
  if (matches.length !== 1) throw new Error('OP.GG did not identify a single dated rank distribution.')
  const {total_player: total, created_at: stamp} = matches[0]
  if (!Number.isSafeInteger(total) || total <= 0 || typeof stamp !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp) ||
      !Number.isFinite(Date.parse(stamp))) throw new Error('OP.GG returned invalid distribution metadata.')
  return {total, measuredAt: new Date(stamp).toISOString()}
}

export function parseLeagueServer(html, server) {
  const doc = parse(html)
  const selector = [...elements(doc, 'select')].find(select => attr(select, 'id') === 'selectChampionRegion')
  const choices = selector ? [...elements(selector, 'option')] : []
  const selected = choices.filter(choice => attr(choice, 'selected') !== undefined)
  if (selected.length !== 1 || attr(selected[0], 'value') !== server) {
    throw new Error(`OP.GG did not return the requested server (${server}).`)
  }
  const tables = [...elements(doc, 'table')].filter(table =>
    [...elements(table, 'th')].map(cell => content(cell).trim()).join('|') === 'Tier|Summoner count|Cumulative')
  if (tables.length !== 1) throw new Error('OP.GG did not return one detailed rank table.')
  const {total, measuredAt} = metadata(doc)
  const body = [...elements(tables[0], 'tbody')][0]
  let sum = 0
  const seen = new Set()
  const rows = []
  for (const row of body ? elements(body, 'tr') : []) {
    const cells = [...elements(row, 'td')]
    if (cells.length !== 3) throw new Error('OP.GG returned an incomplete division row.')
    // Preserve new names for Studio's rank review, while mapping OP.GG's Arabic
    // division suffixes to the League catalog's Roman numerals.
    const label = content(cells[0]).trim().replace(/\s+([1-4])$/, (_, n) => ' ' + ['I', 'II', 'III', 'IV'][+n - 1])
    const count = summoners(cells[1])
    sum += count
    if (!label || seen.has(label.toLowerCase()) || sum !== summoners(cells[2])) {
      throw new Error('OP.GG returned duplicate divisions or inconsistent cumulative counts.')
    }
    seen.add(label.toLowerCase())
    rows.push({label, count})
  }
  if (total !== sum || !rows.length) throw new Error('The division counts do not match the ranked population.')
  return {rows, total, measuredAt, available: choices.map(choice => attr(choice, 'value')).filter(value => value !== 'global')}
}

export async function collectLeagueRegion(region, requestedPeriod, {fetch: fetchPage = fetch, collectedAt} = {}) {
  if (!Object.hasOwn(regions, region)) throw new Error('Unsupported League region.')
  const servers = regions[region]
  const pages = []
  // All tracked regions requires one table per server: OP.GG falls back to NA
  // when the global value is requested. Limit concurrent requests to the site.
  for (let i = 0; i < servers.length; i += 3) {
    const group = await Promise.all(servers.slice(i, i + 3).map(async server => {
      const response = await fetchPage(sourceUrlFor(server), {
        headers: {Accept: 'text/html', 'User-Agent': 'RankAtlas/1.0 (public rank distribution reader)'},
        redirect: 'error', signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
        throw new Error(`OP.GG did not return a rank distribution for ${server}.`)
      }
      return parseLeagueServer(await response.text(), server)
    }))
    pages.push(...group)
  }
  if (region === 'all' && pages.some(({available}) => available.length !== tracked.length || tracked.some(server => !available.includes(server)))) {
    throw new Error('The set of servers tracked by OP.GG has changed.')
  }
  const dates = pages.map(page => page.measuredAt).sort()
  const measuredAt = dates.at(-1)
  const period = measuredAt.slice(0, 7)
  if (dates[0].slice(0, 10) !== measuredAt.slice(0, 10)) throw new Error('The regional counts come from different UTC dates.')
  const fetchedAt = collectedAt ?? new Date().toISOString()
  if (Date.parse(measuredAt) > Date.parse(fetchedAt)) throw new Error('OP.GG returned a future observation.')
  if (requestedPeriod && requestedPeriod !== period) throw new Error(`OP.GG currently provides data for ${period}.`)
  if (pages.some(({rows}) => rows.length !== pages[0].rows.length || rows.some((row, i) => row.label !== pages[0].rows[i].label))) {
    throw new Error('The regional rank ladders do not contain the same ordered divisions.')
  }
  const playerCount = pages.reduce((sum, page) => sum + page.total, 0)
  const rows = pages[0].rows.map(({label}, index) => {
    const count = pages.reduce((sum, page) => sum + page.rows[index].count, 0)
    return {label, count, share: count * 100 / playerCount}
  })
  return {
    game: 'league', region, queue: 'solo', platform: 'pc', period, measuredAt, collectedAt: fetchedAt, playerCount, rows,
    sourceName: 'OP.GG', sourceUrl: sourceUrlFor(servers[0]),
    ...(servers.length > 1 && {sourceUrls: servers.map(sourceUrlFor)}),
    coverage: 'OP.GG ranked Solo/Duo accounts on ' + servers.map(server => server.toUpperCase()).join(', ') + '.',
  }
}
