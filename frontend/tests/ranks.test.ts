import assert from "node:assert/strict";
import test from "node:test";
import { datasets } from "../lib/datasets.ts";
import { buildRankBands, compareRank, type RankShare } from "../lib/ranks.ts";

test("normalizes rounded shares proportionally and preserves both endpoints", () => {
  for (const rows of [
    [["High", 4.99], ["Low", 94.9]],
    [["High", 5.01], ["Low", 95.1]],
  ] satisfies RankShare[][]) {
    const [high, low] = buildRankBands(rows);
    const total = rows[0][1] + rows[1][1];
    assert.equal(high.topStart, 0);
    assert.equal(high.topEnd, (rows[0][1] / total) * 100);
    assert.equal(high.topEnd, low.topStart);
    assert.equal(low.topEnd, 100);
    assert.equal(high.share + low.share, 100);
  }
});

test("rejects unusable distributions instead of normalizing missing data away", () => {
  for (const rows of [
    [], [["", 100]], [["A", 40], ["A", 60]], [["Top", 0], ["Bottom", 100]],
    [["Top", -1], ["Bottom", 101]], [["Top", Infinity]], [["Top", NaN]],
    [["Top", 11], ["Middle", 70]], [["Top", 50], ["Bottom", 55]],
  ] satisfies RankShare[][]) {
    assert.throws(() => buildRankBands(rows));
  }
});

test("compares the midpoint and assigns an exact shared cutoff to the stronger rank", () => {
  const source = buildRankBands([["A", 10], ["B", 90]]);
  const target = buildRankBands([["X", 5], ["Y", 15], ["Z", 80]]);
  const first = compareRank(source, target, "A");
  assert.ok(first);
  assert.equal(first.topPercent, 5);
  assert.equal(first.target.name, "X");
  assert.deepEqual(first.overlap, { topStart: 0, topEnd: 5 });
  assert.equal(compareRank(source, target, "B")?.target.name, "Z");
});

test("a very narrow division shares a range with the matching rank, beyond the previous cutoff", () => {
  const source = buildRankBands([["Above", 50], ["Narrow", 4e-14], ["Below", 50]]);
  const target = buildRankBands([["High", source[1].topStart], ["Low", 100 - source[1].topStart]]);
  const match = compareRank(source, target, "Narrow");
  assert.ok(match);
  assert.equal(match.target.name, "Low");
  assert.deepEqual(match.overlap, { topStart: match.source.topStart, topEnd: match.source.topEnd });
});

test("rounding a displayed number does not move a player across the actual boundary", () => {
  const source = buildRankBands([["A", 10.008], ["B", 89.992]]);
  const target = buildRankBands([["X", 5], ["Y", 95]]);
  const result = compareRank(source, target, "A");
  assert.ok(result);
  assert.equal(result.topPercent.toFixed(2), "5.00");
  assert.equal(result.target.name, "Y");
});

test("unknown selections and an empty source or target produce no result", () => {
  const ranks = buildRankBands([["A", 100]]);
  assert.equal(compareRank(ranks, ranks, ""), null);
  assert.equal(compareRank(ranks, ranks, "Gold V"), null);
  assert.equal(compareRank([], ranks, "A"), null);
  assert.equal(compareRank(ranks, [], "A"), null);
});

test("both June 2026 ladders cover the full population and map monotonically in both directions", () => {
  const { league, valorant } = datasets;
  assert.equal(league.ranks.length, 31);
  assert.equal(valorant.ranks.length, 25);
  for (const [from, to] of [[league, valorant], [valorant, league]]) {
    let previousEnd = 0;
    let previousTarget = 0;
    for (const band of from.ranks) {
      assert.equal(band.topStart, previousEnd);
      assert.ok(band.topEnd > band.topStart);
      const match = compareRank(from.ranks, to.ranks, band.name);
      assert.ok(match);
      assert.ok(match.topPercent >= match.target.topStart);
      assert.ok(match.topPercent <= match.target.topEnd);
      assert.ok(match.overlap.topEnd > match.overlap.topStart);
      assert.equal(match.overlap.topStart, Math.max(band.topStart, match.target.topStart));
      assert.equal(match.overlap.topEnd, Math.min(band.topEnd, match.target.topEnd));
      const targetIndex = to.ranks.indexOf(match.target);
      assert.ok(targetIndex >= previousTarget);
      previousTarget = targetIndex;
      previousEnd = band.topEnd;
    }
    assert.equal(previousEnd, 100);
  }
});

test("snapshot examples cover both ends of both ladders and a middle division", () => {
  const { league, valorant } = datasets;
  const gold = compareRank(league.ranks, valorant.ranks, "Gold II");
  assert.ok(gold);
  assert.equal(gold.topPercent.toFixed(1), "42.2");
  assert.equal(gold.target.name, "Gold 3");
  assert.equal(gold.source.topStart.toFixed(2), "39.45");
  assert.equal(gold.source.topEnd.toFixed(2), "44.95");
  assert.equal(gold.overlap.topStart.toFixed(2), "41.28");
  assert.equal(gold.overlap.topEnd.toFixed(2), "44.95");
  assert.equal(compareRank(league.ranks, valorant.ranks, "Challenger")?.target.name, "Radiant");
  assert.equal(compareRank(league.ranks, valorant.ranks, "Iron IV")?.target.name, "Iron 1");
  assert.equal(compareRank(valorant.ranks, league.ranks, "Radiant")?.target.name, "Challenger");
  assert.equal(compareRank(valorant.ranks, league.ranks, "Iron 1")?.target.name, "Iron IV");
});
