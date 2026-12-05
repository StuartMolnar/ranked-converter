import { useEffect, useRef } from "react";

const SIZE = 288;
const PIXELS = SIZE * SIZE;
const TAU = Math.PI * 2;

// The dither is anchored to the rock so it stays still as the light moves.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeSurface() {
  const random = seededRandom(47);
  const noise = Float32Array.from({ length: 64 * 64 }, random);
  function grain(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    const sx = u * u * (3 - 2 * u), sy = v * v * (3 - 2 * v);
    const ix = i & 63, nx = (i + 1) & 63;
    const iy = (j & 63) * 64, ny = ((j + 1) & 63) * 64;
    return (noise[iy + ix] * (1 - sx) + noise[iy + nx] * sx) * (1 - sy)
      + (noise[ny + ix] * (1 - sx) + noise[ny + nx] * sx) * sy;
  }

  const normals = new Float32Array(PIXELS * 3);
  const elevations = new Float32Array(PIXELS);
  const rock = new Float32Array(PIXELS);
  const dither = new Float32Array(PIXELS);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const nx = (2 * x + 1) / SIZE - 1, ny = (2 * y + 1) / SIZE - 1;
      const z2 = 1 - nx * nx - ny * ny;
      if (z2 <= 0) continue;
      const nz = Math.sqrt(z2);
      normals[i * 3] = nx;
      normals[i * 3 + 1] = ny;
      normals[i * 3 + 2] = nz;
      dither[i] = BAYER[(x & 3) + (y & 3) * 4] / 16;
      const u = Math.atan2(nx, nz), v = Math.asin(ny);
      const hills = grain(6 * u + 11, 6 * v + 17);
      const basalt = grain(2.3 * u + hills + 6, 2.3 * v + hills + 12);
      const dust = grain(57 * u, 57 * v);
      rock[i] = .48 + .48 * basalt + .12 * hills + .14 * dust;
      elevations[i] = .016 * hills + .002 * grain(24 * u, 24 * v);
    }
  }

  function crater(cx: number, cy: number, radius: number) {
    const cz = Math.sqrt(1 - cx * cx - cy * cy);
    const reach = radius * 1.32;
    const toPixel = (n: number) => Math.max(0, Math.min(SIZE - 1, Math.floor((n + 1) * SIZE / 2)));
    const left = toPixel(cx - reach), right = toPixel(cx + reach);
    const top = toPixel(cy - reach), bottom = toPixel(cy + reach);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const i = y * SIZE + x, p = i * 3;
        if (!rock[i]) continue;
        const distance = Math.hypot(normals[p] - cx, normals[p + 1] - cy, normals[p + 2] - cz) / radius;
        if (distance >= 1.32) continue;
        const rim = Math.exp(-((distance - .9) ** 2) * 57);
        const bowl = Math.max(0, 1 - distance * distance);
        elevations[i] += radius * (.072 * rim - .16 * bowl);
        rock[i] += .095 * rim - .075 * bowl;
      }
    }
  }

  crater(-.31, -.31, .27);
  crater(.25, -.49, .20);
  crater(-.46, .28, .145);
  crater(.16, .51, .105);
  for (let i = 0; i < 215; i++) {
    const angle = random() * TAU, r = Math.sqrt(random()) * .995;
    crater(r * Math.cos(angle), r * Math.sin(angle), .008 + .105 * random() ** 3);
  }

  // Perturb the sphere normals by the local slope of the crater field.
  for (let i = SIZE; i < PIXELS - SIZE; i++) {
    if (!rock[i] || !rock[i - SIZE] || !rock[i + SIZE] || !rock[i - 1] || !rock[i + 1]) continue;
    const p = i * 3, z = normals[p + 2];
    const x = normals[p] - (elevations[i + 1] - elevations[i - 1]) * SIZE * z / 4;
    const y = normals[p + 1] - (elevations[i + SIZE] - elevations[i - SIZE]) * SIZE * z / 4;
    const length = Math.hypot(x, y, z);
    normals[p] = x / length;
    normals[p + 1] = y / length;
    normals[p + 2] = z / length;
  }
  return { normals, rock, dither };
}

export default function LunarInstrument() {
  const moon = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = moon.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { normals, rock, dither } = makeSurface();
    const frame = ctx.createImageData(SIZE, SIZE);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let interval: number | undefined;
    let phase = 0;

    const paint = () => {
      const angle = -1.05 + .22 * Math.sin(phase);
      const lx = .90 * Math.sin(angle), ly = -.436, lz = .90 * Math.cos(angle);
      for (let i = 0; i < PIXELS; i++) {
        if (!rock[i]) continue;
        const n = i * 3, p = i * 4;
        const light = Math.max(0, normals[n] * lx + normals[n + 1] * ly + normals[n + 2] * lz);
        const value = Math.min(1, Math.floor((.05 + 1.13 * light) * rock[i] * 14 + dither[i]) / 14);
        frame.data[p] = 37 + 210 * value;
        frame.data[p + 1] = 34 + 191 * value;
        frame.data[p + 2] = 32 + 159 * value;
        frame.data[p + 3] = 255;
      }
      ctx.putImageData(frame, 0, 0);
    };

    const synchronize = () => {
      window.clearInterval(interval);
      if (document.hidden) return;
      paint();
      canvas.dataset.painted = "true";
      if (!reduced.matches) {
        interval = window.setInterval(() => {
          phase += .012;
          paint();
        }, 160);
      }
    };
    synchronize();
    document.addEventListener("visibilitychange", synchronize);
    reduced.addEventListener("change", synchronize);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", synchronize);
      reduced.removeEventListener("change", synchronize);
    };
  }, []);

  return (
    <div className="lunar-instrument" aria-hidden="true">
      <div className="lunar-case">
        <div className="lunar-pivot" />
        <div className="lunar-bezel">
          <div className="lunar-dial">
            <div className="lunar-throat">
              <div className="lunar-aperture">
                <div className="lunar-surface"><canvas ref={moon} width={SIZE} height={SIZE} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
