import { AtlasMark } from "./Marks";

// Run as the server-rendered page is parsed, so the reveal doesn't wait for React
// to hydrate and then cover an already usable converter.
const startIntro = `(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  if (motion.matches || location.hash || window.scrollY || navigation?.type === 'back_forward') return;

  const stage = document.querySelector('.atlas-intro');
  const map = document.querySelector('.terrain-scene img.terrain-map');
  if (!stage || !map) return;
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
  function playWhenReady() {
    if (root.getAttribute('data-atlas-intro') !== 'pending' || !map.complete) return;
    if (!map.naturalWidth) { finish(); return; }
    clearTimeout(timeout);
    root.setAttribute('data-atlas-intro', '');
    timeout = setTimeout(finish, 3900);
  }
  function start() {
    if (listeners.signal.aborted || root.hasAttribute('data-atlas-intro') || document.hidden) return;
    const bounds = map.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    layout.disconnect();
    const width = root.clientWidth;
    const height = window.innerHeight;
    // Preserve the original contour drawing's proportions before it unfolds across the canvas.
    const startWidth = Math.min(288, width * .56, height * .32 / .366);
    const startHeight = startWidth * .366;
    root.style.setProperty('--atlas-start-scale', startWidth / bounds.width);
    root.style.setProperty('--atlas-start-scale-y', startHeight / bounds.height);
    root.style.setProperty('--atlas-start-x', (width / 2 - bounds.left - bounds.width / 2) + 'px');
    root.style.setProperty('--atlas-start-y', (height / 2 - bounds.top - bounds.height / 2) + 'px');
    root.style.setProperty('--atlas-caption-offset', (startHeight / 2 + 18) + 'px');
    root.setAttribute('data-atlas-intro', 'pending');
    timeout = setTimeout(finish, 1500);
    playWhenReady();
  }
  map.addEventListener('load', playWhenReady, options);
  map.addEventListener('error', finish, options);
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
  layout.observe(map);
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
