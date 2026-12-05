// Run during HTML parsing so an eligible arrival paints over the first page frame.
// The temporary stage lives outside the React root and is discarded after playback.
const enterAnomaly = `(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const nav = performance.getEntriesByType('navigation')[0];
  if (!motion.matches || location.hash || scrollY || document.hidden || nav?.type === 'back_forward') return;
  if (document.querySelector('.anomaly-arrival')) return;

  const stage = document.createElement('div');
  stage.className = 'anomaly-arrival';
  stage.setAttribute('role', 'region');
  stage.setAttribute('aria-label', 'Opening animation');
  stage.innerHTML = '<div class="arrival-core" aria-hidden="true"><img class="arrival-orb" alt="" width="144" height="144"></div><button type="button" class="arrival-skip">Skip intro</button>';
  document.body.appendChild(stage);
  if (getComputedStyle(stage).position !== 'fixed') { stage.remove(); return; }

  const image = stage.querySelector('.arrival-orb');
  const events = new AbortController();
  const options = {signal: events.signal};
  const passive = {...options, passive: true};
  let imageUrl;
  let timeout = setTimeout(finish, 1500);

  function finish() {
    clearTimeout(timeout);
    events.abort();
    stage.remove();
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  }

  stage.addEventListener('click', finish, options);
  stage.addEventListener('animationend', event => {
    if (event.target === stage && event.animationName === 'arrival-reveal') finish();
  }, options);
  for (const event of ['keydown', 'focusin', 'wheel', 'touchmove', 'scroll', 'pagehide', 'popstate', 'hashchange']) {
    window.addEventListener(event, finish, passive);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); }, options);
  motion.addEventListener('change', finish, options);

  async function play() {
    try {
      const art = devicePixelRatio > 1 ? '/art/arcane-anomaly-spin.webp' : '/art/arcane-anomaly-entry.webp';
      const response = await fetch(art, {signal: events.signal, priority: 'high'});
      if (!response.ok) throw Error('Image unavailable');
      const blob = await response.blob();
      if (events.signal.aborted) return;
      imageUrl = URL.createObjectURL(blob);
      image.src = imageUrl;
      await image.decode();
      if (events.signal.aborted) return;
      clearTimeout(timeout);
      stage.setAttribute('data-ready', '');
      timeout = setTimeout(finish, 2000);
    } catch {
      if (!events.signal.aborted) finish();
    }
  }
  play();
})();`;

export default function AtlasIntro() {
  return <script dangerouslySetInnerHTML={{ __html: enterAnomaly }} />;
}
