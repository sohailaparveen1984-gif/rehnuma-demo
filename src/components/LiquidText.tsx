import {
  CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  buildPackedSdfFromAlpha,
  clampTrailLength,
  clampViscosity,
  computeLuminance,
  createLiquidPhysicsState,
  hexToRgb,
  LiquidPhysicsState,
  PackedSdfData,
  stepLiquidPhysics,
} from '../utils/liquidText';

export interface LiquidTextProps {
  text: string;
  color?: string;
  highlight?: string;
  accentColor?: string;
  lastWordTint?: string;
  viscosity?: number;
  blobRadius?: number;
  trailLength?: number;
  fontSize?: number;
  fontWeight?: number | string;
  fontFamily?: string;
  letterSpacingEm?: number;
  lineHeight?: number;
  align?: 'left' | 'center';
  singleLine?: boolean;
  compact?: boolean;
  inline?: boolean;
  priority?: boolean;
  autoplay?: boolean;
  alwaysActive?: boolean;
  ariaLabel?: string;
  className?: string;
  textClassName?: string;
  dropShadow?: boolean;
}

const VERTEX_SHADER_300 = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_300 = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_sdf;
uniform vec2 u_resolution;
uniform float u_spread;
uniform vec3 u_color;
uniform vec3 u_highlight;
uniform vec3 u_accent;
uniform vec3 u_lastWordTint;
uniform float u_hasLastWord;
uniform float u_inkLuminance;
uniform float u_time;
uniform float u_active;
uniform vec2 u_headVel;
uniform vec4 u_blobs[10];
uniform int u_blobCount;

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 px = uv * u_resolution;

  // Sample base soft field to measure ink proximity for Gaussian velocity warp
  float softBase = texture(u_sdf, uv).g;
  float glyphDistBase = (0.5 - softBase) * u_spread;

  // Gaussian velocity-based UV warp concentrated around the leading droplet
  float warpMask = 0.0;
  if (u_blobCount > 0) {
    float dHead = length(px - u_blobs[0].xy);
    float warpRadius = max(u_blobs[0].z * 3.8, 28.0);
    warpMask = exp(-(dHead * dHead) / (2.0 * warpRadius * warpRadius));
  }
  vec2 warpOffset = clamp(u_headVel * 0.018, vec2(-18.0), vec2(18.0)) * warpMask / u_resolution;
  vec2 warpedUv = clamp(uv - warpOffset, vec2(0.0), vec2(1.0));

  vec4 tex = texture(u_sdf, warpedUv);
  float hardSdf = (0.5 - tex.r) * u_spread;
  float softSdf = (0.5 - tex.g) * u_spread;
  float wordMask = tex.b;

  // Smooth-min union of trailing liquid metaball blobs
  float blobField = 1e4;
  float kSmooth = max(10.0, u_spread * 0.72);
  for (int i = 0; i < 10; i++) {
    if (i >= u_blobCount) break;
    vec4 b = u_blobs[i];
    // Slightly subtler bead radius while idling; expands gently during pointer pull
    float rScale = mix(0.68, 1.0, u_active);
    float db = length(px - b.xy) - (b.z * rScale);
    blobField = smin(blobField, db, kSmooth * 0.78);
  }

  // Keep detached blobs closely tethered to glyphs while idle, freeing smoothly on pointer pull
  float blobBlend = smoothstep(u_spread * 1.4, -u_spread * 0.35, min(softSdf, glyphDistBase)) * (0.42 + 0.58 * u_active);
  float effectiveBlob = mix(blobField + 26.0, blobField, clamp(blobBlend + 0.25 * u_active, 0.0, 1.0));

  float liquidDist = smin(hardSdf, effectiveBlob, kSmooth * 0.72);

  // Derivative-based crisp anti-aliased edge
  float aa = max(fwidth(liquidDist), 0.75);
  float alpha = 1.0 - smoothstep(-aa, aa, liquidDist);

  if (alpha < 0.004) {
    discard;
  }

  // Gradient-based wet circular bevel surface normal
  vec2 eps = vec2(1.5 / u_resolution.x, 1.5 / u_resolution.y);
  float sxp = (0.5 - texture(u_sdf, clamp(warpedUv + vec2(eps.x, 0.0), 0.0, 1.0)).g) * u_spread;
  float sxm = (0.5 - texture(u_sdf, clamp(warpedUv - vec2(eps.x, 0.0), 0.0, 1.0)).g) * u_spread;
  float syp = (0.5 - texture(u_sdf, clamp(warpedUv + vec2(0.0, eps.y), 0.0, 1.0)).g) * u_spread;
  float sym = (0.5 - texture(u_sdf, clamp(warpedUv - vec2(0.0, eps.y), 0.0, 1.0)).g) * u_spread;

  vec2 grad = vec2(sxp - sxm, syp - sym);
  if (u_blobCount > 0) {
    vec2 toHead = px - u_blobs[0].xy;
    float dH = length(toHead);
    float rH = max(u_blobs[0].z * 1.6, 12.0);
    float wH = exp(-(dH * dH) / (2.0 * rH * rH)) * (0.7 + 0.75 * u_active);
    grad += normalize(toHead + vec2(0.0001)) * wH * 2.1;
  }

  float bevelWidth = max(4.5, u_spread * 0.45);
  float depth = clamp(-liquidDist / bevelWidth, 0.0, 1.0);
  float slopeZ = sqrt(max(0.08, 1.0 - (1.0 - depth) * (1.0 - depth)));
  vec3 normal = normalize(vec3(grad * 0.48, max(0.35, slopeZ * 2.3)));

  // Directional diffuse + sharp Blinn-Phong specular highlight
  vec3 lightDir = normalize(vec3(-0.38, -0.52, 0.76));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);

  float diff = clamp(dot(normal, lightDir), 0.0, 1.0);
  float spec = pow(max(dot(normal, halfVec), 0.0), 52.0);

  // Subtle warm amber rim sheen — softened automatically for dark ink
  float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.7);
  float rimStrength = mix(0.12, 0.46, smoothstep(0.06, 0.55, u_inkLuminance));
  vec3 warmAmber = vec3(1.0, 0.80, 0.52);

  // Base ink color + optional subtle gradient tint across the final word
  vec3 baseInk = u_color;
  if (u_hasLastWord > 0.5) {
    float wordGrad = clamp(wordMask * mix(0.32, 0.92, smoothstep(0.0, 0.7, uv.x)), 0.0, 1.0);
    baseInk = mix(u_color, u_lastWordTint, wordGrad * 0.55);
  }

  // Pull-away accent tint wherever liquid stretches past the base glyph edge
  float stretchAway = smoothstep(-0.2, 4.0, hardSdf) * (1.0 - smoothstep(-1.5, 2.0, effectiveBlob));
  float beadAccent = exp(-pow(max(blobField, 0.0) / max(u_spread * 0.55, 5.0), 2.0)) * (0.14 + 0.52 * u_active);
  float accentMix = clamp(stretchAway * 0.78 + beadAccent * 0.55, 0.0, 0.82);
  baseInk = mix(baseInk, u_accent, accentMix);

  // Wet bevel lighting balanced to preserve crisp ink legibility
  float ambient = mix(0.86, 0.76, smoothstep(0.05, 0.6, u_inkLuminance));
  vec3 lit = baseInk * (ambient + (1.0 - ambient) * (0.45 + 0.55 * diff));
  lit += u_highlight * spec * mix(0.36, 0.72, smoothstep(0.05, 0.6, u_inkLuminance));
  lit += warmAmber * fresnel * rimStrength * 0.32;

  float pulse = 0.05 * sin(u_time * 1.9 + uv.x * 5.0);
  lit += u_highlight * max(0.0, pulse) * (0.25 + 0.75 * warpMask);

  fragColor = vec4(clamp(lit, 0.0, 1.0), alpha);
}
`;

const MAX_TEXTURE_DIM = 1024;
const sdfCache = new Map<string, PackedSdfData>();

// Shared WebGL2 context budget so many simultaneous headings never trip Chromium's context cap.
const MAX_ACTIVE_WEBGL = 6;
const activeGlOwners = new Set<symbol>();
const glSlotListeners = new Set<() => void>();

function notifyGlSlotChange() {
  glSlotListeners.forEach((cb) => cb());
}

function tryAcquireGlSlot(id: symbol, priority: boolean): boolean {
  if (activeGlOwners.has(id)) return true;
  if (activeGlOwners.size < MAX_ACTIVE_WEBGL || priority) {
    activeGlOwners.add(id);
    return true;
  }
  return false;
}

function releaseGlSlot(id: symbol) {
  if (activeGlOwners.delete(id)) {
    notifyGlSlotChange();
  }
}

function compileShader300(
  gl: WebGL2RenderingContext,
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

function rasterizeLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  singleLine?: boolean
): string[] {
  if (singleLine) return [text];
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function generatePackedSdf(params: {
  text: string;
  width: number;
  fontSize: number;
  fontWeight: number | string;
  fontFamily: string;
  letterSpacingEm: number;
  lineHeight: number;
  align: 'left' | 'center';
  singleLine?: boolean;
  dpr: number;
  lastWordTint?: string;
}): PackedSdfData | null {
  if (typeof document === 'undefined') return null;

  const padX = Math.ceil(params.fontSize * 0.25);
  const padY = Math.ceil(params.fontSize * 0.3);
  const key = [
    params.text,
    Math.round(params.width),
    Math.round(params.fontSize * 10),
    String(params.fontWeight),
    params.fontFamily,
    params.letterSpacingEm.toFixed(3),
    params.lineHeight.toFixed(2),
    params.align,
    params.singleLine ? '1' : '0',
    params.lastWordTint ? '1' : '0',
    params.dpr.toFixed(2),
  ].join('|');

  const cached = sdfCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const fontSpec = `${params.fontWeight} ${params.fontSize}px ${params.fontFamily}`;
  ctx.font = fontSpec;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${params.letterSpacingEm}em`;
  }

  const availableWidth = Math.max(40, params.width + 6);
  const lines = rasterizeLines(ctx, params.text, availableWidth, params.singleLine);
  const linePx = params.fontSize * params.lineHeight;
  const logicalHeight = Math.max(
    params.fontSize * 1.25,
    lines.length * linePx + padY * 0.6
  );

  const scaleRaw = Math.min(params.dpr, 2);
  const maxLogical = Math.max(params.width + padX * 2, logicalHeight + padY * 2);
  const scale = Math.min(scaleRaw, MAX_TEXTURE_DIM / Math.max(1, maxLogical));

  const texW = Math.max(32, Math.min(MAX_TEXTURE_DIM, Math.ceil((params.width + padX * 2) * scale)));
  const texH = Math.max(32, Math.min(MAX_TEXTURE_DIM, Math.ceil((logicalHeight + padY) * scale)));

  canvas.width = texW;
  canvas.height = texH;
  ctx.clearRect(0, 0, texW, texH);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.font = fontSpec;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${params.letterSpacingEm}em`;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'alphabetic';

  const ascent = params.fontSize * 0.86;
  const startY = padY * 0.45 + ascent;
  const textPositions: { line: string; x: number; y: number }[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const measured = ctx.measureText(line).width;
    const x =
      params.align === 'center'
        ? (texW / scale - measured) / 2
        : padX;
    const y = startY + i * linePx;
    ctx.fillText(line, x, y);
    textPositions.push({ line, x, y });
  }
  ctx.restore();

  const img = ctx.getImageData(0, 0, texW, texH);
  const alpha = new Uint8Array(texW * texH);
  for (let i = 0; i < alpha.length; i += 1) {
    alpha[i] = img.data[i * 4 + 3];
  }

  // Optional final-word mask for lastWordTint gradient
  let wordMask: Uint8Array | null = null;
  if (params.lastWordTint && textPositions.length > 0) {
    const last = textPositions[textPositions.length - 1];
    const words = last.line.trim().split(/\s+/);
    if (words.length > 0) {
      const lastWord = words[words.length - 1];
      const prefix = last.line.slice(0, last.line.lastIndexOf(lastWord));
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = texW;
      maskCanvas.height = texH;
      const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });
      if (mctx) {
        mctx.scale(scale, scale);
        mctx.font = fontSpec;
        if ('letterSpacing' in mctx) {
          (mctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
            `${params.letterSpacingEm}em`;
        }
        const prefixWidth = mctx.measureText(prefix).width;
        const wordWidth = mctx.measureText(lastWord).width;
        mctx.fillStyle = '#FFFFFF';
        mctx.textBaseline = 'alphabetic';
        mctx.fillText(lastWord, last.x + prefixWidth - 1, last.y);
        // Slightly bleed mask vertically so bevel edges catch tint cleanly
        mctx.fillRect(
          last.x + prefixWidth - 2,
          last.y - params.fontSize * 0.95,
          wordWidth + 4,
          params.fontSize * 1.25
        );
        const maskImg = mctx.getImageData(0, 0, texW, texH);
        wordMask = new Uint8Array(texW * texH);
        for (let i = 0; i < wordMask.length; i += 1) {
          wordMask[i] = maskImg.data[i * 4 + 3];
        }
      }
    }
  }

  const spread = Math.max(8, Math.min(28, params.fontSize * scale * 0.28));
  const packed = buildPackedSdfFromAlpha(alpha, wordMask, texW, texH, spread);

  // Store logical CSS box dimensions inside metadata
  packed.canvasWidth = texW / scale;
  packed.canvasHeight = texH / scale;

  // Keep memory bounded
  if (sdfCache.size > 40) {
    const firstKey = sdfCache.keys().next().value;
    if (firstKey) sdfCache.delete(firstKey);
  }
  sdfCache.set(key, packed);
  return packed;
}

export function LiquidText({
  text,
  color = '#FFF8F3',
  highlight = '#FFE0B2',
  accentColor = '#FF9E00',
  lastWordTint,
  viscosity = 0.52,
  blobRadius,
  trailLength = 8,
  fontSize,
  fontWeight,
  fontFamily,
  letterSpacingEm = -0.025,
  lineHeight = 1.12,
  align = 'left',
  singleLine = false,
  compact = false,
  inline = false,
  priority = false,
  autoplay = true,
  alwaysActive = false,
  ariaLabel,
  className = '',
  textClassName = '',
  dropShadow = false,
}: LiquidTextProps) {
  const wrapperRef = useRef<HTMLSpanElement | null>(null);
  const fallbackRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glOwnerIdRef = useRef<symbol>(Symbol('liquid-text'));

  const [inView, setInView] = useState(false);
  const [hasGlSlot, setHasGlSlot] = useState(false);
  const [pointerFocused, setPointerFocused] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [glReady, setGlReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [metrics, setMetrics] = useState<{
    width: number;
    fontSize: number;
    fontWeight: number | string;
    fontFamily: string;
    lineHeight: number;
  } | null>(null);

  const pointerRef = useRef({ active: false, x: 0, y: 0 });
  const interactionActiveRef = useRef(false);

  const resolvedViscosity = clampViscosity(viscosity);
  const resolvedTrail = clampTrailLength(trailLength);

  // Detect reduced motion preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Wait for document.fonts.ready before SDF rasterization
  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsReady(true);
      });
    } else {
      setFontsReady(true);
    }
    return () => {
      active = false;
    };
  }, []);

  // Lazy mount/dispose WebGL2 contexts via IntersectionObserver
  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: '0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Acquire / release a pooled WebGL2 slot while visible or hovered.
  useEffect(() => {
    const ownerId = glOwnerIdRef.current;
    const shouldHold =
      (inView || pointerFocused || priority) &&
      fontsReady &&
      Boolean(metrics) &&
      !reducedMotion &&
      !contextLost &&
      !webglUnsupported;

    if (!shouldHold) {
      releaseGlSlot(ownerId);
      setHasGlSlot(false);
      return;
    }

    const attempt = () => {
      const acquired = tryAcquireGlSlot(ownerId, priority || pointerFocused);
      setHasGlSlot(acquired);
    };

    attempt();
    glSlotListeners.add(attempt);

    return () => {
      glSlotListeners.delete(attempt);
      releaseGlSlot(ownerId);
    };
  }, [inView, pointerFocused, priority, fontsReady, metrics, reducedMotion, contextLost, webglUnsupported]);

  // Measure container width & computed CSS font styles
  useEffect(() => {
    const wrap = wrapperRef.current;
    const sample = fallbackRef.current;
    if (!wrap || !sample) return;

    const measure = () => {
      const rect = wrap.getBoundingClientRect();
      const computed = window.getComputedStyle(sample);
      const fs = fontSize ?? (parseFloat(computed.fontSize) || 40);
      const fw = fontWeight ?? (computed.fontWeight || 500);
      const ff = fontFamily ?? (computed.fontFamily || 'Fraunces, Georgia, serif');
      const lh = lineHeight ?? 1.12;
      if (rect.width > 12) {
        setMetrics({
          width: rect.width,
          fontSize: fs,
          fontWeight: fw,
          fontFamily: ff,
          lineHeight: lh,
        });
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [fontSize, fontWeight, fontFamily, lineHeight, fontsReady, text]);

  const emitInteraction = (active: boolean) => {
    if (interactionActiveRef.current === active) return;
    interactionActiveRef.current = active;
    if (active) {
      document.documentElement.setAttribute('data-liquid-interacting', 'true');
    } else {
      document.documentElement.removeAttribute('data-liquid-interacting');
    }
    window.dispatchEvent(
      new CustomEvent('liquid-interaction', {
        detail: { text, active },
      })
    );
  };

  useEffect(() => {
    return () => {
      if (interactionActiveRef.current) {
        document.documentElement.removeAttribute('data-liquid-interacting');
      }
    };
  }, []);

  const colors = useMemo(() => {
    return {
      ink: hexToRgb(color),
      highlight: hexToRgb(highlight),
      accent: hexToRgb(accentColor),
      lastWord: lastWordTint ? hexToRgb(lastWordTint) : ([0, 0, 0] as [number, number, number]),
      luminance: computeLuminance(color),
    };
  }, [color, highlight, accentColor, lastWordTint]);

  // Mount / run / dispose WebGL2 context lazily while visible & within context pool
  useEffect(() => {
    if (!hasGlSlot || !fontsReady || !metrics || reducedMotion || contextLost || webglUnsupported) {
      setGlReady(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sdf = generatePackedSdf({
      text,
      width: metrics.width,
      fontSize: metrics.fontSize,
      fontWeight: metrics.fontWeight,
      fontFamily: metrics.fontFamily,
      letterSpacingEm,
      lineHeight: metrics.lineHeight,
      align,
      singleLine,
      dpr,
      lastWordTint,
    });

    if (!sdf) {
      setGlReady(false);
      return;
    }

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      powerPreference: 'default',
    });

    if (!gl) {
      setWebglUnsupported(true);
      setGlReady(false);
      return;
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
      setGlReady(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    const vs = compileShader300(gl, gl.VERTEX_SHADER, VERTEX_SHADER_300);
    const fs = compileShader300(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_300);
    if (!vs || !fs) {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      setWebglUnsupported(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setWebglUnsupported(true);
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

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      sdf.width,
      sdf.height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sdf.data
    );

    // Resize canvas CSS box seamlessly around the HTML fallback text
    const padX = metrics.fontSize * 0.25;
    const padY = metrics.fontSize * 0.45 * 0.5;
    canvas.style.width = `${sdf.canvasWidth}px`;
    canvas.style.height = `${sdf.canvasHeight}px`;
    canvas.style.left = `${align === 'center' ? -(sdf.canvasWidth - metrics.width) / 2 : -padX}px`;
    canvas.style.top = `${-padY}px`;
    canvas.width = Math.max(1, Math.round(sdf.canvasWidth * dpr));
    canvas.height = Math.max(1, Math.round(sdf.canvasHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);

    const uSdf = gl.getUniformLocation(program, 'u_sdf');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uSpread = gl.getUniformLocation(program, 'u_spread');
    const uColor = gl.getUniformLocation(program, 'u_color');
    const uHighlight = gl.getUniformLocation(program, 'u_highlight');
    const uAccent = gl.getUniformLocation(program, 'u_accent');
    const uLastWord = gl.getUniformLocation(program, 'u_lastWordTint');
    const uHasLastWord = gl.getUniformLocation(program, 'u_hasLastWord');
    const uInkLum = gl.getUniformLocation(program, 'u_inkLuminance');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uActive = gl.getUniformLocation(program, 'u_active');
    const uHeadVel = gl.getUniformLocation(program, 'u_headVel');
    const uBlobCount = gl.getUniformLocation(program, 'u_blobCount');
    const uBlobs = gl.getUniformLocation(program, 'u_blobs[0]');

    gl.uniform1i(uSdf, 0);
    gl.uniform2f(uRes, sdf.canvasWidth, sdf.canvasHeight);
    gl.uniform1f(uSpread, sdf.spread / (sdf.width / sdf.canvasWidth));
    gl.uniform3fv(uColor, colors.ink);
    gl.uniform3fv(uHighlight, colors.highlight);
    gl.uniform3fv(uAccent, colors.accent);
    gl.uniform3fv(uLastWord, colors.lastWord);
    gl.uniform1f(uHasLastWord, lastWordTint ? 1 : 0);
    gl.uniform1f(uInkLum, colors.luminance);

    const resolvedBlobRadius =
      blobRadius ?? metrics.fontSize * (compact ? 0.14 : 0.13);

    const physics: LiquidPhysicsState = createLiquidPhysicsState(
      text,
      sdf.canvasWidth,
      sdf.canvasHeight,
      resolvedBlobRadius,
      resolvedTrail
    );

    const blobUniform = new Float32Array(40);
    let activeBlend = alwaysActive ? 1 : 0;
    let rafId = 0;
    let lastTs = performance.now();
    let mounted = true;
    let firstFrameDrawn = false;

    const glyphAnchorX =
      ((sdf.textBounds.minX + sdf.textBounds.maxX) * 0.5) * sdf.canvasWidth;
    const glyphAnchorY =
      ((sdf.textBounds.minY + sdf.textBounds.maxY) * 0.5) * sdf.canvasHeight;

    const renderFrame = (now: number) => {
      if (!mounted) return;
      if (document.hidden) {
        lastTs = now;
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
      lastTs = now;

      const pRect = canvas.getBoundingClientRect();
      const localX = pointerRef.current.x - pRect.left;
      const localY = pointerRef.current.y - pRect.top;

      stepLiquidPhysics(
        physics,
        {
          width: sdf.canvasWidth,
          height: sdf.canvasHeight,
          fontSize: metrics.fontSize,
          viscosity: resolvedViscosity,
          blobRadius: resolvedBlobRadius,
          trailLength: resolvedTrail,
          pointerActive: pointerRef.current.active,
          pointerX: localX,
          pointerY: localY,
          autoplay,
          alwaysActive,
          nearestGlyphX: Math.max(
            sdf.textBounds.minX * sdf.canvasWidth,
            Math.min(sdf.textBounds.maxX * sdf.canvasWidth, localX || glyphAnchorX)
          ),
          nearestGlyphY: Math.max(
            sdf.textBounds.minY * sdf.canvasHeight,
            Math.min(sdf.textBounds.maxY * sdf.canvasHeight, localY || glyphAnchorY)
          ),
        },
        dt
      );

      const targetActive = pointerRef.current.active || alwaysActive ? 1 : autoplay ? 0.35 : 0;
      activeBlend += (targetActive - activeBlend) * Math.min(1, dt * 6);

      for (let i = 0; i < 10; i += 1) {
        const b = physics.blobs[i];
        if (b) {
          blobUniform[i * 4] = b.x;
          blobUniform[i * 4 + 1] = b.y;
          blobUniform[i * 4 + 2] = b.r;
          blobUniform[i * 4 + 3] = 1;
        } else {
          blobUniform[i * 4] = -9999;
          blobUniform[i * 4 + 1] = -9999;
          blobUniform[i * 4 + 2] = 0;
          blobUniform[i * 4 + 3] = 0;
        }
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.uniform1f(uTime, physics.time);
      gl.uniform1f(uActive, activeBlend);
      gl.uniform2f(uHeadVel, physics.headVx, physics.headVy);
      gl.uniform1i(uBlobCount, physics.blobs.length);
      gl.uniform4fv(uBlobs, blobUniform);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!firstFrameDrawn) {
        firstFrameDrawn = true;
        setGlReady(true);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      mounted = false;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      gl.deleteTexture(tex);
      gl.deleteBuffer(posBuffer);
      gl.deleteVertexArray(vao);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
      setGlReady(false);
    };
  }, [
    hasGlSlot,
    fontsReady,
    metrics,
    reducedMotion,
    contextLost,
    webglUnsupported,
    text,
    letterSpacingEm,
    align,
    singleLine,
    lastWordTint,
    colors,
    resolvedViscosity,
    resolvedTrail,
    blobRadius,
    compact,
    autoplay,
    alwaysActive,
  ]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLSpanElement>) => {
    setPointerFocused(true);
    pointerRef.current.active = true;
    pointerRef.current.x = e.clientX;
    pointerRef.current.y = e.clientY;
    emitInteraction(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    pointerRef.current.active = true;
    pointerRef.current.x = e.clientX;
    pointerRef.current.y = e.clientY;
    emitInteraction(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    setPointerFocused(true);
    pointerRef.current.active = true;
    pointerRef.current.x = e.clientX;
    pointerRef.current.y = e.clientY;
    emitInteraction(true);
  };

  const handlePointerLeave = () => {
    setPointerFocused(false);
    pointerRef.current.active = false;
    emitInteraction(false);
  };

  const fallbackStyle: CSSProperties = {
    color,
    fontSize: fontSize ? `${fontSize}px` : undefined,
    fontWeight,
    fontFamily,
    letterSpacing: `${letterSpacingEm}em`,
    lineHeight,
    textAlign: align,
    whiteSpace: singleLine ? 'nowrap' : undefined,
    textShadow: dropShadow ? '0 8px 24px rgba(0, 0, 0, 0.35)' : undefined,
  };

  const renderFallbackText = () => {
    if (!lastWordTint) return text;
    const words = text.split(' ');
    if (words.length <= 1) return text;
    const head = words.slice(0, -1).join(' ');
    const last = words[words.length - 1];
    return (
      <>
        {head}{' '}
        <span style={{ color: lastWordTint }}>{last}</span>
      </>
    );
  };

  return (
    <span
      ref={wrapperRef}
      role="img"
      aria-label={ariaLabel || text}
      data-testid="liquid-text"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerLeave}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      className={`relative ${inline ? 'inline-block' : 'block'} touch-pan-y select-none ${
        align === 'center' ? 'text-center' : 'text-left'
      } ${className}`}
      style={{ touchAction: 'pan-y' }}
    >
      <span
        ref={fallbackRef}
        aria-hidden="true"
        style={fallbackStyle}
        className={`${inline ? 'inline-block' : 'block'} ${
          glReady ? 'opacity-0' : 'opacity-100'
        } ${textClassName}`}
      >
        {renderFallbackText()}
      </span>

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          filter: dropShadow ? 'drop-shadow(0 8px 20px rgba(0, 0, 0, 0.35))' : undefined,
        }}
        className={`pointer-events-none absolute z-10 ${
          glReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </span>
  );
}
