import { useState } from "react";
import type { Dataset } from "../lib/datasets";
import type { Edition, RankPageContent } from "../lib/rank-reader";
import { regionLabels, type RegionId } from "../lib/rank-content";
import { compareRank, type GameId, type RankBand } from "../lib/ranks";
import { Icon, RankBadge } from "./Marks";

export const gameIds: readonly GameId[] = ["league", "valorant"];

function percent(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: value > 0 && value < 0.1 ? 4 : 2 }) + "%";
}

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function range(band: RankBand) {
  return `${percent(band.topStart)}–${percent(band.topEnd)}`;
}

function startingRank(game: GameId, ranks: readonly RankBand[]) {
  const preferred = game === "league" ? "Gold II" : "Gold 2";
  return ranks.find((rank) => rank.name === preferred)?.name ?? ranks[0]?.name ?? "";
}

function PercentilePlot({ source, target, topPercent, sourceGame, targetGame }: {
  source: RankBand; target: RankBand; topPercent: number; sourceGame: Dataset; targetGame: Dataset;
}) {
  const rows = [
    { game: sourceGame, rank: source, style: "source" },
    { game: targetGame, rank: target, style: "target" },
  ];
  return (
    <section className="scale-section" aria-labelledby="scale-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="scale-title" className="scale-title flex items-center gap-2"><Icon name="chart" size={17}/>Percentile overlap</h3>
        <span className="scale-key flex items-center gap-2"><span aria-hidden="true" className="midpoint-key"/>Source midpoint</span>
      </div>
      <div className="scale-body">
        {rows.map(({game, rank, style}) => (
          <div className="scale-row" key={game.name}>
            <div className="scale-label"><i aria-hidden="true" className={`swatch ${style}`}/>{game.name}</div>
            <div className="scale-track" aria-hidden="true">
              {game.ranks.slice(1).map((division) => <i key={division.name} className="division-tick" style={{left:`${division.topStart}%`}}/>)}
              <span className={`rank-band ${style}`} style={{left:`${rank.topStart}%`, width:`${rank.share}%`}}/>
              <span className="midpoint-tick" style={{left:`${topPercent}%`}}/>
            </div>
            <p className="band-label"><span className="sr-only">{rank.name} occupies top </span>{range(rank)}</p>
          </div>
        ))}
        <div className="scale-axis" aria-hidden="true"><span>Top 0%</span><span>50%</span><span>100%</span></div>
      </div>
    </section>
  );
}

function AboutData({ edition, notes }: {edition: Edition; notes: RankPageContent["notes"]}) {
  return <section id="sources" className="sources-section scroll-mt-4" aria-labelledby="sources-title">
    <h3 id="sources-title" className="scale-title flex items-center gap-2"><Icon name="source" size={17}/>About this data</h3>
    <div className="source-cards grid md:grid-cols-2">
      {gameIds.map(game => {
        const data = edition.datasets[game];
        const relevant = notes.filter(note => note.game === game && note.fromPeriod <= edition.period && edition.period <= (note.toPeriod || note.fromPeriod));
        return <div className="source-card" key={game}>
          <a className="source-item" href={data.sourceUrl}>
            <span><strong>{data.name}</strong><span className="source-meta block">{data.scope}</span></span>
            <span className="source-site inline-flex items-center gap-1.5">{data.sourceName}<Icon name="external" size={14}/></span>
          </a>
          <p className="source-meta">
            Measured {data.measuredAt ? <time dateTime={data.measuredAt}>{dateLabel(data.measuredAt)}</time> : data.period}
            {data.collectedAt && <> · Collected <time dateTime={data.collectedAt}>{dateLabel(data.collectedAt)}</time></>}
          </p>
          {data.coverage && <p className="source-meta">{data.coverage}</p>}
          {(data.platform || data.act || data.playerCount != null) && <p className="source-meta">
            {[data.platform?.toUpperCase(), data.act, data.playerCount != null ? data.playerCount.toLocaleString("en-US") + " ranked accounts" : null].filter(Boolean).join(" · ")}
          </p>}
          {data.caveat && <p className="source-context">{data.caveat}</p>}
          {relevant.map(note => <p className="source-context" key={note._id}>{note.text} <a href={note.sourceUrl}>Source</a></p>)}
        </div>;
      })}
    </div>
  </section>;
}

export interface PreviewRank { game: GameId; name: string }

export default function RankComparison({ content, previewRank }: { content: RankPageContent; previewRank?: PreviewRank }) {
  const [game, setGame] = useState<GameId>(previewRank?.game ?? "league");
  const [choice, setChoice] = useState({region: content.editions[0].region, period: content.editions[0].period});
  const edition = content.editions.find(item => item.region === choice.region && item.period === choice.period) ?? content.editions[0];
  const months = content.editions.filter(item => item.region === edition.region);
  const regions = new Set(content.editions.map(item => item.region));
  const { datasets } = edition;
  const [rank, setRank] = useState(() => previewRank && datasets[game].ranks.some(item => item.name === previewRank.name)
    ? previewRank.name : startingRank(game, datasets[game].ranks));
  const otherGame = game === "league" ? "valorant" : "league";
  const sourceGame = datasets[game];
  const targetGame = datasets[otherGame];
  const match = compareRank(sourceGame.ranks, targetGame.ranks, rank);
  const missingData = !sourceGame.ranks.length || !targetGame.ranks.length;
  const sourceRank = content.ranks.find(item => item.game === game && item.name === rank);
  const targetRank = content.ranks.find(item => item.game === otherGame && item.name === match?.target.name);

  function changeGame(next: GameId) {
    setGame(next);
    setRank(startingRank(next, datasets[next].ranks));
  }

  function changeEdition(region: string, period: string) {
    const next = content.editions.find(item => item.region === region && item.period === period)
      ?? content.editions.find(item => item.region === region);
    if (!next) return;
    const ranks = next.datasets[game].ranks;
    if (rank && !ranks.some(item => item.name === rank)) setRank(startingRank(game, ranks));
    setChoice({region: next.region, period: next.period});
  }

  return (
    <section id="converter" className="converter-section scroll-mt-4" aria-labelledby="comparison-title">
      <div className="section-heading flex flex-wrap items-center justify-between gap-3">
        <h2 id="comparison-title" className="heading-lg">Compare ranks</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="edition-choice">Region
            <select value={edition.region} onChange={event => changeEdition(event.target.value, edition.period)}>
              {Object.entries(regionLabels).map(([id, label]) =>
                <option key={id} value={id} disabled={!regions.has(id as RegionId)}>
                  {label}{regions.has(id as RegionId) ? "" : " (awaiting data)"}
                </option>
              )}
            </select>
          </label>
          {months.length > 1 ? <label className="edition-choice">
            <Icon name="calendar" size={15}/> Comparison month
            <select value={edition.period} onChange={event => changeEdition(edition.region, event.target.value)}>
              {months.map(item => <option key={item.period} value={item.period}>{item.datasets.league.period}</option>)}
            </select>
          </label> : <a href="#sources" className="snapshot-link inline-flex items-center gap-2"><Icon name="calendar" size={15}/>{sourceGame.period}</a>}
        </div>
      </div>
      <div className="comparison-box">
        <div className="comparison-panels grid md:grid-cols-2">
          <div className="source-panel">
            <h3 className="panel-label flex items-center gap-2.5"><Icon name="tune" size={17}/>Your rank</h3>
            <fieldset className="game-fieldset" disabled={missingData}>
              <legend className="field-label">Source game</legend>
              <div className="game-controls grid grid-cols-2 gap-2">
                {gameIds.map((id) => <label className="game-choice relative" key={id}>
                  <input className="peer sr-only" type="radio" name="game" value={id} checked={game === id} onChange={() => changeGame(id)} />
                  <span className="game-button flex items-center justify-center gap-2 rounded-sm border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-lime"><Icon name={id} size={19}/>{datasets[id].name}</span>
                </label>)}
              </div>
            </fieldset>
            <label className="field-label block" htmlFor="rank">Rank division</label>
            <div className="rank-input relative">
              {sourceRank?.iconUrl && <span className="source-badge" aria-hidden="true"><RankBadge rank={rank} iconUrl={sourceRank.iconUrl}/></span>}
              <select id="rank" value={rank} onChange={(event) => setRank(event.target.value)} disabled={missingData}>
                <option value="">Choose a rank</option>
                {sourceGame.ranks.map((division) => <option key={division.name} value={division.name}>{division.name}</option>)}
              </select>
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"><Icon name="chevron"/></span>
            </div>
            {match && <p className="rank-explanation">{match.source.name} or higher is the top {percent(match.source.topEnd)}.</p>}
            {sourceRank?.explanation && <p className="rank-explanation">{sourceRank.explanation}</p>}
            <noscript><p className="mt-3 text-sm">Enable JavaScript to compare another rank.</p></noscript>
          </div>
          <div className="result-panel relative">
            <button
              type="button"
              className="join-mark"
              disabled={missingData}
              aria-label={`Swap games and use ${match?.target.name ?? startingRank(otherGame, targetGame.ranks)} in ${targetGame.name} as your rank`}
              title="Use the equivalent rank as your source"
              onClick={() => {
                setGame(otherGame);
                setRank(match?.target.name ?? startingRank(otherGame, targetGame.ranks));
              }}
            >
              <Icon name="compare" size={16}/>
            </button>
            <div className="result-grid" aria-hidden="true"/>
            <div className="relative" aria-live="polite" aria-atomic="true">
              <h3 className="panel-label result-label flex items-center gap-2.5"><Icon name="compass" size={17}/>Equivalent rank</h3>
              {match ? <>
                <div className="rank-result flex items-center">
                  <div className="crest-frame"><RankBadge rank={match.target.name} iconUrl={targetRank?.iconUrl}/></div>
                  <div>
                    <div className="result-game">{targetGame.name}</div>
                    <p className="result-name">{match.target.name}</p>
                  </div>
                </div>
                <div className="result-foot flex items-center gap-2.5">
                  <span className="top-chip">Top {percent(match.topPercent)}</span>
                  <span>Midpoint of {match.source.name}</span>
                </div>
                {targetRank?.explanation && <p className="rank-explanation">{targetRank.explanation}</p>}
              </> : <div className="empty-result">
                <p>{missingData ? "Rank data unavailable" : rank ? "No matching division" : "Choose a rank to compare"}</p>
                <span>{missingData ? "The comparison needs distributions for both games." : rank ? "Select another division to try again." : "Your equivalent rank will appear here."}</span>
              </div>}
            </div>
          </div>
        </div>
        {match && <PercentilePlot {...match} sourceGame={sourceGame} targetGame={targetGame}/>}
        <AboutData edition={edition} notes={content.notes}/>
      </div>
    </section>
  );
}
