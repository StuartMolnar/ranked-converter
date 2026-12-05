# Sanity ideas for Rank Atlas

This design note records the original proposal. For the implemented workflow and its setup, see the [editor walkthrough](rank-workflow.md).

## Starting point

In **Converter page**, an editor can draft and publish the introduction and methodology note. The server-rendered converter reads published copy on each page request and uses bundled text if the document is missing or unavailable. Rank percentages still come from the bundled June 2026 snapshot, and the frontend draws the rank crests. [Publishing walkthrough](publishing.md) · [Current rank data](../frontend/lib/datasets.ts)

## Proposed Studio workflow

| Where | What the editor could do |
| --- | --- |
| **Rank catalog** | Browse League and Valorant divisions in ladder order, with each badge beside its name. Give each division a stable identity within its game and record alternate source labels. Manually select or upload the exact in-game icon, then publish a replacement when the artwork changes. An icon edit should apply independently of a percentage update. |
| **Needs review** | When a scraper encounters an unfamiliar label, show its original spelling, source, game, and neighboring ranks. The editor can add a new division and choose its position and icon, map a renamed label to an existing division, or dismiss a bad row. Repeat sightings should lead back to the same open review item. |
| **Data updates** | Select a game and click **Run scraper**. An authenticated backend starts the job and records its status and results so the editor can close Studio and return later. A scheduled run could use the same importer. The original Azure Container Apps Jobs are candidates once their current state is verified. [Original collectors](legacy-collectors.md) |

### From a scrape to a published update

1. **Import a dated draft.** Keep the source URL, period measured, time collected, region, queue, and original percentage for each division. A failed or empty scrape should be visible as a failed run. The last approved snapshot stays live.
2. **Review and correct.** Show the imported value beside any manual correction and its reason. Corrections belong to that snapshot. A future import gets its own review. Validate rank coverage, duplicates, percentages, ordering, and totals in the importer. Keep populations explicit: the legacy League collector measures North American solo queue, while the bundled League snapshot covers all regions.
3. **Preview the effect.** Put a “What changes if I publish?” view inside **Data updates**. Pin familiar examples such as League Gold II and compare the live and proposed results side by side. Show the selected division’s midpoint and the other game’s rank boundaries so the editor can see why a match changes. Use the same [calculation](../frontend/lib/ranks.ts) as the public converter.
4. **Publish the reviewed snapshot.** Start with manual approval. Keep incomplete imports and unresolved rank mappings out of the live comparison, and retain previously approved snapshots for historical views.

## What players could see

- **About this data.** Put a small card beside a result showing the game mode, region, measurement period, source link, and an optional editor-written caveat. Populate the factual fields from the selected snapshot so the label matches the numbers.
- **Ladder-change notes.** Attach a short explanation and source to a game and period when a tier is added or renamed, a season resets, or placement rules change. Show it alongside affected results.
- **Historical comparisons.** Once multiple approved snapshots exist, let a player look up what their division mapped to in an earlier period. Compare like-for-like queues and regions and show the relevant ladder notes.
- **FAQs and rank explanations.** Extend the current editorial fields with concise answers about the games, divisions, and methodology. An optional draft preview could show editors how copy or artwork looks on the actual page before publishing.

## Suggested order

Start with one real badge change from Studio to the converter. Then build **Run scraper → Review changes → Publish**, with the comparison preview inside **Data updates** and the source card beside the public result. Add historical browsing once there are comparable published snapshots. Keep the editor’s forms focused on the content they can change, with clear labels and a documented example of how a draft becomes visible on the site.
