import Head from "next/head";
import type { GetServerSideProps } from "next";
import { getEditorial, type Editorial } from "../lib/editorial";
import { getRankPageContent, type RankPageContent } from "../lib/rank-reader";
import RankComparison, { type PreviewRank } from "../components/RankComparison";
import { AtlasMark, Icon } from "../components/Marks";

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

function Brand() {
  return <a className="brand inline-flex items-center gap-2.5" href="#top" aria-label="Rank Atlas home"><AtlasMark/><span>Rank Atlas</span></a>;
}

export default function Home({ editorial, content, previewRank }: HomeProps) {
  return <>
    <Head>
      <title>Rank Atlas — League of Legends and Valorant rank converter</title>
      <meta name="description" content="Compare League of Legends and Valorant ranks by percentile using documented ranked distributions."/>
      <meta name="theme-color" content="#101216"/>
      <link rel="icon" type="image/svg+xml" href="/atlas.svg"/>
    </Head>
    <a className="skip-link" href="#converter">Skip to rank converter</a>
    <header id="top" className="site-header">
      <div className="shell flex items-center justify-between gap-4">
        <Brand/>
        <nav className="flex items-center" aria-label="Primary navigation">
          <a className="primary-nav" href="#converter">Converter</a>
          <a href="#methodology">Methodology</a>
          <a href="#sources">Data sources</a>
        </nav>
      </div>
    </header>
    <main>
      <div className="hero">
        <div className="hero-grid" aria-hidden="true"/>
        <div className="terrain-scene" aria-hidden="true">
          <div className="terrain-rings"/>
          <div className="terrain-map"/>
          <i className="registration-mark registration-one"/><i className="registration-mark registration-two"/>
        </div>
        <div className="hero-shade" aria-hidden="true"/>
        <div className="shell hero-inner relative">
          <p className="game-pair flex items-center gap-2.5"><span aria-hidden="true" className="pair-rule"/>League of Legends <span className="pair-cross" aria-hidden="true">×</span><span className="sr-only">and </span>Valorant</p>
          <h1>Rank converter<span aria-hidden="true">.</span></h1>
          <p className="hero-intro">{editorial.introduction}</p>
        </div>
      </div>
      <div className="shell main-shell">
        <RankComparison content={content} previewRank={previewRank}/>
        <div className="details-grid grid md:grid-cols-2">
          <section id="methodology" className="info-section scroll-mt-5" aria-labelledby="method-title">
            <h2 id="method-title" className="heading-md flex items-center gap-3"><span className="section-icon"><Icon name="compass"/></span>Methodology</h2>
            <p>{editorial.methodology}</p>
            <p>The converter takes the midpoint of your division’s percentile range and finds the division containing that point on the other ladder. Your own position within a division can vary.</p>
            <p>Use the match to compare ladder standing. It cannot predict how you will perform in another game.</p>
          </section>
          {content.faqs.length > 0 && <section className="info-section" aria-labelledby="faq-title">
            <h2 id="faq-title" className="heading-md">Frequently asked questions</h2>
            {content.faqs.map(({question, answer}, index) => <details className="faq-item" key={index}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>)}
          </section>}
        </div>
      </div>
    </main>
    <footer><div className="shell flex flex-wrap items-center justify-between gap-3"><Brand/><p>Independent project by Stuart Molnar. Unaffiliated with Riot Games.</p></div></footer>
  </>;
}
