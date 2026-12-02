import assert from "node:assert/strict";
import test from "node:test";
import { datasets } from "../lib/datasets.ts";
import { compareRank, type GameId } from "../lib/ranks.ts";
import {
  approvedPeriods, baselineCatalog, baselineSnapshots, mergeCatalog, rankId, ranksForGame, rosterForPeriod,
  resolveRankLabel, snapshotBands, withTopPercent, snapshotDataset, snapshotErrors, snapshotId, type Rank, type RankSnapshot,
} from "../lib/rank-content.ts";

function snapshot(game: GameId, period = "2026-07"): RankSnapshot {
  const base = structuredClone(baselineSnapshots.find(row => row.game === game)!);
  base._id = snapshotId(game, base.region, base.queue, period);
  base.period = period;
  return base;
}

test("the built-in catalog has exact per-game IDs and both baseline ladders reproduce the bundled comparison", () => {
  assert.equal(baselineCatalog.length, 56);
  const periods = approvedPeriods([], baselineCatalog);
  assert.deepEqual(periods.map(pair => pair.period), ["2026-06"]);
  assert.deepEqual(periods[0].datasets, datasets);
  const gold = resolveRankLabel(baselineCatalog, "league", "gold II");
  assert.equal(gold?._id, "rank-league-gold-ii");
  assert.equal(resolveRankLabel(baselineCatalog, "valorant", "gold 2")?._id, "rank-valorant-gold-2");
});

test("publishing an icon or alias is independent of rank percentages, drafts and ambiguous labels", () => {
  const gold = baselineCatalog.find(rank => rank.name === "Gold II")!;
  const alias = "Golden II";
  const overrides = mergeCatalog([{ ...gold, aliases: [alias], iconUrl: "https://cdn.sanity.io/images/demo/production/asset.png" },
    { ...gold, _id: `drafts.${gold._id}`, name: "Draft" }]);
  assert.equal(resolveRankLabel(overrides, "league", "golden   II")?._id, gold._id);
  assert.equal(overrides.length, 56);
  assert.deepEqual(snapshotDataset(snapshot("league", "2026-06"), overrides), datasets.league);
  const other = baselineCatalog.find(rank => rank.name === "Gold III")!;
  assert.equal(resolveRankLabel(mergeCatalog([...overrides, { ...other, aliases: [alias] }]), "league", alias), undefined);
});

test("unresolved, incomplete, unordered, duplicated, or unbalanced distributions cannot be published", () => {
  const cases: Array<(snap: RankSnapshot) => void> = [
    snap => { delete snap.rows[3].rankId; },
    snap => { snap.rows.pop(); },
    snap => { snap.rows.reverse(); },
    snap => { snap.rows[2].rankId = snap.rows[1].rankId; },
    snap => { snap.rows[2].share = 25; },
    snap => { snap.rows[1].share = -1; },
    snap => { snap.rows[1].correctedShare = 0; snap.rows[1].reason = "Confirmed"; },
    snap => { snap.rows[1].correctedShare = 0.42; },
    snap => { snap.rows[1].rankId = rankId("valorant", "Radiant"); },
  ];
  for (const mutate of cases) {
    const snap = snapshot("league");
    mutate(snap);
    assert.ok(snapshotErrors(snap, baselineCatalog).length > 0);
    assert.throws(() => snapshotDataset(snap, baselineCatalog));
  }
  const snap = snapshot("league");
  snap.rows.push({ _key: "unknown", label: "Total", share: 100 });
  assert.ok(snapshotErrors(snap, baselineCatalog).some(message => message.includes("Resolve")));
  snap.rows.at(-1)!.dismissed = true;
  assert.deepEqual(snapshotErrors(snap, baselineCatalog), []);
});

test("corrections use the same bands as the player comparison without changing the imported value", () => {
  const draft = snapshot("league");
  const gold = draft.rows.find(row => row.label === "Gold II")!;
  const original = gold.share;
  gold.correctedShare = original + 0.1;
  gold.reason = "Verified directly against the source.";
  const corrected = snapshotDataset(draft, baselineCatalog);
  const before = compareRank(datasets.league.ranks, datasets.valorant.ranks, gold.label)!;
  const after = compareRank(corrected.ranks, datasets.valorant.ranks, gold.label)!;
  assert.equal(gold.share, original);
  assert.notEqual(before.topPercent, after.topPercent);
});

test("new divisions don't invalidate earlier months, and draft, incomplete or differently scoped updates never displace a live pair", () => {
  const newRank: Rank = { _type: "rankDefinition", _id: "rank-league-founder", name: "Founder", game: "league", order: 50 };
  const catalog = mergeCatalog([newRank]);
  const july = [snapshot("league"), snapshot("valorant")];
  assert.equal(ranksForGame(catalog, "league")[0]._id, newRank._id);
  const august = snapshot("league", "2026-08");
  const na = { ...snapshot("valorant", "2026-08"), region: "na", _id: "snapshot-valorant-na-competitive-2026-08" };
  const draft = snapshot("valorant", "2026-08");
  draft._id = `drafts.${draft._id}`;
  const mismatchedQueue = { ...snapshot("valorant", "2026-08"), queue: "solo" };
  const invalid = snapshot("valorant", "2026-08");
  invalid.rows = [];
  assert.deepEqual(approvedPeriods([...july, august, draft, na, mismatchedQueue, invalid], catalog).map(x => x.period), ["2026-07", "2026-06"]);
  august.expectedRankIds.unshift(newRank._id);
  assert.ok(snapshotErrors(august, catalog).length > 0);
  august.rows.unshift({ _key: "new", label: newRank.name, share: 0.02, rankId: newRank._id });
  assert.deepEqual(snapshotErrors(august, catalog), []);
  assert.equal(approvedPeriods([august, snapshot("valorant", "2026-08")], catalog)[0].period, "2026-08");
});

test("a conflicting catalog edit cannot hide the fallback comparison or produce two matches for a built-in display name", () => {
  const gold = baselineCatalog.find(rank => rank.name === "Gold II")!;
  const other = baselineCatalog.find(rank => rank.name === "Gold III")!;
  const catalog = mergeCatalog([{ ...gold, name: " gold  III " }, { ...other, order: gold.order }]);
  assert.deepEqual(approvedPeriods([], catalog)[0].datasets, datasets);
  const renamed = mergeCatalog([{ ...gold, name: "Gold Two" }]);
  assert.equal(resolveRankLabel(renamed, "league", "Gold II")?._id, gold._id);
  assert.equal(snapshotDataset(snapshot("league"), renamed).ranks.some(band => band.name === "Gold Two"), true);
});

test("the importer uses the roster active in the measured month, independent of collection time", () => {
  const gold = baselineCatalog.find(rank => rank.game === "league" && rank.name === "Gold II")!;
  const catalog = mergeCatalog([{ ...gold, fromPeriod: "2026-05", toPeriod: "2026-07" }]);
  const included = (month: string) => rosterForPeriod(catalog, "league", month).some(r => r._id === gold._id);
  assert.deepEqual(["2026-04", "2026-05", "2026-07", "2026-08"].map(included), [false, true, true, false]);
  assert.equal(approvedPeriods([], catalog)[0].datasets.league.ranks.length, 31);
});

function regional(game: GameId, region: string, period = "2026-06"): RankSnapshot {
  const doc = snapshot(game, period);
  Object.assign(doc, {region, sourceMode: "regional", measuredAt: period + "-15", platform: "pc", coverage: region,
    _id: snapshotId(game, region, doc.queue, period, "regional")});
  const counts = doc.rows.map(row => Math.round(row.share * 1000));
  doc.playerCount = counts.reduce((a,b) => a + b);
  doc.rows = withTopPercent(doc.rows.map((row, i) => ({ ...row, count: counts[i], share: counts[i] / doc.playerCount! * 100 })));
  return doc;
}

test("Top % is the inclusive cutoff; adjusting one boundary changes its two neighboring bands", () => {
  const rows = withTopPercent([["Diamond",10],["Platinum",5],["Gold",85]].map(([label,share],i) =>
    ({_key: String(i), label: String(label), share: Number(share)})));
  assert.deepEqual(rows.map(row => row.topPercent), [10, 15, 100]);
  rows[1].correctedTopPercent = 17;
  assert.deepEqual(snapshotBands(rows).map(band => [band.topStart, band.topEnd]), [[0,10],[10,17],[17,100]]);
  assert.equal(rows[1].share, 5);
  assert.equal(rows[1].topPercent, 15);
  rows[1].correctedTopPercent = 9;
  assert.throws(() => snapshotBands(rows), /increase/);
  rows[1].correctedTopPercent = undefined;
  rows[2].correctedTopPercent = 99;
  assert.throws(() => snapshotBands(rows), /100/);
});

test("top cutoffs preserve historical share corrections and require a reason for editorial overrides", () => {
  const old = snapshot("league");
  old.rows[3].correctedShare = old.rows[3].share + .01;
  old.rows[3].reason = "Historical correction";
  const upgraded = {...old, rows: withTopPercent(old.rows)};
  assert.deepEqual(snapshotDataset(upgraded, baselineCatalog), snapshotDataset(old, baselineCatalog));
  upgraded.rows[2].correctedTopPercent = 0.9;
  assert.match(snapshotErrors(upgraded, baselineCatalog).join(" "), /reason/);
  upgraded.rows[2].reason = "Verified cutoff";
  assert.deepEqual(snapshotErrors(upgraded, baselineCatalog), []);
  assert.equal(snapshotDataset(upgraded, baselineCatalog).ranks[2].topEnd, 0.9);
  upgraded.rows[2].topPercent = 0.6;
  assert.match(snapshotErrors(upgraded, baselineCatalog).join(" "), /cumulative/);
});

test("same-month regional pairs stay isolated, including the archive and tracked all-region editions", () => {
  const eu = regional("league", "eu"), na = regional("valorant", "na");
  const trackedLeague = regional("league", "all");
  const partial = approvedPeriods([eu, na, trackedLeague], baselineCatalog);
  assert.equal(partial.length, 1);
  assert.equal(partial[0].snapshots.league._id, baselineSnapshots[0]._id);
  const [tracked, european] = approvedPeriods([eu, na, regional("valorant", "eu"), trackedLeague, regional("valorant", "all")], baselineCatalog);
  assert.deepEqual([tracked.region, european.region], ["all", "eu"]);
  assert.equal(tracked.snapshots.league._id, trackedLeague._id);
  assert.equal(european.snapshots.league._id, eu._id);
});

test("explicit regional snapshots require a dated matching population and consistent division counts", () => {
  const bad = [
    (doc: RankSnapshot) => { delete doc.coverage; },
    (doc: RankSnapshot) => { for (const row of doc.rows) delete row.topPercent; },
    (doc: RankSnapshot) => {
      doc.rows[0].dismissed = true;
      doc.expectedRankIds.shift();
      doc.rows = withTopPercent(doc.rows);
    },
    (doc: RankSnapshot) => { doc.measuredAt = "2025-09-05"; },
    (doc: RankSnapshot) => { delete doc.platform; },
    (doc: RankSnapshot) => { doc.rows[3].count! += 1; },
    (doc: RankSnapshot) => { doc.playerCount! += 300; },
    (doc: RankSnapshot) => { doc.sourceMode = "archive"; },
  ];
  for (const mutate of bad) {
    const doc = regional("league", "eu");
    mutate(doc);
    assert.ok(snapshotErrors(doc, baselineCatalog).length);
  }
});
