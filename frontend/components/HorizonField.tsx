import { useEffect, useRef } from "react";

// A single triangle covers the viewport. Both ridges and all their contours
// come from the same height functions, so the etching follows the moving surface.
const vertexSource = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 resolution;
uniform float phase;

float bayer2(vec2 pixel) {
  vec2 p = mod(floor(pixel), 2.0);
  return mod(2.0 * p.x + 3.0 * p.y, 4.0);
}

float contour(float depth, float x, float density) {
  float root = sqrt(max(depth, 0.0) + 0.016);
  float travel = root - sqrt(0.016);
  float shoulder = smoothstep(0.0, 0.13, depth);
  float trace = travel * density + shoulder * (0.63 * sin(5.4 * x + 7.0 * travel)
                                            + 0.26 * cos(10.5 * x - 9.0 * travel));
  float distance = abs(fract(trace + 0.5) - 0.5);
  float pixel = min(0.35, density / (2.0 * root * resolution.y));
  return 1.0 - smoothstep(0.0, max(0.017, pixel), distance);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  float y = 1.0 - uv.y;
  float x = (uv.x - 0.5) * clamp(resolution.x / resolution.y, 0.94, 2.4);
  float copperLight = 0.5 + 0.5 * sin(phase);
  float rear = 0.60 + 0.057 * sin(3.8 * x + 0.45) - 0.034 * cos(6.3 * x - 0.5)
              + 0.010 * sin(2.6 * x + phase);
  float front = 0.76 - 0.061 * cos(4.5 * x - 1.1) + 0.034 * sin(6.1 * x + 0.2)
               + 0.008 * sin(3.7 * x - phase);

  vec3 sky = mix(vec3(0.087, 0.085, 0.077), vec3(0.15, 0.123, 0.107), y);
  float haze = exp(-abs(y - rear) * 6.6);
  float sideLight = 0.33 + 0.67 * smoothstep(-0.4, 1.0, x + 0.11 * copperLight);
  sky += vec3(0.22, 0.101, 0.047) * haze * sideLight;

  float distanceRear = y - rear;
  float distanceFront = y - front;
  float rimWidth = 1.6 / resolution.y;
  float rearInk = contour(distanceRear, x, 42.0);
  vec3 rearBase = mix(vec3(0.206, 0.157, 0.128), vec3(0.34, 0.219, 0.159), sideLight);
  rearBase *= 1.0 - 0.38 * smoothstep(0.02, 0.25, distanceRear);
  rearBase += vec3(0.31, 0.205, 0.123) * rearInk * (0.48 + 0.30 * sideLight);
  vec3 color = mix(sky, rearBase, smoothstep(-rimWidth, rimWidth, distanceRear));
  color += vec3(0.23, 0.17, 0.104) * (1.0 - smoothstep(0.0, rimWidth * 1.7, abs(distanceRear)));

  float frontInk = contour(distanceFront, x * 1.08 + 0.6, 60.0);
  float grazing = 0.5 + 0.5 * cos(3.4 * x - 0.55 + 0.25 * sin(phase));
  vec3 frontBase = mix(vec3(0.119, 0.109, 0.099), vec3(0.192, 0.14, 0.113), grazing);
  float fade = 1.0 - 0.62 * smoothstep(0.04, 0.32, distanceFront);
  frontBase += vec3(0.38, 0.266, 0.155) * frontInk * (0.48 + 0.46 * grazing) * fade;
  color = mix(color, frontBase, smoothstep(-rimWidth, rimWidth, distanceFront));
  color += vec3(0.25, 0.16, 0.08) * (1.0 - smoothstep(0.0, rimWidth * 1.4, abs(distanceFront)));

  // A fixed ordered screen preserves the printed texture through a moving light.
  float screen = (4.0 * bayer2(gl_FragCoord.xy) + bayer2(gl_FragCoord.xy * 0.5) + 0.5) / 16.0;
  color += (screen - 0.5) * 0.014;
  gl_FragColor = vec4(color, 1.0);
}`;

function createPipeline(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  if (!program || !buffer) {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }
  const attach = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };
  attach(gl.VERTEX_SHADER, vertexSource);
  attach(gl.FRAGMENT_SHADER, fragmentSource);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  return {
    program, buffer,
    resolution: gl.getUniformLocation(program, "resolution"),
    phase: gl.getUniformLocation(program, "phase"),
  };
}

export default function HorizonField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power",
    });
    if (!gl) return;
    let pipeline = createPipeline(gl);
    if (!pipeline) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let previousTime = 0;
    let elapsed = 0;
    const draw = () => {
      window.clearTimeout(timer);
      if (!pipeline || document.hidden) {
        previousTime = 0;
        return;
      }
      const now = performance.now();
      if (previousTime && !reducedMotion.matches) elapsed += Math.min(180, now - previousTime);
      previousTime = now;
      gl.uniform2f(pipeline.resolution, canvas.width, canvas.height);
      gl.uniform1f(pipeline.phase, (elapsed % 38000) / 38000 * Math.PI * 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.ready = "true";
      if (!reducedMotion.matches) timer = window.setTimeout(draw, 80);
    };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height || !pipeline) return;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1200000 / (width * height)));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      window.clearTimeout(timer);
      previousTime = 0;
      pipeline = null;
      delete canvas.dataset.ready;
    };
    const restore = () => {
      pipeline = createPipeline(gl);
      resize();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restore);
    document.addEventListener("visibilitychange", draw);
    reducedMotion.addEventListener("change", draw);
    resize();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", draw);
      reducedMotion.removeEventListener("change", draw);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restore);
      delete canvas.dataset.ready;
      if (pipeline) {
        gl.deleteBuffer(pipeline.buffer);
        gl.deleteProgram(pipeline.program);
      }
    };
  }, []);
  return <div className="horizon-field" aria-hidden="true"><canvas ref={ref}/></div>;
}
