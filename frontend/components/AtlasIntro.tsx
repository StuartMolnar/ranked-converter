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
  stage.innerHTML = '<div class="arrival-camera" aria-hidden="true"><img class="arrival-orb" alt="" width="896" height="896"></div><button type="button" class="arrival-skip">Skip intro</button>';
  document.body.appendChild(stage);
  if (getComputedStyle(stage).position !== 'fixed') { stage.remove(); return; }

  const camera = stage.querySelector('.arrival-camera');
  const image = stage.querySelector('.arrival-orb');
  const events = new AbortController();
  const options = {signal: events.signal};
  const passive = {...options, passive: true};
  const entered = performance.now();
  const imageUrls = [];
  let timeout = setTimeout(finish, 1500);

  function finish() {
    clearTimeout(timeout);
    events.abort();
    stage.remove();
    for (const url of imageUrls) URL.revokeObjectURL(url);
  }

  function frameCamera() {
    // The clear mint aperture at (36%, 62%) contains a disc at least 15% of the image wide.
    // Project that disc beyond the viewport diagonal, including ultrawide and portrait screens.
    const side = camera.offsetWidth;
    if (!side) return;
    const diagonal = Math.hypot(stage.clientWidth, stage.clientHeight);
    stage.style.setProperty('--arrival-zoom', String(Math.max(25, 1.04 * diagonal / (.15 * side))));
  }

  stage.addEventListener('click', finish, options);
  stage.addEventListener('animationend', event => {
    if (event.target === stage && event.animationName === 'arrival-dissolve') finish();
  }, options);
  for (const event of ['keydown', 'focusin', 'wheel', 'touchmove', 'scroll', 'pagehide', 'popstate', 'hashchange']) {
    window.addEventListener(event, finish, passive);
  }
  window.addEventListener('resize', frameCamera, passive);
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); }, options);
  motion.addEventListener('change', finish, options);

  async function fetchImage(path, priority) {
    const response = await fetch(path, {signal: events.signal, priority});
    if (!response.ok) throw Error('Image unavailable');
    const blob = await response.blob();
    if (events.signal.aborted) return;
    const url = URL.createObjectURL(blob);
    imageUrls.push(url);
    return url;
  }

  async function load() {
    try {
      const entry = await fetchImage('/art/arcane-anomaly-entry.webp', 'high');
      if (!entry) return;
      image.src = entry;
      await image.decode();
      if (events.signal.aborted) return;
      frameCamera();
      clearTimeout(timeout);
      const hold = Math.max(430, 900 - (performance.now() - entered));
      stage.style.setProperty('--arrival-hold', hold + 'ms');
      stage.setAttribute('data-ready', '');
      timeout = setTimeout(finish, hold + 1950);
    } catch {
      if (!events.signal.aborted) finish();
      return;
    }

    // Decode the larger surface off-screen: the entry image and camera keep
    // playing if the network is slow or the higher-resolution request fails.
    try {
      const full = await fetchImage('/art/arcane-anomaly.webp', 'auto');
      if (!full) return;
      const detail = new Image();
      detail.src = full;
      await detail.decode();
      if (!events.signal.aborted) image.src = full;
    } catch {}
  }
  load();
})();`;

export default function AtlasIntro() {
  return <script dangerouslySetInnerHTML={{ __html: enterAnomaly }} />;
}
