import { useEffect, useRef, useState } from "react";
import type { Dataset } from "../lib/datasets";
import type { Edition, RankPageContent } from "../lib/rank-reader";
import { regionLabels, type RegionId } from "../lib/rank-content";
import { compareRank, type GameId, type RankBand } from "../lib/ranks";
import { Icon, RankBadge } from "./Marks";

export const gameIds: readonly GameId[] = ["league", "valorant"];

function percent(value: number, precision = 0) {
  const digits = Math.max(precision, value > 0 && value < 0.1 ? 4 : 2);
  return value.toLocaleString("en-US", { maximumFractionDigits: digits }) + "%";
}

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

type PercentileRange = Pick<RankBand, "topStart" | "topEnd">;

function range({ topStart, topEnd }: PercentileRange, fromTop = false) {
  // Keep narrow ranges distinguishable even when their endpoints round to the same hundredth.
  const digits = Math.min(20, Math.max(0, Math.ceil(-Math.log10(topEnd - topStart))));
  const end = percent(topEnd, digits);
  if (fromTop && topStart === 0) return `top ${end}`;
  return `${fromTop ? "top " : ""}${percent(topStart, digits)}–${end}`;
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

export function useRankSelection(content: RankPageContent, previewRank?: PreviewRank) {
  const [game, setGame] = useState<GameId>(previewRank?.game ?? "league");
  const [choice, setChoice] = useState({region: content.editions[0].region, period: content.editions[0].period});
  const edition = content.editions.find(item => item.region === choice.region && item.period === choice.period) ?? content.editions[0];
  const months = content.editions.filter(item => item.region === edition.region);
  const regions = new Set(content.editions.map(item => item.region));
  const { datasets } = edition;
  const [rank, setRank] = useState(() => previewRank && datasets[game].ranks.some(item => item.name === previewRank.name)
    ? previewRank.name : startingRank(game, datasets[game].ranks));
  const otherGame: GameId = game === "league" ? "valorant" : "league";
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

  return {
    game, otherGame, rank, edition, months, regions, datasets, match, missingData,
    sourceGame, targetGame, sourceRank, targetRank, setGame, setRank, changeGame, changeEdition,
  };
}

export default function RankComparison({ content, selection, methodology }: {
  content: RankPageContent;
  selection: ReturnType<typeof useRankSelection>;
  methodology: string;
}) {
  const {
    game, otherGame, rank, edition, months, regions, datasets, match, missingData,
    sourceGame, targetGame, sourceRank, targetRank, setGame, setRank, changeGame, changeEdition,
  } = selection;
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    // Keep saved links to the old sections useful after moving them into the disclosure.
    function openLinkedDetails() {
      if (details.current && ["#sources", "#methodology"].includes(window.location.hash)) {
        details.current.open = true;
      }
    }
    openLinkedDetails();
    window.addEventListener("hashchange", openLinkedDetails);
    return () => window.removeEventListener("hashchange", openLinkedDetails);
  }, []);
  return (
    <section id="converter" className="converter-section" aria-label="Rank comparison" tabIndex={-1}>
      <div className="comparison-box">
        <div className="comparison-panels">
          <div className="source-panel">
            <h2 className="panel-label">Your rank</h2>
            <fieldset className="game-fieldset" disabled={missingData}>
              <legend className="sr-only">Source game</legend>
              <div className="game-controls">
                {gameIds.map(id => <label className="game-choice" key={id}>
                  <input className="sr-only" type="radio" name="game" value={id} checked={game === id} onChange={() => changeGame(id)} />
                  <span className="game-button"><Icon name={id} size={17}/>{datasets[id].name}</span>
                </label>)}
              </div>
            </fieldset>
            <label className="field-label" htmlFor="rank">Rank division</label>
            <div className="rank-input">
              {sourceRank?.iconUrl && <span className="source-badge" aria-hidden="true"><RankBadge rank={rank} iconUrl={sourceRank.iconUrl}/></span>}
              <select id="rank" aria-describedby={match ? "source-range" : undefined} value={rank} onChange={event => setRank(event.target.value)} disabled={missingData}>
                <option value="">Choose a rank</option>
                {sourceGame.ranks.map(division => <option key={division.name} value={division.name}>{division.name}</option>)}
              </select>
              <span className="rank-chevron" aria-hidden="true"><Icon name="chevron" size={16}/></span>
            </div>
            {match && <p id="source-range" className="source-range">
              {match.source.name} covers the <strong>{range(match.source, true)}</strong> of ranked {sourceGame.name} players.
            </p>}
            <noscript><p>Enable JavaScript to compare another rank.</p></noscript>
          </div>
          <div className="result-panel">
            <button
              type="button" className="join-mark" disabled={missingData}
              aria-label={`Swap games and use ${match?.target.name ?? startingRank(otherGame, targetGame.ranks)} in ${targetGame.name} as your rank`}
              title="Use the equivalent rank as your source"
              onClick={() => {
                setGame(otherGame);
                setRank(match?.target.name ?? startingRank(otherGame, targetGame.ranks));
              }}
            >
              <Icon name="compare" size={18}/>
            </button>
            <div className="result-content" aria-live="polite" aria-atomic="true">
              <h2 className="panel-label result-label">Equivalent in {targetGame.name}</h2>
              {match ? <>
                <div className="rank-result" key={`${otherGame}-${match.target.name}`}>
                  <div className="crest-frame"><RankBadge rank={match.target.name} iconUrl={targetRank?.iconUrl}/></div>
                  <p className="result-name">{match.target.name}</p>
                </div>
                <p className="target-range">
                  {match.target.name} covers the <strong>{range(match.target, true)}</strong> of ranked {targetGame.name} players.
                </p>
              </> : <p className="empty-result">{missingData ? "Rank data unavailable for this comparison." : rank ? "No matching division. Try another rank." : "Choose a rank to see its equivalent."}</p>}
            </div>
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          {match && <p className="overlap-row">
            {match.source.name} and {match.target.name} overlap in the <strong>{range(match.overlap, true)}</strong> of each ladder.
          </p>}
        </div>
        <div className="edition-bar">
          <label className="edition-choice">Region
            <select value={edition.region} onChange={event => changeEdition(event.target.value, edition.period)}>
              {Object.entries(regionLabels).map(([id, label]) =>
                <option key={id} value={id} disabled={!regions.has(id as RegionId)}>
                  {label}{regions.has(id as RegionId) ? "" : " (awaiting data)"}
                </option>
              )}
            </select>
          </label>
          {months.length > 1 ? <label className="edition-choice">Data month
            <select value={edition.period} onChange={event => changeEdition(edition.region, event.target.value)}>
              {months.map(item => <option key={item.period} value={item.period}>{item.datasets.league.period}</option>)}
            </select>
          </label> : <span className="edition-date">Data month <time dateTime={edition.period}>{sourceGame.period}</time></span>}
        </div>
      </div>
      <details id="methodology" className="comparison-details" ref={details}>
        <summary>How this comparison works<span className="details-toggle" aria-hidden="true">+</span></summary>
        <div className="details-content">
          <div className="method-copy">
            <p>We take the midpoint of your division’s percentile range and find the division at that same point on the other ladder.</p>
            {methodology && <p>{methodology}</p>}
            {match && <p>{match.source.name} or higher accounts for the top {percent(match.source.topEnd)} of {sourceGame.name} players.</p>}
            {sourceRank?.explanation && <p>{sourceRank.explanation}</p>}
            {match && targetRank?.explanation && <p>{targetRank.explanation}</p>}
          </div>
          {match && <PercentilePlot {...match} sourceGame={sourceGame} targetGame={targetGame}/>}
          <AboutData edition={edition} notes={content.notes}/>
          {content.faqs.length > 0 && <section className="faq-section" aria-labelledby="faq-title">
            <h3 id="faq-title" className="scale-title">Frequently asked questions</h3>
            {content.faqs.map(({question, answer}, index) => <details className="faq-item" key={index}>
              <summary>{question}</summary><p>{answer}</p>
            </details>)}
          </section>}
        </div>
      </details>
    </section>
  );
}
