export type GameId = "league" | "valorant";

export type RankShare = readonly [name: string, percent: number];

export interface RankBand {
  name: string;
  share: number;
  topStart: number;
  topEnd: number;
}

/** Input order is strongest to weakest. All percentages are on a 0–100 scale. */
export function buildRankBands(rows: readonly RankShare[]): RankBand[] {
  const names = new Set<string>();
  let total = 0;
  for (const [name, percent] of rows) {
    if (!name.trim() || names.has(name) || !Number.isFinite(percent) || percent <= 0) {
      throw new Error("Expected a unique rank name and positive, finite share for every division.");
    }
    names.add(name);
    total += percent;
  }

  // Source percentages are rounded. Larger gaps suggest a missing or duplicated division.
  if (Math.abs(total - 100) > 0.5) {
    throw new Error("Rank shares must total 100% within half a percentage point.");
  }

  let cumulative = 0;
  return rows.map(([name, percent], index) => {
    const topStart = (cumulative / total) * 100;
    cumulative += percent;
    const topEnd = index === rows.length - 1 ? 100 : (cumulative / total) * 100;
    return { name, topStart, topEnd, share: topEnd - topStart };
  });
}

export function compareRank(
  sourceRanks: readonly RankBand[],
  targetRanks: readonly RankBand[],
  rankName: string,
) {
  const source = sourceRanks.find((rank) => rank.name === rankName);
  if (!source) return null;

  // An aggregate rank supplies an interval; its midpoint is a representative position.
  const topPercent = (source.topStart + source.topEnd) / 2;
  // Shared cutoffs belong to the stronger rank. Allow only floating-point arithmetic noise.
  const tolerance = 8 * Number.EPSILON * Math.max(1, topPercent);
  const target = targetRanks.find((band) =>
    topPercent <= band.topEnd + tolerance && band.topEnd > source.topStart && band.topStart < source.topEnd
  );
  if (!target) return null;
  const overlap = {
    topStart: Math.max(source.topStart, target.topStart),
    topEnd: Math.min(source.topEnd, target.topEnd),
  };
  return { source, target, topPercent, overlap };
}
