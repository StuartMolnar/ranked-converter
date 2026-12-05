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

function PercentilePlot({ source, target, overlap, sourceGame, targetGame, sourceIconUrl, targetIconUrl }: {
  source: RankBand; target: RankBand; overlap: PercentileRange; sourceGame: Dataset; targetGame: Dataset;
  sourceIconUrl?: string | null; targetIconUrl?: string | null;
}) {
  // Draw both intervals on one local, linear scale so even the topmost divisions remain legible.
  const first = Math.min(source.topStart, target.topStart);
  const last = Math.max(source.topEnd, target.topEnd);
  const pad = (last - first) / 8;
  const min = Math.max(0, first - pad);
  const max = Math.min(100, last + pad);
  const span = max - min;
  const digits = Math.min(20, Math.max(0, Math.ceil(-Math.log10(span))));
  const intervalStyle = ({topStart, topEnd}: PercentileRange) => ({
    left: `${(topStart - min) / span * 100}%`,
    width: `${(topEnd - topStart) / span * 100}%`,
  });
  const rows = [
    { label: sourceGame.name, band: source, iconUrl: sourceIconUrl, style: "source" },
    { label: targetGame.name, band: target, iconUrl: targetIconUrl, style: "target" },
  ];
  return <div className="interval-plot" aria-hidden="true">
    <div className="plot-labels">
      {rows.map(row => <span key={row.style} className={`plot-label plot-${row.style}`}>
        {row.label}
        <span className="plot-badge" title={row.band.name}>
          <RankBadge rank={row.band.name} iconUrl={row.iconUrl}/>
        </span>
      </span>)}
    </div>
    <div className="plot-tracks">
      <i className="plot-intersection" style={intervalStyle(overlap)} />
      {rows.map(row => <div className="plot-lane" key={row.style}>
        <i className={`plot-band plot-${row.style}`} style={intervalStyle(row.band)} />
      </div>)}
    </div>
    <div className="plot-axis"><span>Top {percent(min, digits)}</span><span>Top {percent(max, digits)}</span></div>
  </div>;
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

export default function RankComparison({ content, previewRank, methodology }: {
  content: RankPageContent;
  previewRank?: PreviewRank;
  methodology: string;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function openNotes(hash: string) {
      if (details.current && (hash === "#methodology" || hash === "#sources")) details.current.open = true;
    }
    const onHash = () => openNotes(window.location.hash);
    // Reopen notes when their hash is already current and the reader has since collapsed them.
    function onAnchor(event: MouseEvent) {
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (anchor) openNotes(anchor.hash);
    }
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onAnchor);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onAnchor);
    };
  }, []);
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
    <section id="converter" className="resonance-comparison" aria-labelledby="converter-title" tabIndex={-1}>
      <h2 id="converter-title" className="sr-only">Rank comparison</h2>
      <div className="comparison-box comparison-instrument">
        <div className="comparison-panels">
          <div className="source-panel">
            <h3 className="panel-label"><span className="panel-node" aria-hidden="true" />Your rank</h3>
            <fieldset className="game-fieldset" disabled={missingData}>
              <legend className="sr-only">Source game</legend>
              <div className="game-controls">
                {gameIds.map(id => <label className="game-choice" key={id}>
                  <input className="sr-only" type="radio" name="game" value={id} checked={game === id} onChange={() => changeGame(id)} />
                  <span className="game-button"><Icon name={id} size={16}/>{datasets[id].name}</span>
                </label>)}
              </div>
            </fieldset>
            <label className="division-label" htmlFor="rank">Rank division</label>
            <div className="rank-input">
              {rank && <span className="source-badge" aria-hidden="true"><RankBadge rank={rank} iconUrl={sourceRank?.iconUrl}/></span>}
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
            <button type="button" className="join-mark" disabled={missingData}
              aria-label={`Swap games and use ${match?.target.name ?? startingRank(otherGame, targetGame.ranks)} in ${targetGame.name} as your rank`}
              title="Use the equivalent rank as your source"
              onClick={() => {
                setGame(otherGame);
                setRank(match?.target.name ?? startingRank(otherGame, targetGame.ranks));
              }}>
              <Icon name="compare" size={19}/>
            </button>
            <div className="result-content" aria-live="polite" aria-atomic="true">
              <h3 className="panel-label"><span className="panel-node" aria-hidden="true" />Equivalent in {targetGame.name}</h3>
              {match ? <>
                <div className="rank-result" key={`${otherGame}-${match.target.name}`}>
                  <span className="crest-frame"><RankBadge rank={match.target.name} iconUrl={targetRank?.iconUrl}/></span>
                  <p className="result-name">{match.target.name}</p>
                </div>
                <p className="target-range">
                  {match.target.name} covers the <strong>{range(match.target, true)}</strong> of ranked {targetGame.name} players.
                </p>
              </> : <p className="empty-result">{missingData ? "Rank data unavailable for this comparison." : rank ? "No matching division. Try another rank." : "Choose a rank to see its equivalent."}</p>}
            </div>
          </div>
        </div>
        {match && <section className="overlap-row" aria-labelledby="overlap-title">
          <div className="plot-heading">
            <h3 id="overlap-title" className="scale-title flex items-center gap-2"><Icon name="chart" size={17}/>Percentile overlap</h3>
            <span className="plot-legend" aria-hidden="true"><i />Shared range</span>
          </div>
          <p className="overlap-summary" aria-live="polite" aria-atomic="true">
            {match.source.name} and {match.target.name} overlap in the <strong>{range(match.overlap, true)}</strong> of each ladder.
          </p>
          <PercentilePlot {...match} sourceGame={sourceGame} targetGame={targetGame}
            sourceIconUrl={sourceRank?.iconUrl} targetIconUrl={targetRank?.iconUrl}/>
        </section>}
        <div className="edition-bar" role="group" aria-label="Dataset filters">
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
