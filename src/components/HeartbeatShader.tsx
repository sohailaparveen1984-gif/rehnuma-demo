import { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// Calm clinical heartbeat & vital-sign aura shader aligned to #141416, #B7838B, #B7838B, #B0B2B4
const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_pointer;

float ecgWave(float x) {
  float t = fract(x);
  float p = 0.045 * exp(-pow((t - 0.18) / 0.032, 2.0));
  float q = -0.05 * exp(-pow((t - 0.30) / 0.012, 2.0));
  float r = 0.24 * exp(-pow((t - 0.33) / 0.014, 2.0));
  float s = -0.09 * exp(-pow((t - 0.36) / 0.013, 2.0));
  float tw = 0.075 * exp(-pow((t - 0.54) / 0.055, 2.0));
  return p + q + r + s + tw;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

  vec3 pink = vec3(0.718, 0.514, 0.545);  // #B7838B Dusty Mauve Pink
  vec3 mauve = vec3(0.718, 0.514, 0.545);  // #B7838B Dusty Mauve Pink
  vec3 silver = vec3(0.690, 0.698, 0.706); // #B0B2B4 Cool Silver Grey

  // Gentle systolic heartbeat rhythm
  float cycle = fract(u_time * 0.42);
  float beat1 = exp(-pow((cycle - 0.14) / 0.055, 2.0));
  float beat2 = 0.55 * exp(-pow((cycle - 0.28) / 0.065, 2.0));
  float pulse = beat1 + beat2;

  vec2 origin = vec2(0.32 * aspect, 0.04) + (u_pointer - 0.5) * 0.12;
  float dist = length(p - origin);

  float ringRadius = 0.22 + cycle * 0.72;
  float ring = exp(-pow((dist - ringRadius) / 0.085, 2.0)) * (1.0 - smoothstep(0.1, 0.95, cycle));

  float coreGlow = exp(-dist * 2.25) * (0.20 + 0.15 * pulse);
  float secondGlow = exp(-length(p - vec2(-0.34 * aspect, -0.26)) * 1.9) * 0.14;

  // Horizontal vital-sign trace line spanning subtly across the lower mid-plane
  float waveX = uv.x * 1.45 - u_time * 0.11;
  float waveY = 0.34 + ecgWave(waveX) * 0.42;
  float dWave = abs(uv.y - waveY);
  float trace = exp(-dWave * 190.0) * (0.28 + 0.25 * beat1);
  float traceHalo = exp(-dWave * 28.0) * 0.08;

  // Subtle secondary baseline
  float waveY2 = 0.34 + sin(uv.x * 8.0 - u_time * 0.45) * 0.015;
  float trace2 = exp(-abs(uv.y - waveY2) * 140.0) * 0.06;

  float leftMask = smoothstep(-0.08, 0.75, uv.x);
  float traceMask = smoothstep(0.0, 0.15, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x));

  vec3 glowColor = vec3(0.0);
  float alpha = 0.0;

  float pCore = coreGlow * (0.35 + 0.65 * leftMask) * 0.45;
  float pRing = ring * 0.24 * (0.35 + 0.65 * leftMask);
  float pSecond = secondGlow * 0.55 + coreGlow * 0.16 * (1.0 - leftMask * 0.4);
  float pSilver = exp(-dist * 3.1) * 0.08;
  float pTrace = (trace + traceHalo) * traceMask * 1.15;
  float pTrace2 = trace2 * traceMask * 0.8;

  glowColor += pink * pCore;
  glowColor += pink * pRing;
  glowColor += mauve * pSecond;
  glowColor += silver * pSilver;
  glowColor += mix(silver, pink, smoothstep(0.18, 0.82, uv.x)) * pTrace;
  glowColor += mauve * pTrace2;

  float bottomFade = smoothstep(0.0, 0.18, uv.y);
  alpha = clamp(pCore + pRing + pSecond * 0.6 + pSilver + pTrace + pTrace2, 0.0, 0.92) * bottomFade;
  gl_FragColor = vec4(glowColor * bottomFade, alpha);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function HeartbeatShader() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });

    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPosition = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, 'u_time');
    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uPointer = gl.getUniformLocation(program, 'u_pointer');

    const pointer = { x: 0.65, y: 0.52, tx: 0.65, ty: 0.52 };
    let width = 1;
    let height = 1;
    let rafId = 0;
    let active = true;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    const drawFrame = (elapsedSec: number) => {
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform2f(uResolution, width, height);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const onPointerInput = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.tx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      pointer.ty = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerInput, { passive: true });
    window.addEventListener('pointerdown', onPointerInput, { passive: true });

    if (prefersReduced) {
      drawFrame(1.4);
    } else {
      let lastDraw = 0;
      const tick = (now: number) => {
        if (!active) return;
        if (!document.hidden && now - lastDraw >= 32) {
          lastDraw = now;
          drawFrame((now - startTime) * 0.001);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerInput);
      window.removeEventListener('pointerdown', onPointerInput);
      gl.deleteBuffer(posBuffer);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="vital-shader"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen opacity-95"
    />
  );
}
