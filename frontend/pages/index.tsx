import Head from "next/head";
import type { GetServerSideProps } from "next";
import { getEditorial, type Editorial } from "../lib/editorial";
import { getRankPageContent, type RankPageContent } from "../lib/rank-reader";
import RankComparison, { useRankSelection, type PreviewRank } from "../components/RankComparison";
import { AtlasMark } from "../components/Marks";
import HorizonField from "../components/HorizonField";
import LunarInstrument from "../components/LunarInstrument";

interface HomeProps {
  editorial: Editorial;
  content: RankPageContent;
  previewRank?: PreviewRank;
}

export const getServerSideProps: GetServerSideProps<HomeProps> = async ({ res }) => {
  res.setHeader("Cache-Control", "private, no-store");
  const [editorial, content] = await Promise.all([getEditorial(), getRankPageContent()]);
  return { props: { editorial, content } };
};

export default function Home({ editorial, content, previewRank }: HomeProps) {
  const selection = useRankSelection(content, previewRank);
  return <>
    <Head>
      <title>Rank Atlas — League of Legends and Valorant rank converter</title>
      <meta name="description" content="Compare League of Legends and Valorant ranks by percentile using documented ranked distributions."/>
      <meta name="theme-color" content="#1b191a"/>
      <link rel="icon" type="image/svg+xml" href="/atlas.svg"/>
    </Head>
    <div id="top" className="atlas-page">
      <div className="terrain-scene" aria-hidden="true">
        <div className="horizon-field-stage"><HorizonField/></div>
        <div className="lunar-orbit"><LunarInstrument match={selection.match}/></div>
      </div>
      <a className="skip-link" href="#converter">Skip to rank converter</a>
      <header className="site-header shell">
        <h1><a className="brand" href="#top"><AtlasMark size={29}/><span>Rank Atlas</span></a></h1>
        <p className="masthead-games">League of Legends <span aria-hidden="true">/</span> Valorant</p>
      </header>
      <main className="page-main shell">
        <p className="page-intro">{editorial.introduction}</p>
        <RankComparison content={content} selection={selection} methodology={editorial.methodology}/>
      </main>
      <footer className="site-footer shell">
        <span>Independent project by Stuart Molnar.</span>
        <span>Unaffiliated with Riot Games.</span>
      </footer>
    </div>
  </>;
}
