# Rank Atlas

Compare a League of Legends solo-queue rank with a Valorant competitive rank by finding the same position in each game's player distribution. In the June 2026 snapshot, for example, the midpoint of **League Gold II** is in the **top 42.2%** of its ladder. That position falls inside **Valorant Gold 3**. The result describes two populations. It cannot predict how well an individual would play the other game.

[Open the live Vercel staging demo](https://lol2val-converter-stuartmolnars-projects.vercel.app/) · [Desktop screenshot](docs/images/after-desktop.png) · [Mobile screenshot](docs/images/after-mobile.png) · [Original interface](docs/images/before.png)

## Run the converter

Use Node.js **22.18 or newer** and npm. From the repository root run these commands, then open [localhost:3000](http://localhost:3000).

```sh
cd frontend
npm ci
npm run dev
```

The converter starts with its bundled data and explanatory copy. To run a production build locally, stop the dev server and run `npm run build` followed by `npm start` from `frontend/`. Use `npm test` for the calculation and editorial tests and `npm run typecheck` for TypeScript.

## From the original to the rebuild

At [the original revision](https://github.com/StuartMolnar/ranked-converter/tree/6fe26a06790c83bd5517a6390225810afe57d149), the JavaScript Pages Router app used Next.js 13.4.12, React 18.2 and Material UI. Dependency installation and the production build succeeded. On December 1, 2026, the legacy deployment returned HTTP 200, but both rank lists were empty. The browser's Supabase requests failed and the legacy data endpoint returned HTTP 503. An HTTP 200 for the page alone would have missed the broken converter. [Original interface screenshot](docs/images/before.png)

The rebuild keeps the Pages Router and npm. One TypeScript page brings the selection, comparison and methodology together. Tailwind CSS handles layout, and the page bundles its fonts and original terrain artwork locally. The June 2026 distributions ship with the application. Sanity supplies reviewed snapshots, rank badges and editorial content. Switching games or divisions uses the selected month’s data in the browser.

## How comparisons work

1. Order divisions from strongest to weakest. For current regional data, sum player counts through each division and divide by the region’s ranked population. Sanity stores this inclusive **top %** and keeps the raw division count and share. For older share-only data, normalize rounded shares when the reported total is within half a percentage point of 100.
2. Consecutive top cutoffs define a division's range. If 10% of players are stronger than a division and 5% are in it, its cutoff is top 15%. Its representative position for the conversion is the midpoint, top 12.5%.
3. Find the target division containing that position. A shared boundary belongs to the stronger rank. Round numbers for display after selecting the division. Mapping back can produce a different rank because the two ladders have different band widths.

The bundled tables capture **June 2026** across regions, with 31 League divisions and 25 Valorant divisions. Studio can import current counts from OP.GG and VStats for North America, Europe, Korea, Brazil, Latin America and all tracked regions. Europe pools EUW and EUNE by account count for League and uses the Europe PC population for Valorant. Each selectable comparison uses the same region, source mode and measurement month for both games. The historical Esports Tales archive remains available for all regions. [Regional coverage and workflow](docs/rank-workflow.md) · [June League source](https://www.esportstales.com/league-of-legends/rank-distribution-percentage-of-players-by-tier#:~:text=June%202026) · [June Valorant source](https://www.esportstales.com/valorant/rank-distribution-and-percentage-of-players-by-tier#:~:text=June%202026) · [Calculation](frontend/lib/ranks.ts) · [Legacy collectors](docs/legacy-collectors.md)

## Edit the converter in Sanity

Use **Converter page** for the introduction, methodology, and FAQs. Use **Rank catalog** for division badges, alternate source labels, and rank explanations. **Data updates** starts imports and opens snapshot drafts for review. **Needs review** collects unfamiliar source labels. Published ladder notes and source caveats appear beside the relevant comparison. [Editor and scraper walkthrough](docs/rank-workflow.md)

To edit Rank Atlas, run `npm ci` and `npm run dev` from `studio/`. Open the local URL it prints and sign in with the GitHub account you use for Sanity. The Studio opens project `23v3fv2n`, dataset `production`, by default.

| Environment | Configuration |
| --- | --- |
| `frontend/.env.local` | `SANITY_PROJECT_ID` and `SANITY_DATASET` enable published reads. Omit both to use bundled copy. |
| `studio/.env.local` | Optional. Set `SANITY_STUDIO_PROJECT_ID` and `SANITY_STUDIO_DATASET` to edit a different project or dataset. |

To demonstrate the workflow, change the introduction in Studio, refresh the converter while the draft is open, then publish and refresh again. Only the final refresh should show the new introduction. The walkthrough covers editor sign-in, CORS, setup and troubleshooting. [Publishing walkthrough](docs/publishing.md)

## Deployment

On December 1, 2026, the server-rendered rebuild was deployed to the existing `lol2val-converter` Vercel project with the explicit staging target. The staging URL returned HTTP 200 without sign-in and rank swapping worked in the browser. Staging now reads the Rank Atlas Sanity dataset. The original production alias continued to serve the legacy page.

For the server-rendered application, use the Next.js preset on Vercel, select `frontend/` as the project root and use Node.js 24.x. Set the two optional frontend Sanity identifiers for each environment that should read published copy. A preview deployment lets a reviewer test the branch before a production release. A separate owner-only [staging preview](https://stuart-rank-atlas-preview.stuartmolnar.chatgpt.site/) serves a static export of the converter with bundled copy. Use the server-rendered application for the publishing walkthrough.

## Verification and release status

On December 1, 2026, all nine frontend tests passed on Node.js 24.22.3. Seven calculation tests cover both directions, all 56 divisions, boundary ties, invalid data and display rounding. Two editorial tests exercise changing published responses and fallback paths with test fixtures. The Studio production bundle built with the Rank Atlas project ID. A subsequent publication of the introduction and methodology was verified against staging. The production Next.js build and strict TypeScript check passed.

In Chromium, all 56 selectable divisions produced the target rank and displayed midpoint expected by a separate decimal calculation. The browser checks also exercised swapping, clearing a selection, the skip link and keyboard-only controls. Screenshots captured the original live app at 1440 × 1000, the rebuilt page at 1440 × 1000 and a full mobile page with a 390 × 844 viewport. Checks at 320, 390 and 768 pixels found no horizontal overflow. Five automated accessibility scans found zero WCAG A/AA violations under the selected rules. Text over artwork and gradients required additional contrast checks. The lowest measured ratio for normal text in those checks was 4.97:1. Screen-reader usability has not been tested with users.

AI coding tools assisted with the repository audit, UI implementation, original terrain artwork, tests and documentation. The legacy screenshot is from the running original app. The data sources and regression tests above let a reviewer trace a displayed result independently.

Rank Atlas is an independent project. League of Legends and Valorant are trademarks of Riot Games.
