# Publish the converter copy

An editor can change the introduction under the main heading and the note in the methodology section. Studio provides a single **Converter page** for this copy. Its fixed ID is `converterPage`. The schema requires both fields and caps their length to fit the page. For badges, approved distributions, and scraper runs, see the [rank workflow](rank-workflow.md). The shared percentile calculation runs in the application.

## Open the Rank Atlas Studio

The Studio in this repository opens the **Rank Atlas** project (`23v3fv2n`) and its public `production` dataset by default. From the repository root run these commands.

```sh
cd studio
npm ci
npm run dev
```

Open the address printed in the terminal (normally `http://localhost:3333`). Sign in with the GitHub account you used to create the Sanity project. Open **Converter page** to edit the site introduction (15–180 characters) and methodology note (30–420 characters).

## Use Sanity with a local frontend or a fork

1. To see Rank Atlas edits in your own local converter, copy `frontend/.env.example` to `frontend/.env.local`. Set `SANITY_PROJECT_ID=23v3fv2n` and `SANITY_DATASET=production`. From `frontend/` in a second terminal, run `npm ci` followed by `npm run dev`. Restart an already-running frontend after changing its configuration.
2. To use your own Sanity project in a fork, choose its public dataset in [Sanity Manage](https://www.sanity.io/manage). Copy `studio/.env.example` to `studio/.env.local`, then enter your own `SANITY_STUDIO_PROJECT_ID` and `SANITY_STUDIO_DATASET`. Set the same project ID and dataset for the frontend using the names in step 1. Restart both apps.
3. If Studio prompts you to add a CORS origin, allow its exact origin with credentials in the project's API settings. A separately hosted Studio needs its own exact origin. The public Next.js page reads content on the server.

The browser authenticates the editor when they sign in to Studio. The public site makes an anonymous read, so these environment variables contain project and dataset identifiers only.

## Demonstrate a publication

1. In Studio, open **Converter page**. If it is empty, write an introduction and methodology note and select **Publish**. Refresh the public page and confirm both match.
2. Change the introduction to a distinctive sentence, such as “Compare your place on two ranked ladders using the share of players at or above your rank.” Leave the edit as a draft. Refresh the public page and confirm the previous published introduction still appears.
3. Select **Publish**. Refresh the public page again and confirm that the new sentence appears with the same rank selections available. The code and deployment stay the same throughout the edit. You can restore the original wording with another publish.
4. For a case study, record the date, site URL, previous text, draft and published result. Keep screenshots of both views. A successful build alone does not demonstrate this round trip.

## Fetching and troubleshooting

Each page request queries Sanity's Query API at `<project-id>.api.sanity.io`, using the pinned API version `2025-02-19`, a fixed document ID, and the `published` perspective. The request uses `cache: 'no-store'`. An already open page picks up a publication on refresh once the change is visible in Sanity's query index. A direct read per request makes publishing simple for this small site. The site also reads published rank metadata, notes, and snapshot history.

The converter has bundled copy so a first-time reviewer can run it before setting up Sanity. An empty dataset, invalid response, HTTP error, or 2.5-second timeout also uses that copy. With Sanity configured, look at the frontend's server log if published text does not appear. Check that both applications target the same project and dataset, the dataset is public, and that **Converter page** is published with both fields filled. For a Studio sign-in error, check the exact origin and its credential setting.

## Local verification

The Studio production bundle and its schema can be checked with the Studio configuration in place. Run `npm run build` from `studio/`. Run `npm test` from `frontend/` for published-query and fallback tests. Those tests supply local HTTP response fixtures. A real publication requires the editor access described above.

Further reading includes [Sanity's singleton guide](https://www.sanity.io/docs/studio/create-a-link-to-a-single-edit-page-in-your-main-document-type-list), [the Query API](https://www.sanity.io/docs/http-reference/query), and [Studio installation and CORS](https://www.sanity.io/docs/studio/installation).
