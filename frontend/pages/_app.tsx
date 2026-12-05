import type { AppProps } from "next/app";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/dm-sans/wght.css";
import "../styles/globals.css";
import "../styles/lunar-instrument.css";
import "../styles/resonance-comparison.css";
import "../styles/resonance-motion.css";

export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
