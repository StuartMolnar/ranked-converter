import { parse } from 'parse5'
import {collectLeagueRegion} from './league-regional.mjs'
import {collectValorantRegion} from './valorant-regions.mjs'
import {checkRequest} from './import.mjs'

const sources = {
  league: {
    title: 'League of Legends Rank Distribution',
    url: 'https://www.esportstales.com/league-of-legends/rank-distribution-percentage-of-players-by-tier',
    queue: 'solo',
    scope: /the entire player base in all regions is considered\. only solo queue data\./i,
  },
  valorant: {
    title: 'Valorant Rank Distribution',
    url: 'https://www.esportstales.com/valorant/rank-distribution-and-percentage-of-players-by-tier',
    queue: 'competitive',
    scope: /the statistics in the graphs and the tables below consider all the competitive games in any region\./i,
  },
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const monthPattern = new RegExp(`\\b(${months.join('|')}) (20\\d{2})\\b`, 'i')

function sourceFor(game) {
  if (!Object.hasOwn(sources, game)) throw new Error('Choose League of Legends or Valorant.')
  return sources[game]
}

function* elements(node, tags) {
  for (const child of node.childNodes ?? []) {
    if (tags.includes(child.tagName)) yield child
    yield* elements(child, tags)
  }
}

function textContent(node) {
  if (node.nodeName === '#text') return node.value
  return (node.childNodes ?? []).map(textContent).join('')
}

function textOf(node) {
  return textContent(node).replace(/\s+/g, ' ').trim()
}

function findPeriod(text) {
  const match = monthPattern.exec(text)
  if (!match) return undefined
  const month = months.findIndex((name) => name.toLowerCase() === match[1].toLowerCase()) + 1
  return { period: `${match[2]}-${String(month).padStart(2, '0')}`, heading: match[0] }
}

function cells(row) {
  return row.childNodes.filter((node) => node.tagName === 'td' || node.tagName === 'th').map(textOf)
}

function shareColumns(table) {
  const firstRow = elements(table, ['tr']).next().value
  if (!firstRow) return 0
  const headers = cells(firstRow).map((header) => header.toLowerCase())
  if (!headers.length || headers.length % 2) return 0
  return headers.every((header, i) => header === (i % 2 ? 'percentage' : 'rank')) ? headers.length / 2 : 0
}

// The source fills each column pair from weakest to strongest, continuing in the next pair.
function readRows(table, pairCount) {
  const columns = Array.from({ length: pairCount }, () => [])
  const seen = new Set()
  for (const tr of [...elements(table, ['tr'])].slice(1)) {
    const values = cells(tr)
    if (values.length !== pairCount * 2) throw new Error('The rank table has an unexpected number of cells.')
    for (let i = 0; i < pairCount; i++) {
      const [label, value] = values.slice(i * 2, i * 2 + 2)
      if (!label && !value) continue
      if (!label || !/^\d+(?:\.\d+)?\s*%$/.test(value)) throw new Error('The source returned an incomplete rank or percentage.')
      const share = Number.parseFloat(value)
      if (!(share > 0 && share <= 100)) throw new Error('A rank share must be greater than zero and at most 100%.')
      if (seen.has(label.toLowerCase())) throw new Error(`Duplicate rank label: ${label}`)
      seen.add(label.toLowerCase())
      columns[i].push({ label, share })
    }
  }
  const rows = columns.flat().reverse()
  if (!rows.length) throw new Error('The rank table is empty.')
  return rows
}

/** Read the source's measured month. An absent or ambiguous table is a failed import. */
export function parseDistribution(game, html, requestedPeriod, collectedAt = new Date().toISOString()) {
  const source = sourceFor(game)
  const [article] = elements(parse(html), ['article'])
  const title = article && elements(article, ['h1']).next().value
  const titleText = title && textOf(title)
  const latest = titleText && findPeriod(titleText)
  if (!latest || !titleText.toLowerCase().startsWith(source.title.toLowerCase())) {
    throw new Error('The article title no longer identifies the expected game and measurement month.')
  }
  const period = requestedPeriod || latest.period
  if (!/^20\d{2}-(?:0[1-9]|1[0-2])$/.test(period) || period > collectedAt.slice(0, 7)) {
    throw new Error('Choose a valid measurement month that has already started.')
  }
  // Scope statements from archived months cannot establish the scope of the current article.
  let hasScope = false
  for (const node of elements(article, ['p', 'h2'])) {
    if (node.tagName === 'h2' && findPeriod(textOf(node))?.heading === textOf(node)) break
    if (node.tagName === 'p' && source.scope.test(textOf(node))) {
      hasScope = true
      break
    }
  }
  if (!hasScope) {
    throw new Error('The publisher no longer confirms the expected queue and region coverage.')
  }

  const content = [...elements(article, ['h1', 'h2', 'table'])]
  const sections = content.flatMap((node, index) => {
    if (node.tagName !== 'h2') return []
    const heading = textOf(node)
    const date = findPeriod(heading)
    return date?.period === period && date.heading === heading ? [{ index, heading }] : []
  })
  if (sections.length !== 1) throw new Error(`Expected one dated ${game} section for ${period}, found ${sections.length}.`)
  const { index, heading } = sections[0]
  const tables = []
  for (const node of content.slice(index + 1)) {
    if (node.tagName !== 'table') break
    const pairCount = shareColumns(node)
    if (pairCount) tables.push({ node, pairCount })
  }
  if (tables.length !== 1) throw new Error(`Expected one Rank/Percentage table for ${period}, found ${tables.length}.`)
  return {
    game, region: 'all', queue: source.queue, period, collectedAt,
    sourceName: 'Esports Tales',
    sourceUrl: `${source.url}#:~:text=${encodeURIComponent(heading)}`,
    rows: readRows(tables[0].node, tables[0].pairCount),
  }
}

export async function collect(game, requestedPeriod, region = 'all', sourceMode = region === 'all' ? 'archive' : 'regional') {
  checkRequest(game, requestedPeriod, region, sourceMode)
  if (sourceMode === 'regional') {
    const readRegion = game === 'league' ? collectLeagueRegion : collectValorantRegion
    return {...await readRegion(region, requestedPeriod), sourceMode}
  }
  const { url } = sourceFor(game)
  const response = await fetch(url, {
    headers: { Accept: 'text/html', 'User-Agent': 'RankAtlas/1.0 (public rank distribution reader)' },
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`Esports Tales returned HTTP ${response.status}.`)
  if (!response.headers.get('content-type')?.includes('text/html')) throw new Error('Esports Tales did not return an HTML article.')
  return {...parseDistribution(game, await response.text(), requestedPeriod), sourceMode}
}
