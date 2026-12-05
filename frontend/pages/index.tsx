import Head from "next/head";
import { useRouter } from "next/router";
import type { GetServerSideProps } from "next";
import { getEditorial, type Editorial } from "../lib/editorial";
import { getRankPageContent, type RankPageContent } from "../lib/rank-reader";
import RankComparison, { type PreviewRank } from "../components/RankComparison";
import AtlasIntro from "../components/AtlasIntro";

const palettes = [
  {id: "original", name: "Original"},
  {id: "moonstone", name: "Moonstone"},
  {id: "verdigris", name: "Verdigris"},
  {id: "amber", name: "Amber & Mulberry"},
];

interface HomeProps {
  editorial: Editorial;
  content: RankPageContent;
  previewRank?: PreviewRank;
  studioPreview?: boolean;
}

export const getServerSideProps: GetServerSideProps<HomeProps> = async ({ res }) => {
  res.setHeader("Cache-Control", "private, no-store");
  const [editorial, content] = await Promise.all([getEditorial(), getRankPageContent()]);
  return { props: { editorial, content } };
};

export default function Home({ editorial, content, previewRank, studioPreview = false }: HomeProps) {
  const router = useRouter();
  const palette = studioPreview ? undefined : palettes.find(({id}) => id === router.query.palette);
  return <>
    <Head>
      <title>Rank Atlas · League of Legends and VALORANT rank converter</title>
      <meta name="description" content="Compare League of Legends and VALORANT ranks by the percentile range they share, inside an Arcane-inspired anomaly."/>
      <meta name="theme-color" content="#101018"/>
      <link rel="icon" type="image/svg+xml" href="/atlas.svg"/>
    </Head>
    {!studioPreview && <AtlasIntro/>}
    <div id="top" className="atlas-page">
      <a className="skip-link" href="#converter">Skip to rank comparison</a>
      <header className="site-header shell">
        <h1><a className="brand" href="#top">Rank Atlas</a></h1>
        <p className="masthead-games">League of Legends <span aria-hidden="true">/</span> VALORANT</p>
      </header>
      <main className="page-main shell" data-palette={palette?.id === "original" ? undefined : palette?.id}>
        <p className="page-intro">{editorial.introduction}</p>
        <RankComparison content={content} previewRank={previewRank} methodology={editorial.methodology}/>
      </main>
      <footer className="site-footer shell">
        <span>Independent project by Stuart Molnar.</span>
        {palette && <label className="palette-picker">Preview palette
          <select value={palette.id} onChange={event => {
            void router.push({pathname: router.pathname, query: {...router.query, palette: event.target.value}},
              undefined, {shallow: true, scroll: false});
          }}>
            {palettes.map(({id, name}) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>}
        <span>Unaffiliated with Riot Games.</span>
      </footer>
    </div>
  </>;
}
