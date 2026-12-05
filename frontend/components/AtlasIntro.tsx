import { useEffect, useRef, useState } from "react";

export default function AtlasIntro({ autoplay = true }: { autoplay?: boolean }) {
  const replay = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const button = replay.current;
    const hero = button?.closest<HTMLElement>(".anomaly-hero");
    if (!hero || !button) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const events = new AbortController();
    const options = { signal: events.signal };
    let fallback = 0;
    let pending = autoplay;

    const finish = () => {
      window.clearTimeout(fallback);
      hero.removeAttribute("data-awakening");
    };

    const play = () => {
      pending = false;
      if (motion.matches || document.hidden) return;
      if (hero.hasAttribute("data-awakening")) {
        finish();
        // Apply the resting styles before replaying an in-flight awakening.
        void hero.offsetWidth;
      }
      hero.setAttribute("data-awakening", "");
      fallback = window.setTimeout(finish, 2100);
    };

    const playOnArrival = () => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (pending && !window.location.hash && window.scrollY <= 2 && nav?.type !== "back_forward") play();
    };

    const image = hero.querySelector<HTMLImageElement>(".arcane-anomaly img");
    if (autoplay && !motion.matches) {
      if (image && !image.complete) image.addEventListener("load", playOnArrival, { ...options, once: true });
      else playOnArrival();
    }

    button.addEventListener("click", play, options);
    hero.addEventListener("animationend", event => {
      if (event.animationName === "resonance-awaken-core") finish();
    }, options);
    motion.addEventListener("change", finish, options);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) finish();
    }, options);
    setReady(true);
    return () => {
      events.abort();
      finish();
    };
  }, [autoplay]);

  return (
    <button ref={replay} type="button" className="awakening-replay" disabled={!ready}>
      <svg viewBox="0 0 22 22" fill="none" aria-hidden="true" focusable="false">
        <path d="M5.1 6.2a7.6 7.6 0 1 1-1.5 6.2M5.2 2.8v3.8H1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9.2 7.8v6.4l4.9-3.2-4.9-3.2Z" fill="currentColor" />
      </svg>
      Replay awakening
    </button>
  );
}
