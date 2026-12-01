import { useState } from "react";
import { datasets, type Dataset } from "../lib/datasets";
import { compareRank, type GameId, type RankBand } from "../lib/ranks";
import { Icon, RankCrest } from "./Marks";

export const gameIds: readonly GameId[] = ["league", "valorant"];

function percent(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: value > 0 && value < 0.1 ? 4 : 2 }) + "%";
}

function range(band: RankBand) {
  return `${percent(band.topStart)}–${percent(band.topEnd)}`;
}

function startingRank(game: GameId) {
  const ranks = datasets[game].ranks;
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

export default function RankComparison() {
  const [game, setGame] = useState<GameId>("league");
  const [rank, setRank] = useState(() => startingRank("league"));
  const otherGame = game === "league" ? "valorant" : "league";
  const sourceGame = datasets[game];
  const targetGame = datasets[otherGame];
  const match = compareRank(sourceGame.ranks, targetGame.ranks, rank);
  const missingData = !sourceGame.ranks.length || !targetGame.ranks.length;

  function changeGame(next: GameId) {
    setGame(next);
    setRank(startingRank(next));
  }

  return (
    <section id="converter" className="converter-section scroll-mt-4" aria-labelledby="comparison-title">
      <div className="section-heading flex flex-wrap items-center justify-between gap-3">
        <h2 id="comparison-title" className="heading-lg">Compare ranks</h2>
        <a href="#sources" className="snapshot-link inline-flex items-center gap-2"><Icon name="calendar" size={15}/>Historical snapshot · {sourceGame.period === targetGame.period ? sourceGame.period : `${sourceGame.period} / ${targetGame.period}`}</a>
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
              <select id="rank" value={rank} onChange={(event) => setRank(event.target.value)} disabled={missingData}>
                <option value="">Choose a rank</option>
                {sourceGame.ranks.map((division) => <option key={division.name} value={division.name}>{division.name}</option>)}
              </select>
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"><Icon name="chevron"/></span>
            </div>
            <noscript><p className="mt-3 text-sm">Enable JavaScript to compare another rank.</p></noscript>
          </div>
          <div className="result-panel relative">
            <button
              type="button"
              className="join-mark"
              disabled={missingData}
              aria-label={`Swap games and use ${match?.target.name ?? startingRank(otherGame)} in ${targetGame.name} as your rank`}
              title="Use the equivalent rank as your source"
              onClick={() => {
                setGame(otherGame);
                setRank(match?.target.name ?? startingRank(otherGame));
              }}
            >
              <Icon name="compare" size={16}/>
            </button>
            <div className="result-grid" aria-hidden="true"/>
            <div className="relative" aria-live="polite" aria-atomic="true">
              <h3 className="panel-label result-label flex items-center gap-2.5"><Icon name="compass" size={17}/>Equivalent rank</h3>
              {match ? <>
                <div className="rank-result flex items-center">
                  <div className="crest-frame"><RankCrest rank={match.target.name}/></div>
                  <div>
                    <div className="result-game">{targetGame.name}</div>
                    <p className="result-name">{match.target.name}</p>
                  </div>
                </div>
                <div className="result-foot flex items-center gap-2.5">
                  <span className="top-chip">Top {percent(match.topPercent)}</span>
                  <span>Midpoint of {match.source.name}</span>
                </div>
              </> : <div className="empty-result">
                <p>{missingData ? "Rank data unavailable" : rank ? "No matching division" : "Choose a rank to compare"}</p>
                <span>{missingData ? "The comparison needs distributions for both games." : rank ? "Select another division to try again." : "Your equivalent rank will appear here."}</span>
              </div>}
            </div>
          </div>
        </div>
        {match && <PercentilePlot {...match} sourceGame={sourceGame} targetGame={targetGame}/>}
      </div>
    </section>
  );
}
