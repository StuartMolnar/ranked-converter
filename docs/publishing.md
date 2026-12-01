# Publish the converter copy

An editor can change the introduction under the main heading and the note in the methodology section. Studio opens a single **Converter page** document. Its fixed ID is `converterPage`. The schema requires both fields and caps their length to fit the page. Rank distributions and calculations stay in the application.

## Create your first Sanity project

Sign up or sign in to [Sanity Manage](https://www.sanity.io/manage) on your own computer. Create a project named **Ranked Converter**. Within that project, open **Datasets** and create a public dataset named `production` if the wizard did not already create one. The project ID is shown in the project settings. This dataset will hold only the page's two public text fields.

You can also create the project with the official CLI. Run these commands from a terminal on your computer, where the sign-in callback can open in the same browser. Select your own account or organization if prompted.

```sh
npx --yes --package=sanity@6.26.0 sanity login
npx --yes --package=sanity@6.26.0 sanity projects create "Ranked Converter" --dataset production --dataset-visibility public
```

Choose either the dashboard or CLI creation process once. Afterward, the project ID and dataset name are enough to configure the public reader. Keep the editor sign-in in your browser.

## Connect a public dataset

1. Open the project in [Sanity Manage](https://www.sanity.io/manage) and copy its project ID and public dataset name. Use an account with permission to publish documents there.
2. Copy `studio/.env.example` to `studio/.env.local`. Enter the project ID as `SANITY_STUDIO_PROJECT_ID` and the dataset name as `SANITY_STUDIO_DATASET`.
3. Copy `frontend/.env.example` to `frontend/.env.local`. Use the same values for `SANITY_PROJECT_ID` and `SANITY_DATASET`. For a deployed Next.js site, also set these two variables in its hosting environment. Restart the frontend after changing configuration.
4. In the Sanity project's **Settings → API → CORS origins**, add the exact Studio development origin (normally `http://localhost:3333`) with **Allow credentials**. A separately hosted Studio needs its own exact origin. The public Next.js page reads content on the server.
5. From `studio/`, run `npm ci` followed by `npm run dev`. Open the URL printed by Studio and sign in with your editor account. From `frontend/` in another terminal, run `npm ci` followed by `npm run dev` and open the converter.

The browser authenticates the editor when they sign in to Studio. The public site makes an anonymous read, so these environment variables contain project and dataset identifiers only.

## Demonstrate a publication

1. In Studio, open **Converter page**. If it is empty, write an introduction and methodology note and select **Publish**. Refresh the public page and confirm both match.
2. Change the introduction to a distinctive sentence, such as “Compare your place on two ranked ladders using the share of players at or above your rank.” Leave the edit as a draft. Refresh the public page and confirm the previous published introduction still appears.
3. Select **Publish**. Refresh the public page again and confirm that the new sentence appears with the same rank selections available. The code and deployment stay the same throughout the edit. You can restore the original wording with another publish.
4. For a case study, record the date, site URL, previous text, draft and published result. Keep screenshots of both views. A successful build alone does not demonstrate this round trip.

## Fetching and troubleshooting

Each page request queries Sanity's Query API at `<project-id>.api.sanity.io`, using the pinned API version `2025-02-19`, a fixed document ID, and the `published` perspective. The request uses `cache: 'no-store'`. An already open page picks up a publication on refresh once the change is visible in Sanity's query index. A direct read per request makes publishing simple for this small site. It adds one API request per page load.

The converter has bundled copy so a first-time reviewer can run it before setting up Sanity. An empty dataset, invalid response, HTTP error, or 2.5-second timeout also uses that copy. With Sanity configured, look at the frontend's server log if published text does not appear. Check that both applications target the same project and dataset, the dataset is public, and that **Converter page** is published with both fields filled. For a Studio sign-in error, check the exact origin and its credential setting.

## Local verification

The Studio production bundle and its schema can be checked with the Studio configuration in place. Run `npm run build` from `studio/`. Run `npm test` from `frontend/` for published-query and fallback tests. Those tests supply local HTTP response fixtures. A real publication requires the editor access described above.

Further reading includes [Sanity's singleton guide](https://www.sanity.io/docs/studio/create-a-link-to-a-single-edit-page-in-your-main-document-type-list), [the Query API](https://www.sanity.io/docs/http-reference/query), and [Studio installation and CORS](https://www.sanity.io/docs/studio/installation).
