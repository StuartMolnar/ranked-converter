// Orthographic turntable: the camera and light stay fixed as the painted shell
// turns about an inclined axis. All sphere intersections are precomputed.
const TAU = 2 * Math.PI;
const CENTER_X = 0.5;
const CENTER_Y = 0.49;
const RADIUS = 0.397;
const TILT = 13 * Math.PI / 180;
const COS_TILT = Math.cos(TILT);
const SIN_TILT = Math.sin(TILT);
const MAP_WIDTH = 512;
const MAP_HEIGHT = 256;

function surfaceCanvas(width, height) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  return surface;
}

function light(x, y, z) {
  return 0.77 + 0.14 * z + 0.18 * Math.max(0, -0.44 * x - 0.38 * y + 0.81 * z);
}

function preparePaint(image) {
  const size = Math.min(384, image.naturalWidth);
  const rim = surfaceCanvas(size, size);
  const ctx = rim.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size);
  const input = pixels.data;
  const paint = new Uint8ClampedArray(MAP_WIDTH * MAP_HEIGHT * 3);
  // Each longitude is painted from its nearest view. The front gets the
  // unaltered image; the other two views use local, rotated projections, so
  // side apertures retain their volume instead of stretching at a tangent.
  const angles = [0, TAU / 3, -TAU / 3];
  const rolls = [0, 0.98, -1.17];
  const blendWidth = 14 * Math.PI / 180;
  const meridians = Array.from({ length: MAP_WIDTH }, (_, i) => {
    const longitude = (i / MAP_WIDTH - 0.5) * TAU;
    const views = angles.map((angle, index) => {
      const offset = Math.atan2(Math.sin(longitude - angle), Math.cos(longitude - angle));
      return { index, offset, dx: Math.sin(offset) };
    }).sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset));
    const distance = Math.abs(views[1].offset) - Math.abs(views[0].offset);
    const t = Math.max(0, 1 - distance / blendWidth);
    return { primary: views[0], neighbor: views[1], blend: 0.5 * t * t * (3 - 2 * t) };
  });
  const sampled = new Float32Array(3);
  const adjacent = new Float32Array(3);

  for (let row = 0; row < MAP_HEIGHT; row++) {
    const latitude = (row / (MAP_HEIGHT - 1) - 0.5) * Math.PI;
    const pole = Math.sin(latitude);
    const equator = Math.cos(latitude);
    const views = rolls.map((roll, index) => {
      // All three projections converge to the same paint at the poles.
      const twist = TILT + roll * equator;
      return { cos: Math.cos(twist), sin: Math.sin(twist), scale: 1 - (index ? 0.12 * equator : 0) };
    });

    function read(view, out) {
      const basis = views[view.index];
      const horizontal = view.dx * equator;
      const u = basis.scale * (basis.cos * horizontal - basis.sin * pole);
      const v = basis.scale * (basis.sin * horizontal + basis.cos * pole);
      const sx = (CENTER_X + u * RADIUS) * size - 0.5;
      const sy = (CENTER_Y + v * RADIUS) * size - 0.5;
      const ix = Math.floor(sx), iy = Math.floor(sy);
      const fx = sx - ix, fy = sy - iy;
      const sample = (iy * size + ix) * 4;
      const unlight = 1 / light(u, v, Math.sqrt(Math.max(0, 1 - u * u - v * v)));
      for (let c = 0; c < 3; c++) {
        const a = input[sample + c];
        const b = input[sample + size * 4 + c];
        const upper = a + (input[sample + 4 + c] - a) * fx;
        const lower = b + (input[sample + size * 4 + 4 + c] - b) * fx;
        out[c] = (upper + (lower - upper) * fy) * unlight;
      }
    }

    for (let col = 0; col < MAP_WIDTH; col++) {
      const { primary, neighbor, blend } = meridians[col];
      read(primary, sampled);
      if (blend) read(neighbor, adjacent);
      const dest = (row * MAP_WIDTH + col) * 3;
      for (let c = 0; c < 3; c++) paint[dest + c] = sampled[c] + (adjacent[c] - sampled[c]) * blend;
    }
  }

  // The artwork outside the spherical body is the translucent, perforated
  // membrane. Keep its real alpha and let the two fin planes turn edge-on.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - CENTER_X;
      const dy = (y + 0.5) / size - CENTER_Y;
      if (dx * dx + dy * dy < (RADIUS - 0.012) ** 2) input[(y * size + x) * 4 + 3] = 0;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return { paint, rim };
}

function prepareSphere(size) {
  const surface = surfaceCanvas(size, size);
  const ctx = surface.getContext("2d", { willReadFrequently: true });
  const frame = ctx.createImageData(size, size);
  const u = new Float32Array(size * size);
  const v = new Uint16Array(size * size);
  const shade = new Float32Array(size * size);
  const spans = [];
  const radius = size * RADIUS;
  const cx = size * CENTER_X, cy = size * CENTER_Y;
  for (let row = 0; row < size; row++) {
    const dy = (row + 0.5 - cy) / radius;
    const reach = (1 + 0.5 / radius) ** 2 - dy * dy;
    if (reach <= 0) continue;
    const half = Math.sqrt(reach) * radius;
    const left = Math.max(0, Math.ceil(cx - half - 0.5));
    const right = Math.min(size, Math.floor(cx + half - 0.5) + 1);
    const start = row * size + left, end = row * size + right;
    spans.push([start, end]);
    for (let i = start; i < end; i++) {
      const dx = (i % size + 0.5 - cx) / radius;
      const d2 = dx * dx + dy * dy;
      const z = Math.sqrt(Math.max(0, 1 - d2));
      const horizontal = COS_TILT * dx + SIN_TILT * dy;
      const pole = Math.max(-1, Math.min(1, -SIN_TILT * dx + COS_TILT * dy));
      u[i] = (Math.atan2(horizontal, z) / TAU + 0.5) * MAP_WIDTH;
      v[i] = Math.round((Math.asin(pole) / Math.PI + 0.5) * (MAP_HEIGHT - 1));
      shade[i] = light(dx, dy, z);
      frame.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(d2)) * radius + 0.5));
    }
  }
  return { surface, ctx, frame, u, v, shade, spans };
}

function drawFins(ctx, rim, size, turn, twist, radiusScale) {
  const squeeze = Math.cos(turn);
  if (Math.abs(squeeze) < 0.012) return;
  const a = Math.cos(twist - TILT), b = Math.sin(twist - TILT);
  // Project vectors on the fin plane into the fixed screen axes.
  ctx.setTransform(
    (COS_TILT * squeeze * a - SIN_TILT * b) * radiusScale,
    (SIN_TILT * squeeze * a + COS_TILT * b) * radiusScale,
    (-COS_TILT * squeeze * b - SIN_TILT * a) * radiusScale,
    (-SIN_TILT * squeeze * b + COS_TILT * a) * radiusScale,
    size * CENTER_X, size * CENTER_Y,
  );
  ctx.drawImage(rim, -size * CENTER_X, -size * CENTER_Y, size, size);
}

/**
 * Create a browser-only renderer for a decoded core image. Caller owns the
 * animation clock; draw(angleRadians) is periodic and starts on the painted front.
 * No graphics driver, animation loop, network request or listener is required.
 */
export function createCoreTurntable(canvas, image) {
  if (!image.naturalWidth) throw new Error("The core image must be decoded");
  const size = Math.min(288, Math.max(144, Math.round(
    (canvas.clientWidth || 144) * Math.min(window.devicePixelRatio || 1, 2),
  )));
  canvas.width = size;
  canvas.height = size;
  // Paint both layers in software. The globe changes in CPU memory every frame.
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D unavailable");
  const { paint, rim } = preparePaint(image);
  const { surface, ctx: globe, frame, u, v, shade, spans } = prepareSphere(size);
  const pixels = frame.data;
  const mask = MAP_WIDTH - 1;

  return function draw(angleRadians) {
    const shift = (angleRadians % TAU) * MAP_WIDTH / TAU;
    for (const [start, end] of spans) {
      for (let i = start; i < end; i++) {
        const longitude = u[i] - shift;
        const col = Math.floor(longitude);
        const mix = longitude - col;
        const row = v[i] * MAP_WIDTH;
        const a = (row + (col & mask)) * 3;
        const b = (row + ((col + 1) & mask)) * 3;
        const level = shade[i], dst = i * 4;
        pixels[dst] = (paint[a] + (paint[b] - paint[a]) * mix) * level;
        pixels[dst + 1] = (paint[a + 1] + (paint[b + 1] - paint[a + 1]) * mix) * level;
        pixels[dst + 2] = (paint[a + 2] + (paint[b + 2] - paint[a + 2]) * mix) * level;
      }
    }
    globe.putImageData(frame, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawFins(ctx, rim, size, angleRadians + Math.PI / 2, -0.8, 0.98);
    drawFins(ctx, rim, size, angleRadians, 0, 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(surface, 0, 0);
  };
}
