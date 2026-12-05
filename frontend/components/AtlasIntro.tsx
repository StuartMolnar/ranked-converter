import { AtlasMark } from "./Marks";

// Run as the server-rendered page is parsed, so the reveal doesn't wait for React
// to hydrate and then cover an already usable converter.
const startIntro = `(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || location.hash || window.scrollY || document.hidden) return;
  try {
    const replay = new URLSearchParams(location.search).get('intro') === 'replay';
    if (!replay && sessionStorage.getItem('rank-atlas:intro')) return;
  } catch { return; }

  const stage = document.querySelector('.atlas-intro');
  const map = document.querySelector('.hero .terrain-map');
  if (!stage || !map) return;
  const root = document.documentElement;
  const listeners = new AbortController();
  const options = {signal: listeners.signal};
  // Local development can inject styles after the initial HTML arrives.
  const layout = new ResizeObserver(start);
  let timeout = setTimeout(finish, 3000);
  function finish() {
    root.removeAttribute('data-atlas-intro');
    layout.disconnect();
    listeners.abort();
    clearTimeout(timeout);
  }
  function start() {
    const bounds = map.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    layout.disconnect();
    try { sessionStorage.setItem('rank-atlas:intro', 'seen'); }
    catch { finish(); return; }

    const width = root.clientWidth;
    const height = window.innerHeight;
    const hero = map.closest('.hero').getBoundingClientRect();
    const startWidth = Math.min(288, width * 0.56);
    root.style.setProperty('--atlas-map-width', bounds.width + 'px');
    root.style.setProperty('--atlas-start-scale', startWidth / bounds.width);
    root.style.setProperty('--atlas-caption-offset', (startWidth * 0.183 + 18) + 'px');
    root.style.setProperty('--atlas-travel-x', (bounds.left + bounds.width / 2 - width / 2) + 'px');
    root.style.setProperty('--atlas-travel-y', (bounds.top + bounds.height / 2 - height / 2) + 'px');
    root.style.setProperty('--atlas-crop-top', Math.max(0, hero.top) + 'px');
    root.style.setProperty('--atlas-crop-bottom', Math.max(0, height - hero.bottom) + 'px');
    clearTimeout(timeout);
    timeout = setTimeout(finish, 3900);
    root.setAttribute('data-atlas-intro', '');
  }
  stage.addEventListener('click', finish, options);
  stage.addEventListener('animationend', event => {
    if (event.animationName === 'atlas-intro-lifetime') finish();
  }, options);
  for (const event of ['keydown', 'focusin', 'wheel', 'scroll', 'resize', 'pagehide', 'hashchange']) {
    window.addEventListener(event, finish, {...options, passive: true});
  }
  document.addEventListener('visibilitychange', finish, options);
  motion.addEventListener('change', finish, options);
  layout.observe(map);
  start();
})();`;

export default function AtlasIntro() {
  return <>
    <div className="atlas-intro">
      <div className="atlas-intro__field" aria-hidden="true">
        <div className="atlas-intro__map"><span className="atlas-intro__ink" /></div>
      </div>
      <div className="atlas-intro__caption" aria-hidden="true"><AtlasMark size={19} />Rank Atlas</div>
      <button type="button" className="atlas-intro__skip">Skip intro</button>
    </div>
    <script dangerouslySetInnerHTML={{ __html: startIntro }} />
  </>;
}
