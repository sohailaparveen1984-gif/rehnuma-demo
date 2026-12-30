export interface LiquidBlob {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface LiquidPhysicsState {
  headX: number;
  headY: number;
  headVx: number;
  headVy: number;
  massX: number;
  massY: number;
  massVx: number;
  massVy: number;
  blobs: LiquidBlob[];
  releaseTimer: number;
  returning: boolean;
  time: number;
  seed: number;
  lastPointerX: number;
  lastPointerY: number;
}

export interface LiquidPhysicsParams {
  width: number;
  height: number;
  fontSize: number;
  viscosity: number;
  blobRadius: number;
  trailLength: number;
  pointerActive: boolean;
  pointerX: number;
  pointerY: number;
  autoplay: boolean;
  alwaysActive: boolean;
  nearestGlyphX?: number;
  nearestGlyphY?: number;
}

export interface PackedSdfData {
  width: number;
  height: number;
  /** Interleaved RGBA8 pixel buffer: R = hard SDF, G = soft SDF, B = glyph word mask, A = 255 */
  data: Uint8Array;
  spread: number;
  canvasWidth: number;
  canvasHeight: number;
  /** Bounds where opaque glyphs live in normalized [0..1] UV coordinates */
  textBounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return [1, 0.97, 0.95];
  }
  return [
    parseInt(full.slice(0, 2), 16) / 255,
    parseInt(full.slice(2, 4), 16) / 255,
    parseInt(full.slice(4, 6), 16) / 255,
  ];
}

export function computeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  const toLinear = (v: number) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function clampTrailLength(value?: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 8;
  return Math.max(2, Math.min(10, Math.round(value)));
}

export function clampViscosity(value?: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0.52;
  return Math.max(0, Math.min(1, value));
}

export function computeIdlePoint(
  time: number,
  seed: number,
  width: number,
  height: number
): { x: number; y: number } {
  const p = seed * Math.PI * 2;
  const nx =
    0.5 +
    0.36 * Math.sin(time * 0.43 + p) +
    0.11 * Math.sin(time * 0.97 + p * 1.7);
  const ny =
    0.5 +
    0.22 * Math.sin(time * 0.61 + p * 2.1 + 0.7) +
    0.09 * Math.cos(time * 1.13 + p * 0.8);
  return {
    x: Math.max(width * 0.08, Math.min(width * 0.92, nx * width)),
    y: Math.max(height * 0.22, Math.min(height * 0.78, ny * height)),
  };
}

export function createLiquidPhysicsState(
  text: string,
  width: number,
  height: number,
  blobRadius: number,
  trailLength: number
): LiquidPhysicsState {
  const seed = hashText(text);
  const start = computeIdlePoint(0, seed, width, height);
  const count = clampTrailLength(trailLength);
  const blobs: LiquidBlob[] = [];
  for (let i = 0; i < count; i += 1) {
    const scale = 1 - (i / Math.max(1, count)) * 0.62;
    blobs.push({
      x: start.x,
      y: start.y,
      vx: 0,
      vy: 0,
      r: blobRadius * scale,
    });
  }
  return {
    headX: start.x,
    headY: start.y,
    headVx: 0,
    headVy: 0,
    massX: start.x,
    massY: start.y,
    massVx: 0,
    massVy: 0,
    blobs,
    releaseTimer: 0,
    returning: false,
    time: 0,
    seed,
    lastPointerX: start.x,
    lastPointerY: start.y,
  };
}

export const LIQUID_FIXED_DT = 1 / 120;

export function stepLiquidPhysics(
  state: LiquidPhysicsState,
  params: LiquidPhysicsParams,
  dt: number
): void {
  const viscosity = clampViscosity(params.viscosity);
  const trailLen = clampTrailLength(params.trailLength);
  const safeDt = Math.min(0.05, Math.max(0, dt));
  const steps = Math.max(1, Math.min(8, Math.round(safeDt / LIQUID_FIXED_DT)));
  const h = safeDt / steps;

  // Exact physics constants requested by spec:
  const headK = 330 - 270 * viscosity;
  const headC = 2 * 0.62 * Math.sqrt(headK);
  const trailK = 1.25 * headK;
  const trailC = 2 * 0.48 * Math.sqrt(trailK);
  const massK = 70;
  const massC = 2 * 0.3 * Math.sqrt(massK);
  const tetherLimit = params.fontSize * (0.42 + 0.4 * viscosity);

  while (state.blobs.length < trailLen) {
    const last = state.blobs[state.blobs.length - 1] ?? {
      x: state.headX,
      y: state.headY,
    };
    state.blobs.push({
      x: last.x,
      y: last.y,
      vx: 0,
      vy: 0,
      r: params.blobRadius * 0.45,
    });
  }
  if (state.blobs.length > trailLen) {
    state.blobs.length = trailLen;
  }

  for (let i = 0; i < trailLen; i += 1) {
    const scale = 1 - (i / Math.max(1, trailLen)) * 0.62;
    state.blobs[i].r = params.blobRadius * scale;
  }

  for (let s = 0; s < steps; s += 1) {
    state.time += h;

    let targetX = state.headX;
    let targetY = state.headY;

    if (params.pointerActive) {
      state.returning = false;
      state.releaseTimer = 2.0; // smooth return over ~2s after release
      targetX = params.pointerX;
      targetY = params.pointerY;

      // Apply ink surface tethering that breaks cleanly past threshold
      const dxMass = targetX - state.massX;
      const dyMass = targetY - state.massY;
      const distMass = Math.hypot(dxMass, dyMass);
      if (distMass > tetherLimit && distMass > 0.001) {
        const pull = tetherLimit + (distMass - tetherLimit) * 0.32;
        targetX = state.massX + (dxMass / distMass) * pull;
        targetY = state.massY + (dyMass / distMass) * pull;
      }
      state.lastPointerX = params.pointerX;
      state.lastPointerY = params.pointerY;
    } else if (state.releaseTimer > 0) {
      state.returning = true;
      state.releaseTimer = Math.max(0, state.releaseTimer - h);
      const returnX =
        params.nearestGlyphX !== undefined ? params.nearestGlyphX : state.massX;
      const returnY =
        params.nearestGlyphY !== undefined ? params.nearestGlyphY : state.massY;
      const idle = computeIdlePoint(state.time, state.seed, params.width, params.height);
      const blend = 1 - state.releaseTimer / 2.0;
      targetX = returnX * (1 - blend) + idle.x * blend;
      targetY = returnY * (1 - blend) + idle.y * blend;
    } else if (params.autoplay || params.alwaysActive) {
      state.returning = false;
      const idle = computeIdlePoint(state.time, state.seed, params.width, params.height);
      targetX = idle.x;
      targetY = idle.y;
    }

    // Mass spring anchor following loosely behind the active bead
    const massFx = (state.headX - state.massX) * massK - state.massVx * massC;
    const massFy = (state.headY - state.massY) * massK - state.massVy * massC;
    state.massVx += massFx * h;
    state.massVy += massFy * h;
    state.massX += state.massVx * h;
    state.massY += state.massVy * h;

    // Leading droplet spring
    const headFx = (targetX - state.headX) * headK - state.headVx * headC;
    const headFy = (targetY - state.headY) * headK - state.headVy * headC;
    state.headVx += headFx * h;
    state.headVy += headFy * h;
    state.headX += state.headVx * h;
    state.headY += state.headVy * h;

    // Trail blob chain
    for (let i = 0; i < state.blobs.length; i += 1) {
      const b = state.blobs[i];
      const leaderX = i === 0 ? state.headX : state.blobs[i - 1].x;
      const leaderY = i === 0 ? state.headY : state.blobs[i - 1].y;
      const fx = (leaderX - b.x) * trailK - b.vx * trailC;
      const fy = (leaderY - b.y) * trailK - b.vy * trailC;
      b.vx += fx * h;
      b.vy += fy * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
    }
  }
}

/** TinySDF-style 1D squared Euclidean Distance Transform (Felzenszwalb & Huttenlocher) */
export function edt1d(
  grid: Float64Array,
  offset: number,
  stride: number,
  length: number,
  f: Float64Array,
  z: Float64Array,
  v: Int32Array
): void {
  const INF = 1e20;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;

  for (let q = 0; q < length; q += 1) {
    f[q] = grid[offset + q * stride];
  }

  let k = 0;
  for (let q = 1; q < length; q += 1) {
    let s =
      (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k -= 1;
      s =
        (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k += 1;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }

  k = 0;
  for (let q = 0; q < length; q += 1) {
    while (z[k + 1] < q) k += 1;
    const d = q - v[k];
    grid[offset + q * stride] = d * d + f[v[k]];
  }
}

export function edt2d(data: Float64Array, width: number, height: number): void {
  const size = Math.max(width, height);
  const f = new Float64Array(size);
  const z = new Float64Array(size + 1);
  const v = new Int32Array(size);

  for (let x = 0; x < width; x += 1) {
    edt1d(data, x, width, height, f, z, v);
  }
  for (let y = 0; y < height; y += 1) {
    edt1d(data, y * width, 1, width, f, z, v);
  }
}

/** 3-pass separable box blur approximation to Gaussian for the soft SDF channel */
export function boxBlurSeparable(
  source: Float32Array,
  width: number,
  height: number,
  radius: number,
  passes = 3
): Float32Array {
  const r = Math.max(1, Math.round(radius));
  const win = 2 * r + 1;
  let curr = new Float32Array(source);
  let next = new Float32Array(source.length);

  for (let pass = 0; pass < passes; pass += 1) {
    // Horizontal pass
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      let sum = 0;
      for (let i = -r; i <= r; i += 1) {
        const cx = Math.max(0, Math.min(width - 1, i));
        sum += curr[row + cx];
      }
      for (let x = 0; x < width; x += 1) {
        next[row + x] = sum / win;
        const removeX = Math.max(0, Math.min(width - 1, x - r));
        const addX = Math.max(0, Math.min(width - 1, x + r + 1));
        sum += curr[row + addX] - curr[row + removeX];
      }
    }
    // Vertical pass
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let i = -r; i <= r; i += 1) {
        const cy = Math.max(0, Math.min(height - 1, i));
        sum += next[cy * width + x];
      }
      for (let y = 0; y < height; y += 1) {
        curr[y * width + x] = sum / win;
        const removeY = Math.max(0, Math.min(height - 1, y - r));
        const addY = Math.max(0, Math.min(height - 1, y + r + 1));
        sum += next[addY * width + x] - next[removeY * width + x];
      }
    }
  }
  return curr;
}

export function buildPackedSdfFromAlpha(
  alpha: Uint8Array | Uint8ClampedArray,
  wordMask: Uint8Array | null,
  width: number,
  height: number,
  spread: number
): PackedSdfData {
  const len = width * height;
  const INF = 1e20;
  const gridOuter = new Float64Array(len);
  const gridInner = new Float64Array(len);

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < len; i += 1) {
    const a = alpha[i] / 255;
    if (a > 0.08) {
      const x = i % width;
      const y = (i - x) / width;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }

    if (a === 1) {
      gridOuter[i] = 0;
      gridInner[i] = INF;
    } else if (a === 0) {
      gridOuter[i] = INF;
      gridInner[i] = 0;
    } else {
      const d = 0.5 - a;
      gridOuter[i] = d > 0 ? d * d : 0;
      gridInner[i] = d < 0 ? d * d : 0;
    }
  }

  edt2d(gridOuter, width, height);
  edt2d(gridInner, width, height);

  const hardField = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const d = Math.sqrt(gridOuter[i]) - Math.sqrt(gridInner[i]);
    const normalized = 0.5 - d / Math.max(1, spread);
    hardField[i] = Math.max(0, Math.min(1, normalized));
  }

  const softField = boxBlurSeparable(
    hardField,
    width,
    height,
    Math.max(2, Math.round(spread * 0.28)),
    3
  );

  const rgba = new Uint8Array(len * 4);
  for (let i = 0; i < len; i += 1) {
    const p = i * 4;
    rgba[p] = Math.round(hardField[i] * 255);
    rgba[p + 1] = Math.round(softField[i] * 255);
    rgba[p + 2] = wordMask ? wordMask[i] : 0;
    rgba[p + 3] = 255;
  }

  return {
    width,
    height,
    data: rgba,
    spread,
    canvasWidth: width,
    canvasHeight: height,
    textBounds:
      maxX > minX
        ? {
            minX: minX / width,
            minY: minY / height,
            maxX: maxX / width,
            maxY: maxY / height,
          }
        : { minX: 0.1, minY: 0.2, maxX: 0.9, maxY: 0.8 },
  };
}
