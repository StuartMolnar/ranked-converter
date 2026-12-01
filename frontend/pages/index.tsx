import Head from "next/head";
import type { GetServerSideProps } from "next";
import { getEditorial, type Editorial } from "../lib/editorial";
import { datasets } from "../lib/datasets";
import RankComparison, { gameIds } from "../components/RankComparison";
import { AtlasMark, Icon } from "../components/Marks";

interface HomeProps {
  editorial: Editorial;
}

export const getServerSideProps: GetServerSideProps<HomeProps> = async ({ res }) => {
  res.setHeader("Cache-Control", "private, no-store");
  return { props: { editorial: await getEditorial() } };
};

function Brand() {
  return <a className="brand inline-flex items-center gap-2.5" href="#top" aria-label="Rank Atlas home"><AtlasMark/><span>Rank Atlas</span></a>;
}

export default function Home({ editorial }: HomeProps) {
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
        <RankComparison/>
        <div className="details-grid grid md:grid-cols-2">
          <section id="methodology" className="info-section scroll-mt-5" aria-labelledby="method-title">
            <h2 id="method-title" className="heading-md flex items-center gap-3"><span className="section-icon"><Icon name="compass"/></span>Methodology</h2>
            <p>{editorial.methodology}</p>
            <p>The converter takes the midpoint of your division’s percentile range and finds the division containing that point on the other ladder. Your own position within a division can vary.</p>
            <p>Use the match to compare ladder standing. It cannot predict how you will perform in another game.</p>
          </section>
          <section id="sources" className="info-section scroll-mt-5" aria-labelledby="sources-title">
            <h2 id="sources-title" className="heading-md flex items-center gap-3"><span className="section-icon"><Icon name="source"/></span>Data sources</h2>
            <ul className="source-list">
              {gameIds.map((id) => {
                const { name, sourceUrl, sourceName, period, scope } = datasets[id];
                return <li key={id}>
                  <a href={sourceUrl} className="source-item">
                    <span className="block"><strong>{name}</strong><span className="source-meta block">{scope} · {period}</span></span>
                    <span className="source-site inline-flex items-center gap-1.5">{sourceName}<Icon name="external" size={14}/></span>
                  </a>
                </li>;
              })}
            </ul>
            <p className="source-note">Both distributions are archived snapshots. Percentages are normalized to account for publisher rounding.</p>
          </section>
        </div>
      </div>
    </main>
    <footer><div className="shell flex flex-wrap items-center justify-between gap-3"><Brand/><p>Independent project by Stuart Molnar. Unaffiliated with Riot Games.</p></div></footer>
  </>;
}
