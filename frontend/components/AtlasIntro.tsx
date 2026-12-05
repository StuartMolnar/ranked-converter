// Run during HTML parsing so an eligible arrival paints over the first page frame.
// The temporary stage lives outside the React root and is discarded after playback.
const enterAnomaly = `(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const nav = performance.getEntriesByType('navigation')[0];
  if (!motion.matches || location.hash || scrollY || document.hidden || nav?.type === 'back_forward') return;
  if (document.querySelector('.anomaly-arrival')) return;

  const stage = document.createElement('div');
  stage.className = 'anomaly-arrival';
  stage.setAttribute('aria-hidden', 'true');
  stage.innerHTML = '<div class="arrival-core"><canvas class="arrival-orb"></canvas></div>';
  document.body.appendChild(stage);
  if (getComputedStyle(stage).position !== 'fixed') { stage.remove(); return; }

  const canvas = stage.querySelector('.arrival-orb');
  const events = new AbortController();
  const options = {signal: events.signal};
  const passive = {...options, passive: true};
  let imageUrl;
  let frame;
  let timeout = setTimeout(finish, 1500);

  function finish() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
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

  function turn(draw) {
    const duration = 1100;
    const windUp = 0.18;
    const backAngle = -Math.PI / 15;
    const smooth = t => t * t * (3 - 2 * t);
    const start = performance.now();
    stage.style.setProperty('--turn-time', duration + 'ms');
    stage.setAttribute('data-ready', '');
    function tick(now) {
      if (events.signal.aborted) return;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const angle = t < windUp ? backAngle * smooth(t / windUp)
        : backAngle + (2 * Math.PI - backAngle) * smooth((t - windUp) / (1 - windUp));
      draw(angle);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  async function play() {
    try {
      const art = devicePixelRatio > 1 ? '/art/arcane-anomaly-spin.webp' : '/art/arcane-anomaly-entry.webp';
      const [module, response] = await Promise.all([
        import('/intro/core-turntable.js'),
        fetch(art, {signal: events.signal, priority: 'high'}),
      ]);
      if (!response.ok) throw Error('Image unavailable');
      const blob = await response.blob();
      if (events.signal.aborted) return;
      imageUrl = URL.createObjectURL(blob);
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      if (events.signal.aborted) return;
      const draw = module.createCoreTurntable(canvas, image);
      draw(0);
      clearTimeout(timeout);
      turn(draw);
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
