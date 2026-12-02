import {useMemo, useState} from 'react'
import type {SanityDocument} from 'sanity'
import {IntentLink} from 'sanity/router'
import {compareRank, type GameId} from '../../frontend/lib/ranks'
import type {RankSnapshot} from '../../frontend/lib/rank-content'
import {compareSnapshotVersions, type PreviewSource} from './snapshot-comparison'
import {useStudioQuery} from './useStudioQuery'
import './rank-workflow.css'

const previewQuery = `{
  "ranks": *[_type == "rankDefinition" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{_id,_type,game,name,order,aliases},
  "published": *[_type == "rankSnapshot" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))],
  "drafts": *[_type == "rankSnapshot" && _id in path("drafts.**")]
}`

type Result = ReturnType<typeof compareRank>
const pct = new Intl.NumberFormat('en', {maximumFractionDigits: 3})
const defaultRanks = {league: 'Gold II', valorant: 'Gold 3'}

function ComparisonCard({title, period, result, targetName}: {
  title: string; period: string; result: Result; targetName: string
}) {
  return <section>
    <h3>{title}</h3>
    <p>{period}</p>
    {result ? <dl>
      <dt>Source midpoint</dt><dd>Top {pct.format(result.topPercent)}%</dd>
      <dt>{targetName} match</dt><dd><strong>{result.target.name}</strong></dd>
      <dt>Matched division boundaries</dt><dd>Top {pct.format(result.target.topStart)}% to {pct.format(result.target.topEnd)}%</dd>
    </dl> : <p>This division is absent from this snapshot.</p>}
  </section>
}

export function SnapshotPreview({document}: {document: {displayed: Partial<SanityDocument>}}) {
  const {data, error, refresh} = useStudioQuery<PreviewSource>(previewQuery)
  const [game, setGame] = useState<GameId>('league')
  const [selected, setSelected] = useState('')
  const draft = document.displayed as unknown as RankSnapshot
  const comparison = useMemo(() => data ? compareSnapshotVersions(draft, data) : undefined, [data, draft])
  const published = comparison?.current
  const proposed = comparison?.proposed
  const other: GameId = game === 'league' ? 'valorant' : 'league'
  const names = Array.from(new Set([
    ...proposed?.[game].ranks.map((r) => r.name) ?? [],
    ...published?.datasets[game].ranks.map((r) => r.name) ?? [],
  ]))
  const rank = names.includes(selected) ? selected : names.includes(defaultRanks[game]) ? defaultRanks[game] : (names[0] ?? '')
  const targetName = game === 'league' ? 'Valorant' : 'League'
  return <section className="rank-studio-panel">
    <div className="rank-studio-heading rank-preview-heading"><h2>Comparison preview</h2>
      <button type="button" onClick={refresh}>Refresh data</button></div>
    {error && <p role="alert">{error} <button type="button" onClick={refresh}>Retry</button></p>}
    {!data && !error && <p>Loading the published ladders…</p>}
    {comparison?.errors?.length ? <ul aria-label="Preview unavailable">{comparison.errors.map((message, i) => <li key={i}>{message}</li>)}</ul> : null}
    {proposed && comparison && <>
      <p>{proposed[game].scope}</p>
      {comparison.trackedPairPreferred && <p>The converter already has a published tracked pair for this region and month. That pair takes priority over the archive comparison below.</p>}
      {comparison.targetIsDraft && <p>The other game also has an unpublished snapshot for this region and month. This preview assumes both are published. <IntentLink intent="edit" params={{id: comparison.targetId, type: 'rankSnapshot'}}>Open the other snapshot</IntentLink></p>}
      <div className="rank-preview-controls">
        <label>Source game
          <select value={game} onChange={(e) => {setGame(e.target.value as GameId); setSelected('')}}>
            <option value="league">League of Legends</option><option value="valorant">Valorant</option>
          </select>
        </label>
        <label>Rank to compare
          <select value={rank} onChange={(e) => setSelected(e.target.value)}>
            {names.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="rank-preview-results">
        {published && <ComparisonCard title="Published comparison" period={published.datasets[game].period} targetName={targetName}
          result={compareRank(published.datasets[game].ranks, published.datasets[other].ranks, rank)}/>}
        <ComparisonCard title={comparison.targetIsDraft ? 'Both drafts published' : 'Proposed comparison'} period={proposed[game].period} targetName={targetName}
          result={compareRank(proposed[game].ranks, proposed[other].ranks, rank)}/>
      </div>
    </>}
  </section>
}
