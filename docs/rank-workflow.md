# Edit badges and review rank updates

The review branch connects the converter to the Rank Atlas Sanity project. You can try a badge immediately. The background worker is needed only for pulling statistics from the source websites.

## Fill the rank catalog with official badges

Pull `rebuild/rank-equivalence` in GitHub Desktop. From the `studio` folder, use the same Sanity CLI login you used for the scraper.

```sh
npm run badges:import
```

The command fills empty badge fields and prints how many ranks it verified in Sanity. It preserves images already selected by an editor. A rank that exists only as a draft receives its badge in that draft. Publish it in **Rank catalog** when ready. To preview the counts without uploading anything, run `npm run badges:check`.

League uses ten tier emblems from Riot's ranked-emblems archive. Iron through Diamond share their tier emblem across divisions I–IV. The included copies are resized to 256 × 256 from the original transparent PNGs. [Riot Developer Portal](https://developer.riotgames.com/docs/lol#ranked-info_icons-and-emblems) · [Emblem archive](https://static.developer.riotgames.com/docs/lol/ranked-emblems-latest.zip)

VALORANT uses 25 individually labeled, transparent PNGs from the official, community-maintained VALORANT Wiki. The division artwork was checked against Riot Support's rank chart. Each uploaded asset includes its source and Riot Games credit. [Official wiki rank list](https://wiki.playvalorant.com/en-us/Competitive#Ranks) · [Riot Support rank chart](https://support.riotgames.com/en-us/valorant/gameplay/valorant-competitive-mode-faq)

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

The worker uses that account’s permission to create jobs, review items and draft distributions. After pulling a new version, stop the old worker with Ctrl+C and start it again with `npm run worker`. Regional jobs wait for a worker that supports them. Leave the worker terminal running. You can close the Studio browser tab while jobs run.

1. Open **Data updates → Run scraper and view results**. Leave **Both games** selected, choose **Europe**, leave the month empty and click **Run both scrapers**. Recent runs shows a League job and a Valorant job, each with its own result and draft link. Select a single game when you need to refresh just that source.
2. Open a draft and check its source time, region coverage and ranked account count. The regional feeds provide the latest observation. Each snapshot uses the month of that observation. To revisit a historical Esports Tales table, select **All tracked regions → Esports Tales monthly archive** and enter its month, for example `2026-04`.
3. Under **Top % by division**, inspect the imported cutoff. A top 15% cutoff means 15% of the ranked population is in this division or stronger. If 10% is above the division, the division itself contains 5%. Counts and the original share remain visible for auditing. To move the boundary, enter a **Corrected top %** and a reason. The adjacent division shares adjust to that boundary. The cutoffs must increase from strongest to weakest and end at 100%. An identical rerun preserves existing edits. If the source changes during review, the worker preserves the draft and reports the conflict.
4. Open **Needs review** if a source label is unfamiliar. Check the source and its neighboring labels. Map a renamed label to a known division, add and publish a division with the right ladder position, or dismiss a stray row. A review decision can be reused if the same spelling appears again.
5. Open **Comparison preview** on a snapshot to see the impact on specific ranks. Fix validation errors, then publish each game's snapshot when you are satisfied. Refresh the converter and choose **Europe**. Each public comparison uses two complete, published snapshots for the same region, source mode and measurement month. An incomplete region or a newer unpaired month cannot borrow the other game's worldwide data.

The June 2026 comparison is bundled as a starting point. In the verified April source tables the midpoint of League Gold II falls in Valorant Gold 2. The June tables put it in Gold 3. This gives you a visible check after both April drafts are published.

### Regional coverage

| Region in Studio | League of Legends Solo/Duo | Valorant PC Competitive |
| --- | --- | --- |
| North America | NA | NA |
| Europe | EU West and EU Nordic & East | VStats Europe |
| Korea | KR | KR |
| Brazil | BR | BR |
| Latin America | Latin America North and Latin America South | LATAM |
| All tracked regions | The 15 servers listed by OP.GG | The VStats all-regions file |

For pooled League tables the importer adds accounts in each division across the named servers, then divides by the pooled population. A larger server therefore contributes more players. The importer checks cumulative counts, server membership, roster consistency and measurement dates. Valorant uses the provider's published PC counts for the selected act and region. Its sample can undercount rare divisions such as Radiant. Each provider defines its own coverage. [League regional source](https://op.gg/lol/statistics/tiers?region=euw) · [Valorant regional source](https://www.vstats.gg/ranks?platform=pc&region=eu)

## Player-facing context

- **About this data** shows the selected month, source, scope and, for an imported snapshot, collection date. Use a snapshot's public source note to explain a limitation.
- **Ladder-change notes** attach a sourced note to a game and measurement month or month range. The converter displays the note alongside matching data.
- **Converter page** holds the introduction, methodology and optional FAQs. The rank catalog holds explanations for individual divisions.

## Run a worker on another machine

The same worker can run on a machine that stays online. For unattended use, set `SANITY_WRITE_TOKEN` through the host’s secret settings and run `node worker/run.mjs` from `studio/`. The token needs permission to read drafts and write import documents in the chosen dataset. A scheduler can import current regional counts with `node worker/run.mjs --game league --region eu`. The supported region arguments are `all`, `na`, `eu`, `kr`, `br` and `latam`. An existing single-game command without a region keeps its historical Esports Tales behavior.

To verify both live feeds without creating documents, run `node worker/run.mjs --check --game both --region na` from `studio/`. The output lists each game, source, number of parsed divisions and tracked accounts. Keep the region and change to `--game valorant --region na` for VStats alone. For the bundled Valorant comparison, use `node worker/run.mjs --check --game valorant --source archive --period 2026-06` to read the original Esports Tales table. These checks can read the public catalog anonymously. [Worker entry point](../studio/worker/run.mjs) · [VStats rank distribution](https://www.vstats.gg/ranks?platform=pc&region=na) · [June 2026 Valorant table](https://www.esportstales.com/valorant/rank-distribution-and-percentage-of-players-by-tier#:~:text=June%202026)

## Preview configuration

The default **Site preview** connects the Studio at `http://localhost:3333` or `http://127.0.0.1:3333` to the review site. For a locally running converter, set `SANITY_STUDIO_PREVIEW_ORIGIN=http://localhost:3000` in `studio/.env.local` and restart Studio. To use a hosted Studio, set `SANITY_STUDIO_ORIGIN` to its exact HTTPS origin in the frontend environment. Draft text and badge choices pass between these two browser windows. The public site queries published Sanity documents.

Run `npm run test:worker` in `studio/` to exercise the import path. Run `npm test` in `frontend/` to exercise the public reader and comparison math. [Source adapters](../studio/worker/collect.mjs) · [Shared rank validation](../frontend/lib/rank-content.ts)
