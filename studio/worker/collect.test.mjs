import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDistribution } from './collect.mjs'

const collectionTime = '2026-12-01T15:00:00.000Z'
const leagueScope = 'The entire player base in all regions is considered. Only solo queue data.'
const valorantScope = 'The statistics in the graphs and the tables below consider all the competitive games in any region.'
const shares = `<table><thead><tr><th>Rank</th><th>Percentage</th><th>Rank</th><th>Percentage</th></tr></thead>
<tbody><tr><td>Iron IV</td><td>11%</td><td>Gold I</td><td>33.75%</td></tr>
<tr><td>New Rank</td><td>24.25%</td><td>Master</td><td>31%</td></tr>
<tr><td></td><td></td><td></td><td></td></tr></tbody></table>`
const cumulative = shares.replaceAll('Percentage', 'Top%')

function article(section, game = 'league') {
  const league = game === 'league'
  return `<main><article><h1>${league ? 'League of Legends' : 'Valorant'} Rank Distribution in August 2026</h1>
  <p>${league ? leagueScope : valorantScope}</p>${section}</article></main>`
}

const current = `<h2>August 2026</h2>${cumulative}${shares}`
const older = `<h2>June 2026</h2>${shares.replaceAll('New Rank', 'Older Label')}`
const sections = `<h2>Unrelated statistics</h2>${shares}${current}${older}`

test('binds the exact table to the title month, preserves labels and orders column pairs strongest first', () => {
  const snapshot = parseDistribution('league', article(sections), undefined, collectionTime)
  assert.equal(snapshot.period, '2026-08')
  assert.equal(snapshot.region, 'all')
  assert.equal(snapshot.queue, 'solo')
  assert.equal(snapshot.collectedAt, collectionTime)
  assert.match(snapshot.sourceUrl, /#:~:text=August%202026$/)
  assert.deepEqual(snapshot.rows, [
    { label: 'Master', share: 31 }, { label: 'Gold I', share: 33.75 },
    { label: 'New Rank', share: 24.25 }, { label: 'Iron IV', share: 11 },
  ])
})

test('requested historical month must exist in the chosen game', () => {
  const html = article(sections, 'valorant')
  const snapshot = parseDistribution('valorant', html, '2026-06', collectionTime)
  assert.equal(snapshot.queue, 'competitive')
  assert.equal(snapshot.period, '2026-06')
  assert.equal(snapshot.rows[2].label, 'Older Label')
  assert.throws(() => parseDistribution('valorant', html, '2026-07', collectionTime), /dated valorant section/)
  assert.throws(() => parseDistribution('valorant', html, '2027-01', collectionTime), /valid measurement month/)
  assert.throws(() => parseDistribution('league', html), /expected game/)
})

test('missing or ambiguous dated shares cannot be filled from cumulative or older tables', () => {
  const parse = (section) => parseDistribution('league', article(section), undefined, collectionTime)
  assert.throws(() => parse(`<h2>August 2026</h2>${cumulative}${older}`), /Rank\/Percentage table/)
  assert.throws(() => parse(current + shares), /found 2/)
  assert.throws(() => parse(current + current), /found 2/)
  assert.throws(() => parse(older), /dated league section/)
  assert.throws(() => parse(`<h2>August 2026 forecast</h2>${shares}`), /dated league section/)
})

test('scope drift, malformed rows and duplicate ranks fail explicitly', () => {
  const parse = (html) => parseDistribution('league', html, undefined, collectionTime)
  const html = article(current)
  assert.throws(() => parse(html.replace(leagueScope, 'North America only')), /queue and region/)
  assert.throws(() => parse(article(current + `<p>${leagueScope}</p>`).replace(leagueScope, 'North America only')), /queue and region/)
  assert.throws(() => parse(html.replaceAll('11%', 'unknown')), /incomplete rank or percentage/)
  assert.throws(() => parse(html.replaceAll('Iron IV', 'New rank')), /Duplicate rank/)
  assert.throws(() => parse(html.replaceAll('31%', '101%')), /at most 100/)
  assert.throws(() => parse(html.replaceAll('<td>31%</td>', '')), /number of cells/)
})
