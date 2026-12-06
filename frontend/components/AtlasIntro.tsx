import { AtlasMark } from "./Marks";

// Run as the server-rendered page is parsed, so the reveal doesn't wait for React
// to hydrate and then cover an already usable converter.
const startIntro = `(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  if (motion.matches || location.hash || window.scrollY || navigation?.type === 'back_forward') return;

  const stage = document.querySelector('.atlas-intro');
  const instrument = document.querySelector('.terrain-scene .lunar-orbit');
  if (!stage || !instrument) return;
  const root = document.documentElement;
  const listeners = new AbortController();
  const options = {signal: listeners.signal};
  // The dev server can inject CSS after the initial HTML arrives.
  const layout = new ResizeObserver(start);
  let timeout;
  function finish() {
    root.removeAttribute('data-atlas-intro');
    layout.disconnect();
    listeners.abort();
    clearTimeout(timeout);
  }
  function start() {
    if (listeners.signal.aborted || root.hasAttribute('data-atlas-intro') || document.hidden) return;
    const bounds = instrument.getBoundingClientRect();
    if (!bounds.width || !bounds.height || getComputedStyle(stage).display !== 'none') return;
    layout.disconnect();
    const width = root.clientWidth;
    const height = window.innerHeight;
    const medallionWidth = Math.min(110, Math.max(86, width * .14));
    const scale = medallionWidth / bounds.width;
    root.style.setProperty('--atlas-start-scale', scale);
    root.style.setProperty('--atlas-start-x', (width / 2 - bounds.left - bounds.width / 2) + 'px');
    root.style.setProperty('--atlas-start-y', (height / 2 - bounds.top - bounds.height / 2) + 'px');
    root.style.setProperty('--atlas-caption-offset', (bounds.height * scale / 2 + 18) + 'px');
    root.setAttribute('data-atlas-intro', '');
    timeout = setTimeout(finish, 3400);
  }
  stage.addEventListener('click', finish, options);
  stage.addEventListener('animationend', event => {
    if (event.animationName === 'atlas-intro-lifetime') finish();
  }, options);
  for (const event of ['keydown', 'focusin', 'wheel', 'scroll', 'resize', 'pagehide', 'hashchange']) {
    window.addEventListener(event, finish, {...options, passive: true});
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) start();
    else if (root.hasAttribute('data-atlas-intro')) finish();
  }, options);
  motion.addEventListener('change', finish, options);
  layout.observe(instrument);
  start();
})();`;

export default function AtlasIntro() {
  return <>
    <div className="atlas-intro">
      <div className="atlas-intro__caption" aria-hidden="true"><AtlasMark size={19} />Rank Atlas</div>
      <button type="button" className="atlas-intro__skip">Skip intro</button>
    </div>
    <script dangerouslySetInnerHTML={{ __html: startIntro }} />
  </>;
}
