import { useId, useState } from "react";

export function AtlasMark({ size = 32 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 36 36" fill="none">
      <path d="M2 27 15 4h8L10 27H2Zm13 0 9-16 10 16h-8l-2.3-4.2-2.4 4.2H15Z" fill="currentColor" />
      <path d="m4 31 29-.1-2 3H2l2-3Z" fill="currentColor" opacity=".65" />
    </svg>
  );
}

type IconName = "league" | "valorant" | "calendar" | "tune" | "compare" | "chevron" | "chart" | "source" | "external" | "compass";

const icons: Record<IconName, React.ReactNode> = {
  league: <><path d="m5 19 9-9m-6 7-2-2m5-3 4 4m-2-6 4-6 3-1-1 4-5 5"/><path d="m4 4 5 2m9 13 2 1"/></>,
  valorant: <><path d="m4 5 7 7v6l-7-7V5Zm16 0-6 6v4l6-5V5Z" fill="currentColor" stroke="none"/></>,
  calendar: <><rect x="3.5" y="5.5" width="17" height="15" rx="2"/><path d="M7.5 3v5m9-5v5M4 10.5h16"/></>,
  tune: <><path d="M3 7h5m5 0h8M3 17h9m5 0h4"/><circle cx="10" cy="7" r="2.5"/><circle cx="14" cy="17" r="2.5"/></>,
  compare: <><path d="M3 8h16m-4-4 4 4-4 4M21 16H5m4-4-4 4 4 4"/></>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  chart: <><path d="M4 19V9m5 10V5m5 14v-7m5 7V3"/></>,
  source: <><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 4 16 4 16 0V6M4 12v6c0 4 16 4 16 0v-6"/></>,
  external: <><path d="M14 4h6v6m0-6-9 9"/><path d="M10 6H5v13h13v-5"/></>,
  compass: <><circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z"/></>,
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

const colors: Record<string, [string, string, string]> = {
  Iron: ["#d3ccc2", "#958d83", "#423c45"],
  Bronze: ["#ffd8ad", "#cf905e", "#74432c"],
  Silver: ["#f0fbff", "#a4c3dc", "#556879"],
  Gold: ["#fff1b3", "#e6bd56", "#9c6729"],
  Platinum: ["#ccfff0", "#6edcc7", "#26828a"],
  Emerald: ["#bcffd5", "#51cd91", "#1e7759"],
  Diamond: ["#e7ddff", "#a99bf3", "#695c9e"],
  Ascendant: ["#e4ffbd", "#96de72", "#4e7d44"],
  Master: ["#e8d6ff", "#bb8be2", "#8051a5"],
  Grandmaster: ["#ffd7ce", "#f69b88", "#ad594f"],
  Challenger: ["#fff0ba", "#acd9ec", "#538caa"],
  Immortal: ["#ffd0de", "#ee87a2", "#a44668"],
  Radiant: ["#fff5c9", "#f2cb7c", "#ba8d53"],
};

/** Original faceted insignia. Colours indicate tier family across either game. */
export function RankCrest({ rank }: { rank: string }) {
  const gradient = useId();
  const [highlight, middle, shadow] = colors[rank.split(" ")[0]] ?? colors.Silver;
  return (
    <svg aria-hidden="true" className="rank-crest" viewBox="0 0 120 106" fill="none">
      <defs><linearGradient id={gradient} x1="26" y1="18" x2="96" y2="94" gradientUnits="userSpaceOnUse"><stop stopColor={highlight}/><stop offset=".47" stopColor={middle}/><stop offset="1" stopColor={shadow}/></linearGradient></defs>
      <path d="m3 25 31 14 7 18-26-15L3 25Zm114 0L86 39l-7 18 26-15 12-17Z" fill={middle}/>
      <path d="m11 45 29 16 7 14-23-12-13-18Zm98 0L80 61l-7 14 23-12 13-18Z" fill={shadow}/>
      <path d="m19 64 24 13 7 12-19-10-12-15Zm82 0L77 77l-7 12 19-10 12-15Z" fill={middle}/>
      <path d="m60 4 30 33-9 32-21 29-21-29-9-32L60 4Z" fill={shadow} stroke={highlight} strokeWidth="1.4"/>
      <path d="m60 4 2 14-22 22-10-3L60 4Z" fill={highlight}/>
      <path d="m60 4 30 33-11 4-17-23L60 4Z" fill={middle}/>
      <path d="m60 23 19 20-8 23-11 14-12-15-6-22 18-20Z" fill={`url(#${gradient})`}/>
      <path d="m60 23 1 25-19-5 18-20Z" fill={highlight}/>
      <path d="m61 48 18-5-8 23-11 14 1-32Z" fill={shadow}/>
      <path d="m30 37 10 3 8 26 12 24v8L39 69l-9-32Z" fill={middle}/>
      <path d="m79 41 11-4-9 32-21 29v-8l14-25 5-24Z" fill={`url(#${gradient})`}/>
    </svg>
  );
}

/** The rank name is already announced by the adjacent result or dropdown. */
export function RankBadge({ rank, iconUrl }: { rank: string; iconUrl?: string | null }) {
  const [failedUrl, setFailedUrl] = useState("");
  if (!iconUrl || failedUrl === iconUrl) return <RankCrest rank={rank}/>;
  return <img className="rank-badge" width={96} height={96} alt="" src={iconUrl}
    onError={() => setFailedUrl(iconUrl)} />;
}
