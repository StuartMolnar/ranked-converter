import type { compareRank } from "../lib/ranks";

type Match = ReturnType<typeof compareRank>;
const divisions = Array.from({length: 41}, (_, index) => index);
const scaleMarks = [0, 1, 2, 3, 4];

// Four evenly spaced major divisions leave a little room around both bands.
// Zooming the common linear scale also keeps thin upper-ladder ranks legible.
function getScale(match: Match) {
  if (!match) return { start: 0, step: 25 };
  const low = Math.min(match.source.topStart, match.target.topStart);
  const high = Math.max(match.source.topEnd, match.target.topEnd);
  const estimate = (high - low) / 2.7;
  const magnitude = 10 ** Math.floor(Math.log10(estimate));
  const step = Math.min(25, ([1, 2, 5, 10].find(n => n * magnitude >= estimate) ?? 10) * magnitude);
  const start = Math.max(0, Math.min(100 - 4 * step, Math.round((low + high) / (2 * step) - 2) * step));
  return { start, step };
}

function ThumbScrew({x, y}: {x: number; y: number}) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r="4.2" fill="#483b2b"/>
    <circle cy="-.6" r="3.4" fill="url(#slide-steel)"/>
    <path d="m-1.9 1.4 3.7-2.8" stroke="#473e33" strokeWidth="1.15"/>
  </g>;
}

export default function PercentileSlideRule({match}: {match: Match}) {
  const {start, step} = getScale(match);
  const xAt = (percent: number) => 42 + (percent - start) / (4 * step) * 312;
  const cursorX = match ? xAt((match.overlap.topStart + match.overlap.topEnd) / 2) : 332;
  const digits = Math.max(0, Math.min(15, -Math.floor(Math.log10(step))));

  return <svg className="percentile-slide-rule" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="slide-steel" x2=".16" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#fff1d6"/><stop offset=".16" stopColor="#b9aa91"/>
        <stop offset=".34" stopColor="#f7edda"/><stop offset=".47" stopColor="#887e6c"/>
        <stop offset=".65" stopColor="#b6ac98"/><stop offset="1" stopColor="#675e50"/>
      </linearGradient>
      <linearGradient id="slide-bronze" x2=".1" y2="1">
        <stop stopColor="#ffdaad"/><stop offset=".1" stopColor="#c48859"/><stop offset=".25" stopColor="#8b5739"/>
        <stop offset=".52" stopColor="#dbad7e"/><stop offset=".72" stopColor="#a17050"/><stop offset="1" stopColor="#543c2c"/>
      </linearGradient>
      <linearGradient id="slide-bone" x1="0" y1=".05" x2=".45" y2="1">
        <stop stopColor="#fff4d9"/><stop offset=".5" stopColor="#ebd9b7"/><stop offset="1" stopColor="#bfab87"/>
      </linearGradient>
      <linearGradient id="slide-track" x2="0" y2="1">
        <stop stopColor="#171815"/><stop offset=".18" stopColor="#383731"/><stop offset=".85" stopColor="#282a27"/><stop offset="1" stopColor="#131513"/>
      </linearGradient>
      <linearGradient id="slide-glass" x2="1" y2=".6">
        <stop stopColor="#f5f8df" stopOpacity=".29"/><stop offset=".19" stopColor="#dce9dd" stopOpacity=".08"/>
        <stop offset=".57" stopColor="#9fc2bc" stopOpacity=".16"/><stop offset=".59" stopColor="#f8f3d7" stopOpacity=".28"/>
        <stop offset=".73" stopColor="#eee8d2" stopOpacity=".10"/><stop offset="1" stopColor="#798d86" stopOpacity=".21"/>
      </linearGradient>
      <pattern id="slide-fluting" width="3" height="3" patternUnits="userSpaceOnUse">
        <path d="M0 0v3" stroke="#332e26" strokeOpacity=".64"/><path d="M1.1 0v3" stroke="#fff1d4" strokeOpacity=".35" strokeWidth=".65"/>
      </pattern>
    </defs>

    <g transform="rotate(-28 200 176)">
      {/* A thick, machined edge is visible below the lighter front faces. */}
      <path d="M15 135 24 128h343l14 11v85l-9 10H27l-12-9z" fill="#332d26" stroke="#231f1a" strokeWidth="1.6"/>
      <path d="m18 221 7 5h343l13-8v7l-9 9H27l-12-9v-6z" fill="url(#slide-bronze)"/>
      <path d="M16 134 23 127h344l12 8v80l-10 9H23l-8-8z" fill="url(#slide-steel)" stroke="#c3ac88" strokeWidth="1.2"/>
      <path d="M25 132h335v85H25z" fill="#302d25"/>
      <path d="M28 134h329v42H28z" fill="url(#slide-bone)"/>
      <path d="M28 134h329" stroke="#fff7e4" strokeWidth="1.7"/>
      <g fill="#514734" fontFamily="ui-monospace,monospace" fontSize="9" fontWeight="600">
        {scaleMarks.map(i => <text key={i} x={42 + i * 78} y="148"
          textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"}>
          {Number((start + i * step).toFixed(digits))}%
        </text>)}
      </g>
      <g stroke="#423d31">
        {divisions.map(i => <path key={i} d={`M${42 + i * 7.8} 174v-${i % 5 === 0 ? 15 : 6}`} strokeWidth={i % 5 === 0 ? 1.3 : .9}/>)}
      </g>
      <path d="M28 177h329v19H28z" fill="url(#slide-track)"/>
      <path d="M28 196h329v19H28z" fill="#d4c6a9"/>
      <path d="M28 197h329" stroke="#fff2d3" strokeWidth="1.4"/>
      <g stroke="#645948">
        {divisions.map(i => <path key={i} d={`M${42 + i * 7.8} 198v${i % 5 === 0 ? 10 : 3.8}`} strokeWidth={i % 5 === 0 ? 1.15 : .7}/>)}
      </g>

      {/* Two inlaid strips share a scale; the hairline indexes their common section. */}
      {match && <>
        <rect x={xAt(match.source.topStart)} y="178.7" width={xAt(match.source.topEnd) - xAt(match.source.topStart)}
          height="6.7" rx="1" fill="url(#slide-bronze)" stroke="#e2ad7d" strokeWidth=".75"/>
        <rect x={xAt(match.target.topStart)} y="187" width={xAt(match.target.topEnd) - xAt(match.target.topStart)}
          height="6.7" rx="1" fill="url(#slide-steel)" stroke="#d6d8c7" strokeWidth=".75"/>
      </>}

      {/* The end cap and projecting slide grip are knurled in opposite materials. */}
      <path d="m15 135 8-8 7 4v86l-7 7-8-8z" fill="url(#slide-bronze)"/>
      <path d="M17 141h8v69h-8z" fill="url(#slide-fluting)"/>
      <path d="m355 132 11-5 12 9v79l-11 9-12-7z" fill="url(#slide-steel)"/>
      <path d="M362 138h11v71h-11z" fill="url(#slide-fluting)"/>
      <path d="m366 181 14-2 7 4v11l-7 5-14-2z" fill="url(#slide-bronze)" stroke="#5d4936"/>
      <path d="M370 183h13v11h-13z" fill="url(#slide-fluting)"/>

      <g transform={`translate(${cursorX - 239} 0)`}>
      <g className="percentile-rule-cursor">
        <path d="M212 121h56l9 8v92l-8 11h-58l-8-9v-93z" fill="#29271f" opacity=".6" transform="translate(2 3)"/>
        <path d="M210 118h58l8 7v99l-8 7h-58l-8-7v-99z M208 134v80h62v-80z" fillRule="evenodd" fill="url(#slide-steel)" stroke="#514a3a" strokeWidth="1.3"/>
        <path d="M209 133h60v82h-60z" fill="url(#slide-glass)" stroke="#e6dfc4" strokeOpacity=".66"/>
        {match && <g>
          <path d="M239.5 132v82" stroke="#46372a" strokeOpacity=".66" strokeWidth="2"/>
          <path d="M239 132v82" stroke="#fed9a2" strokeWidth="1.1"/>
          <path d="m234 134 5 5 5-5z M234 214l5-5 5 5z" fill="#9d583d"/>
        </g>}
        <path d="M210 119h58l6 6h-70z" fill="url(#slide-bronze)"/>
        <path d="M209 119h58" stroke="#ffe4b6"/>
        <ThumbScrew x={214} y={125}/><ThumbScrew x={263} y={125}/>
        <path d="M208 218h63l-4 10h-56z" fill="url(#slide-bronze)"/>
        <path d="M222 221h33" stroke="#674d36" strokeWidth="1.3"/><path d="M222 223h33" stroke="#e3bd8a"/>
      </g>
      </g>
    </g>
  </svg>;
}
