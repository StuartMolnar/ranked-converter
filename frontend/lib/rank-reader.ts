import type { Dataset } from './datasets.ts'
import { approvedPeriods, mergeCatalog, type GameId, type Rank, type RankSnapshot, type RegionId } from './rank-content.ts'
import { publishedQuery } from './published-query.ts'

export interface SourceDataset extends Dataset {
  measuredAt: string | null
  playerCount: number | null
  coverage: string | null
  platform: "pc" | null
  act: string | null
  collectedAt: string | null
  caveat: string | null
}

export interface Edition {
  region: RegionId
  period: string
  datasets: Record<GameId, SourceDataset>
}

export interface RankPresentation {
  game: GameId
  name: string
  iconUrl: string | null
  explanation: string | null
}

interface LadderNote {
  _id: string
  game: GameId
  fromPeriod: string
  toPeriod?: string | null
  text: string
  sourceUrl: string
}

interface Faq {
  question: string
  answer: string
}

export interface RankPageContent {
  editions: Edition[]
  ranks: RankPresentation[]
  notes: LadderNote[]
  faqs: Faq[]
}

interface PublishedRankDocuments {
  ranks: Rank[]
  snapshots: RankSnapshot[]
  notes: LadderNote[]
  faqs: Faq[] | null
}

const query = `{
  "ranks": *[_type == "rankDefinition"]{_id,_type,game,name,order,aliases,explanation,"iconUrl":icon.asset->url},
  "snapshots": *[_type == "rankSnapshot"]{_id,_type,game,region,queue,period,collectedAt,measuredAt,playerCount,coverage,platform,act,sourceMode,sourceName,sourceUrl,sourceUrls,caveat,expectedRankIds,rows[]{_key,label,share,count,topPercent,rankId,correctedShare,correctedTopPercent,reason,dismissed}},
  "notes": *[_type == "rankNote"] | order(fromPeriod desc,_id){_id,game,fromPeriod,toPeriod,text,sourceUrl},
  "faqs": *[_id == "converterPage" && _type == "converterPage"][0].faqs[]{question,answer}
}`

function safeSourceUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
  } catch { return false }
}

function badgeUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !safeSourceUrl(value)) return null
  const url = new URL(value)
  if (url.origin !== 'https://cdn.sanity.io' || !url.pathname.startsWith('/images/')) return null
  url.search = 'w=192&h=192&fit=max&auto=format'
  return url.toString()
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function validNote(note: LadderNote): boolean {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/
  return Boolean(note && nonempty(note._id) && (note.game === 'league' || note.game === 'valorant')
    && month.test(note.fromPeriod) && (!note.toPeriod || (month.test(note.toPeriod) && note.toPeriod >= note.fromPeriod))
    && nonempty(note.text) && safeSourceUrl(note.sourceUrl))
}

function forDisplay(dataset: Dataset, snapshot: RankSnapshot): SourceDataset {
  return {
    ...dataset, measuredAt: snapshot.measuredAt || null, playerCount: snapshot.playerCount ?? null,
    coverage: nonempty(snapshot.coverage) ? snapshot.coverage.trim() : null, platform: snapshot.platform || null,
    act: nonempty(snapshot.act) ? snapshot.act.trim() : null, collectedAt: snapshot.collectedAt || null,
    caveat: nonempty(snapshot.caveat) ? snapshot.caveat.trim() : null,
  }
}

export function rankPageContent(docs?: Partial<PublishedRankDocuments> | null): RankPageContent {
  const catalog = mergeCatalog(Array.isArray(docs?.ranks) ? docs.ranks : [])
  const snapshots = Array.isArray(docs?.snapshots) ? docs.snapshots.filter(s => s && safeSourceUrl(s.sourceUrl)) : []
  let pairs = approvedPeriods(snapshots, catalog)
  if (!pairs.length) pairs = approvedPeriods([], mergeCatalog([]))
  const editions = pairs.map(({ region, period, datasets, snapshots: pair }) => ({
    region, period,
    datasets: { league: forDisplay(datasets.league, pair.league), valorant: forDisplay(datasets.valorant, pair.valorant) },
  }))
  const ranks = catalog.map(({game, name, iconUrl, explanation}) => ({
    game, name, iconUrl: badgeUrl(iconUrl), explanation: nonempty(explanation) ? explanation.trim() : null,
  })).filter(rank => rank.iconUrl || rank.explanation)
  const notes = Array.isArray(docs?.notes) ? docs.notes.filter(validNote) : []
  const faqs = Array.isArray(docs?.faqs) ? docs.faqs.filter(faq => faq && nonempty(faq.question) && nonempty(faq.answer)) : []
  return { editions, ranks, notes, faqs }
}

export async function getRankPageContent(): Promise<RankPageContent> {
  try {
    return rankPageContent(await publishedQuery<PublishedRankDocuments>(query))
  } catch (error) {
    console.warn('Serving bundled rank data.', error instanceof Error ? error.message : 'Query failed')
    return rankPageContent()
  }
}
