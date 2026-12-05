import type { AppProps } from "next/app";
import AtlasIntro from "../components/AtlasIntro";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource-variable/dm-sans/wght.css";
import "../styles/globals.css";

export default function App({ Component, pageProps, router }: AppProps) {
  return <>
    <Component {...pageProps} />
    {router.pathname === "/" && <AtlasIntro />}
  </>;
}
