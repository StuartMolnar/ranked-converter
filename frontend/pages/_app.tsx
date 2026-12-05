import type { AppProps } from "next/app";
import AtlasIntro from "../components/AtlasIntro";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/dm-sans/wght.css";
import "../styles/globals.css";
import "../styles/horizon-field.css";
import "../styles/lunar-instrument.css";

export default function App({ Component, pageProps, router }: AppProps) {
  return <>
    <Component {...pageProps} />
    {router.pathname === "/" && <AtlasIntro />}
  </>;
}
