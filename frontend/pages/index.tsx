import Head from "next/head";
import type { GetServerSideProps } from "next";
import { getEditorial, type Editorial } from "../lib/editorial";
import { getRankPageContent, type RankPageContent } from "../lib/rank-reader";
import RankComparison, { type PreviewRank } from "../components/RankComparison";
import { AtlasMark } from "../components/Marks";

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
  return <>
    <Head>
      <title>Rank Atlas — League of Legends and Valorant rank converter</title>
      <meta name="description" content="Compare League of Legends and Valorant ranks by percentile using documented ranked distributions."/>
      <meta name="theme-color" content="#f4efdf"/>
      <link rel="icon" type="image/svg+xml" href="/atlas.svg"/>
    </Head>
    <a className="skip-link" href="#converter">Skip to rank converter</a>
    <header id="top" className="site-header shell">
      <a className="brand" href="#top" aria-label="Rank Atlas home"><AtlasMark size={29}/><span>Rank Atlas</span></a>
      <p className="masthead-games">League of Legends <span aria-hidden="true">/</span> Valorant</p>
    </header>
    <main className="shell">
      <div className="hero">
        <div className="terrain-scene" aria-hidden="true"><div className="terrain-map"/></div>
        <div className="hero-inner">
          <h1>Rank <em>converter.</em></h1>
          <p className="hero-intro">{editorial.introduction}</p>
        </div>
      </div>
      <RankComparison content={content} previewRank={previewRank} methodology={editorial.methodology}/>
    </main>
    <footer className="site-footer shell">
      <span>Independent project by Stuart Molnar.</span>
      <span>Unaffiliated with Riot Games.</span>
    </footer>
  </>;
}
