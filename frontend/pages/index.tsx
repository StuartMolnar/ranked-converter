import Head from "next/head";
import type { GetServerSideProps } from "next";
import { getEditorial, type Editorial } from "../lib/editorial";
import { getRankPageContent, type RankPageContent } from "../lib/rank-reader";
import RankComparison, { type PreviewRank } from "../components/RankComparison";
import AtlasIntro from "../components/AtlasIntro";
import ArcaneAnomaly from "../components/LunarInstrument";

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
  return <>
    <Head>
      <title>Rank resonance · Rank Atlas</title>
      <meta name="description" content="Compare League of Legends and VALORANT ranks by the percentile range they share, inside an Arcane-inspired anomaly."/>
      <meta name="theme-color" content="#101018"/>
      <link rel="icon" type="image/svg+xml" href="/resonance.svg"/>
    </Head>
    <div id="top" className="atlas-page">
      <a className="skip-link" href="#converter">Skip to rank comparison</a>
      <header className="site-header">
        <div className="masthead shell">
          <a className="brand" href="#top" aria-label="Rank Atlas home">
            <img src="/resonance.svg" alt="" width={34} height={34}/>
            Rank Atlas
          </a>
          <nav className="site-nav" aria-label="Main navigation">
            <a href="#converter">Converter</a>
            <a href="#methodology">Method &amp; sources</a>
          </nav>
        </div>
      </header>
      <main>
        <section className="anomaly-hero" aria-labelledby="resonance-title">
          <div aria-hidden="true" className="hero-cavern" />
          <div className="hero-layout shell">
            <div className="hero-words">
              <p className="game-pair"><span>League of Legends</span><span aria-hidden="true" className="pair-line" /><span>Valorant</span></p>
              <h1 id="resonance-title">Rank <em>resonance.</em></h1>
              <p className="hero-lede">Find the division on the other ladder that shares your percentile range.</p>
              <div className="hero-actions">
                <a className="enter-converter" href="#converter">Compare ranks <span aria-hidden="true">↓</span></a>
                <AtlasIntro autoplay={!studioPreview}/>
              </div>
            </div>
            <figure className="hero-figure" aria-label="The anomaly, an iridescent core with light moving through its violet shell">
              <div className="hero-orbits" aria-hidden="true"><i/><i/></div>
              <div className="hero-orb"><ArcaneAnomaly/></div>
              <figcaption className="specimen-label">The anomaly</figcaption>
            </figure>
          </div>
        </section>
        <div className="comparison-stage shell">
          <RankComparison content={content} previewRank={previewRank} introduction={editorial.introduction} methodology={editorial.methodology}/>
        </div>
      </main>
      <footer className="site-footer shell">
        <div><span>Independent project by Stuart Molnar.</span><span>Unaffiliated with Riot Games.</span></div>
        <a href="#top">Back to top <span aria-hidden="true">↑</span></a>
      </footer>
    </div>
  </>;
}
