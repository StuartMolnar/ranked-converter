# Edit badges and review rank updates

The review branch connects the converter to the Rank Atlas Sanity project. You can try a badge immediately. The background worker is needed only for pulling statistics from the source websites.

## Publish your first badge

1. In GitHub Desktop, select `ranked-converter`, switch to `rebuild/rank-equivalence`, then fetch and pull. Use Node.js 24 or Node.js 22.18 or newer.
2. Stop any previous Studio server. From the repository root, run the following and open the local Studio URL it prints.

   ```sh
   cd studio
   npm ci
   npm run dev
   ```

3. Sign in to Studio and open **Rank catalog → League of Legends → Gold II**. The two catalogs start with 31 League and 25 Valorant divisions. Choose an image for Gold II, optionally add a short rank explanation, and open **Site preview** to see it on the converter. Return to the form and select **Publish**.
4. Open the staging converter and select League Gold II. The badge appears next to the division. Swap games to see published art on the equivalent-rank side where applicable. You can replace it independently of any percentage update. When a division is introduced or retired, its first and last measurement months can limit which imports expect to find it. [Staging converter](https://lol2val-converter-stuartmolnars-projects.vercel.app/)

## Run an import

In a second terminal, open the same `studio` folder. Sign in to the Sanity CLI with the account you use in Studio, then start the worker.

```sh
npx sanity login
npm run worker
```

The worker uses that account’s permission to create jobs, review items and draft distributions. Leave its terminal running. Closing the Studio browser tab is fine. When the worker is offline, submissions stay queued for the next worker.

1. Open **Data updates → Run scraper and view results**. Choose a game. Enter a measurement month or leave it empty for the latest table available for that game. Click **Run scraper**. The result links to the snapshot.
2. For a first historical comparison, request **2026-04** for each game. Both source pages had an April table at verification time. The collector reads each game's all-region table and saves the month printed by the source. The collection timestamp records when the request ran.
3. Open the draft and inspect the imported division percentages. To correct a value, enter the corrected percentage and a reason. The original stays in the row. An identical rerun preserves existing drafts and corrections. If a source has changed while a draft is being edited, the job reports the conflict and preserves the editor’s draft.
4. Open **Needs review** if a source label is unfamiliar. Check the source and its neighboring labels. Map a renamed label to a known division, add and publish a division with the right ladder position, or dismiss a stray row. A review decision can be reused if the same spelling appears again.
5. Use **Comparison preview** on the snapshot to inspect the impact on specific ranks. Fix validation errors before publishing. Publish each game’s snapshot when you are satisfied. A month becomes selectable on the public converter once both games have a complete, approved all-region table for that month. A newer unpaired month leaves the previous comparison available.

The June 2026 comparison is bundled as a starting point. In the verified April source tables the midpoint of League Gold II falls in Valorant Gold 2. The June tables put it in Gold 3. This gives you a visible check after both April drafts are published.

## Player-facing context

- **About this data** shows the selected month, source, scope and, for an imported snapshot, collection date. Use a snapshot's public source note to explain a limitation.
- **Ladder-change notes** attach a sourced note to a game and measurement month or month range. The converter displays the note alongside matching data.
- **Converter page** holds the introduction, methodology and optional FAQs. The rank catalog holds explanations for individual divisions.

## Run a worker on another machine

The same worker can run on a machine that stays online. For unattended use, set `SANITY_WRITE_TOKEN` through the host’s secret settings and run `node worker/run.mjs` from `studio/`. The token needs permission to read drafts and write import documents in the chosen dataset. The public converter and Studio browser do not use that token. A scheduler can run a single import using `node worker/run.mjs --game league` or specify a month with `--period 2026-04`.

To check a live table against the available catalog without creating documents, run `node worker/run.mjs --check --game league --period 2026-04` from `studio/`. This can use the public catalog anonymously. Signed-in worker runs can also read saved review decisions. [Worker entry point](../studio/worker/run.mjs)

## Preview configuration

The default **Site preview** connects the Studio at `http://localhost:3333` or `http://127.0.0.1:3333` to the review site. For a locally running converter, set `SANITY_STUDIO_PREVIEW_ORIGIN=http://localhost:3000` in `studio/.env.local` and restart Studio. To use a hosted Studio, set `SANITY_STUDIO_ORIGIN` to its exact HTTPS origin in the frontend environment. Draft text and badge choices pass between these two browser windows. The public site queries published Sanity documents.

Run `npm run test:worker` in `studio/` to exercise the import path. Run `npm test` in `frontend/` to exercise the public reader and comparison math. [Source adapters](../studio/worker/collect.mjs) · [Shared rank validation](../frontend/lib/rank-content.ts)
