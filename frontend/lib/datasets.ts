import { buildRankBands, type GameId, type RankBand, type RankShare } from "./ranks.ts";

export interface Dataset {
  name: string;
  period: string;
  scope: string;
  sourceName: string;
  sourceUrl: string;
  ranks: RankBand[];
}

// Percent of ranked players in each division, transcribed from each linked
// June 2026 "Percentage" table. The publisher gives month-level resolution
// and does not list sample counts. Keep the source precision and ladder order.
const league: RankShare[] = [
  ["Challenger", 0.025],
  ["Grandmaster", 0.062],
  ["Master", 0.84],
  ["Diamond I", 0.7],
  ["Diamond II", 0.98],
  ["Diamond III", 0.67],
  ["Diamond IV", 1.6],
  ["Emerald I", 2.6],
  ["Emerald II", 2.0],
  ["Emerald III", 2.7],
  ["Emerald IV", 5.0],
  ["Platinum I", 2.6],
  ["Platinum II", 3.8],
  ["Platinum III", 4.6],
  ["Platinum IV", 7.4],
  ["Gold I", 3.9],
  ["Gold II", 5.5],
  ["Gold III", 6.1],
  ["Gold IV", 8.4],
  ["Silver I", 4.5],
  ["Silver II", 5.5],
  ["Silver III", 5.5],
  ["Silver IV", 6.2],
  ["Bronze I", 3.7],
  ["Bronze II", 4.0],
  ["Bronze III", 3.7],
  ["Bronze IV", 4.4],
  ["Iron I", 1.6],
  ["Iron II", 0.81],
  ["Iron III", 0.36],
  ["Iron IV", 0.31],
];

const valorant: RankShare[] = [
  ["Radiant", 0.03],
  ["Immortal 3", 0.11],
  ["Immortal 2", 0.24],
  ["Immortal 1", 1.12],
  ["Ascendant 3", 1.15],
  ["Ascendant 2", 2.18],
  ["Ascendant 1", 3.63],
  ["Diamond 3", 2.85],
  ["Diamond 2", 4.28],
  ["Diamond 1", 6.03],
  ["Platinum 3", 4.61],
  ["Platinum 2", 6.56],
  ["Platinum 1", 8.49],
  ["Gold 3", 6.02],
  ["Gold 2", 7.67],
  ["Gold 1", 8.72],
  ["Silver 3", 5.44],
  ["Silver 2", 6.35],
  ["Silver 1", 6.81],
  ["Bronze 3", 3.93],
  ["Bronze 2", 4.81],
  ["Bronze 1", 4.54],
  ["Iron 3", 2.31],
  ["Iron 2", 1.51],
  ["Iron 1", 0.61],
];

export const baselineShares: Record<GameId, readonly RankShare[]> = { league, valorant };

export const datasets: Record<GameId, Dataset> = {
  league: {
    name: "League of Legends",
    period: "June 2026",
    scope: "Solo queue · All regions",
    sourceName: "Esports Tales",
    sourceUrl: "https://www.esportstales.com/league-of-legends/rank-distribution-percentage-of-players-by-tier#:~:text=June%202026",
    ranks: buildRankBands(league),
  },
  valorant: {
    name: "Valorant",
    period: "June 2026",
    scope: "Competitive · All regions",
    sourceName: "Esports Tales",
    sourceUrl: "https://www.esportstales.com/valorant/rank-distribution-and-percentage-of-players-by-tier#:~:text=June%202026",
    ranks: buildRankBands(valorant),
  },
};
