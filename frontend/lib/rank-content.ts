import { baselineShares, datasets, type Dataset } from "./datasets.ts";
import { buildRankBands, type GameId, type RankShare } from "./ranks.ts";

export type { GameId } from "./ranks.ts";

export interface Rank {
  _id: string;
  _type: "rankDefinition";
  game: GameId;
  name: string;
  order: number;
  aliases?: string[];
  icon?: { asset?: { _ref?: string } };
  iconUrl?: string;
  explanation?: string;
  /** Inclusive measurement months for the importer. Published snapshots retain their stored roster. */
  fromPeriod?: string;
  toPeriod?: string;
}

export interface SnapshotRow {
  _key: string;
  label: string;
  share: number;
  rankId?: string;
  correctedShare?: number;
  reason?: string;
  dismissed?: boolean;
}

export interface RankSnapshot {
  _id: string;
  _type: "rankSnapshot";
  game: GameId;
  period: string;
  region: string;
  queue: string;
  collectedAt?: string;
  sourceUrl: string;
  sourceName: string;
  caveat?: string;
  expectedRankIds: string[];
  rows: SnapshotRow[];
}

export interface ComparisonPeriod {
  /** YYYY-MM, the source's measurement month. */
  period: string;
  snapshots: Record<GameId, RankSnapshot>;
  datasets: Record<GameId, Dataset>;
}

const games = ["league", "valorant"] as const;
export const gameQueues: Record<GameId, string> = { league: "solo", valorant: "competitive" };

export function normalizeRankLabel(label: string): string {
  return label.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

export function rankId(game: GameId, name: string): string {
  const slug = normalizeRankLabel(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) throw new Error("A rank needs a name that can be used in its ID.");
  return `rank-${game}-${slug}`;
}

export function snapshotId(game: GameId, region: string, queue: string, period: string): string {
  return `snapshot-${game}-${region}-${queue}-${period}`;
}

export const baselineCatalog: Rank[] = games.flatMap(game => baselineShares[game].map(([name], i) => ({
  _id: rankId(game, name), _type: "rankDefinition", game, name, order: (i + 1) * 100,
})));

export const baselineSnapshots: RankSnapshot[] = games.map(game => {
  const { sourceUrl, sourceName } = datasets[game];
  const queue = gameQueues[game];
  const rows = baselineShares[game].map(([label, share], index) => ({
    _key: `row-${index}`, label, share, rankId: rankId(game, label),
  }));
  return {
    _id: snapshotId(game, "all", queue, "2026-06"), _type: "rankSnapshot", game, region: "all",
    queue, period: "2026-06", rows, expectedRankIds: rows.map(row => row.rankId), sourceName, sourceUrl,
  };
});

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isGame(value: unknown): value is GameId {
  return value === "league" || value === "valorant";
}

function isSourceUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Preserve all bundled ranks even before the first Studio edit is published. */
export function mergeCatalog(published: readonly Rank[]): Rank[] {
  const byId = new Map(baselineCatalog.map(rank => [rank._id, rank]));
  // The built-in label remains a recognizable source identity after a display-name edit.
  const baselineNames = new Map(baselineCatalog.map(rank => [rank.game + ":" + normalizeRankLabel(rank.name), rank._id]));
  const edits = published.filter(rank => rank && nonempty(rank._id)).slice().sort((a, b) => a._id.localeCompare(b._id));
  for (const rank of edits) {
    if (!rank || rank._type !== "rankDefinition" || !nonempty(rank._id) || rank._id.startsWith("drafts.") ||
        rank._id.startsWith("versions.") || !isGame(rank.game) || !nonempty(rank.name) || !Number.isFinite(rank.order)) continue;
    if (rank.aliases != null && (!Array.isArray(rank.aliases) || !rank.aliases.every(nonempty))) continue;
    const existing = byId.get(rank._id);
    if (existing && existing.game !== rank.game) continue;
    const label = normalizeRankLabel(rank.name);
    const reserved = baselineNames.get(rank.game + ":" + label);
    if (reserved && reserved !== rank._id) continue;
    // Invalid external writes must not break selection by display name or silently reorder a tied position.
    const collides = [...byId.values()].some(other => other.game === rank.game && other._id !== rank._id &&
      (normalizeRankLabel(other.name) === label || other.order === rank.order));
    if (collides) continue;
    const aliases = new Set(rank.aliases ?? []);
    if (existing && normalizeRankLabel(existing.name) !== label) aliases.add(existing.name);
    byId.set(rank._id, { ...rank, name: rank.name.trim(), aliases: [...aliases] });
  }
  return [...byId.values()].sort((a, b) => a.game.localeCompare(b.game) || a.order - b.order || a._id.localeCompare(b._id));
}

export function ranksForGame(catalog: readonly Rank[], game: GameId): Rank[] {
  return catalog.filter(rank => rank.game === game).sort((a, b) => a.order - b.order || a._id.localeCompare(b._id));
}

export function rosterForPeriod(catalog: readonly Rank[], game: GameId, period: string): Rank[] {
  return ranksForGame(catalog, game).filter(rank =>
    (!rank.fromPeriod || rank.fromPeriod <= period) && (!rank.toPeriod || period <= rank.toPeriod)
  );
}

/** Ambiguous aliases are left unresolved and surface in the review queue. */
export function resolveRankLabel(catalog: readonly Rank[], game: GameId, label: string): Rank | undefined {
  const key = normalizeRankLabel(label);
  const matches = catalog.filter(rank => rank.game === game &&
    [rank.name, ...(rank.aliases ?? [])].some(candidate => normalizeRankLabel(candidate) === key));
  return matches.length === 1 ? matches[0] : undefined;
}

function validShare(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 100;
}

/** Validate against the roster captured at import. Later additions to the catalog do not invalidate history. */
export function snapshotErrors(snapshot: RankSnapshot, catalog: readonly Rank[]): string[] {
  if (!snapshot || !isGame(snapshot.game)) return ["Select a supported game."];
  const errors: string[] = [];
  if (snapshot._type !== "rankSnapshot") errors.push("Expected a rank snapshot document.");
  if (typeof snapshot.period !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(snapshot.period)) errors.push("Use a measurement month in YYYY-MM format.");
  if (snapshot.region !== "all" && snapshot.region !== "na") errors.push("Choose a supported region.");
  if (snapshot.queue !== gameQueues[snapshot.game]) errors.push("The queue does not match the selected game.");
  const id = snapshotId(snapshot.game, snapshot.region, snapshot.queue, snapshot.period);
  if (snapshot._id !== id && snapshot._id !== `drafts.${id}`) errors.push("The document ID must match its game, region, queue and month.");
  if (!nonempty(snapshot.sourceName) || !isSourceUrl(snapshot.sourceUrl)) errors.push("A source name and a valid source URL are required.");
  if (snapshot.collectedAt != null && (typeof snapshot.collectedAt !== "string" || !Number.isFinite(Date.parse(snapshot.collectedAt)))) {
    errors.push("The collection timestamp is invalid.");
  }
  if (!Array.isArray(snapshot.rows) || !snapshot.rows.length) return [...errors, "The scrape returned no rows."];
  const expected = snapshot.expectedRankIds;
  if (!Array.isArray(expected) || !expected.length || !expected.every(nonempty)) return [...errors, "The snapshot needs an ordered roster."];
  if (new Set(expected).size !== expected.length) errors.push("The expected roster contains duplicate ranks.");
  const names = new Map(catalog.filter(rank => rank.game === snapshot.game).map(rank => [rank._id, rank.name]));
  const shares: RankShare[] = [];
  const ids: string[] = [];
  for (const row of snapshot.rows) {
    if (!row || !nonempty(row.label)) {
      errors.push("Each source row needs its original label.");
      continue;
    }
    if (row.dismissed === true) continue;
    if (row.dismissed != null && typeof row.dismissed !== "boolean") errors.push(`Invalid dismissal for "${row.label}".`);
    if (!validShare(row.share)) errors.push(`Invalid scraped percentage for "${row.label}".`);
    const corrected = row.correctedShare != null;
    if (corrected && (!validShare(row.correctedShare) || !nonempty(row.reason))) {
      errors.push(`A correction for "${row.label}" needs a valid percentage and a reason.`);
    }
    const name = row.rankId ? names.get(row.rankId) : undefined;
    if (!row.rankId || !name) {
      errors.push(`Resolve the source label "${row.label}" before publishing.`);
      continue;
    }
    ids.push(row.rankId);
    shares.push([name, row.correctedShare ?? row.share]);
  }
  if (ids.length !== expected.length || expected.some((id, i) => ids[i] !== id)) {
    errors.push("The mapped rows must cover the full expected roster exactly once in strongest-to-weakest order.");
  }
  try {
    buildRankBands(shares);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : "Invalid distribution.");
  }
  return errors;
}

export function formatPeriod(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, 1));
}

export function snapshotDataset(snapshot: RankSnapshot, catalog: readonly Rank[]): Dataset {
  const errors = snapshotErrors(snapshot, catalog);
  if (errors.length) throw new Error(errors.join(" "));
  const names = new Map(catalog.map(rank => [rank._id, rank.name]));
  const rows = snapshot.rows.filter(row => !row.dismissed).map((row): RankShare => [
    names.get(row.rankId!)!, row.correctedShare ?? row.share,
  ]);
  const region = snapshot.region === "all" ? "All regions" : "North America";
  const queue = snapshot.game === "league" ? "Solo queue" : "Competitive";
  return {
    name: datasets[snapshot.game].name, period: formatPeriod(snapshot.period), scope: `${queue} · ${region}`,
    sourceName: snapshot.sourceName, sourceUrl: snapshot.sourceUrl, ranks: buildRankBands(rows),
  };
}

/** Public comparisons pair two complete all-region distributions from the same month. */
export function approvedPeriods(published: readonly RankSnapshot[], catalog: readonly Rank[]): ComparisonPeriod[] {
  const months = new Map<string, Partial<Record<GameId, RankSnapshot>>>();
  for (const snapshot of [...baselineSnapshots, ...published]) {
    if (!snapshot || typeof snapshot._id !== "string" || snapshot._id.startsWith("drafts.") ||
        snapshot.region !== "all" || snapshotErrors(snapshot, catalog).length) continue;
    const pair = months.get(snapshot.period) ?? {};
    pair[snapshot.game] = snapshot;
    months.set(snapshot.period, pair);
  }
  const periods: ComparisonPeriod[] = [];
  for (const [period, { league, valorant }] of months) {
    if (league && valorant) {
      periods.push({ period, snapshots: { league, valorant }, datasets: {
        league: snapshotDataset(league, catalog), valorant: snapshotDataset(valorant, catalog),
      } });
    }
  }
  return periods.sort((a, b) => b.period.localeCompare(a.period));
}
