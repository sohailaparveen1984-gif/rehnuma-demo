import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPackedSdfFromAlpha,
  clampTrailLength,
  clampViscosity,
  computeLuminance,
  createLiquidPhysicsState,
  hashText,
  hexToRgb,
  stepLiquidPhysics,
} from './liquidText';

test('hashText is deterministic and differentiates strings', () => {
  const a = hashText('Rehnuma Cosmos Hospital');
  const b = hashText('Rehnuma Cosmos Hospital');
  const c = hashText('Doctors & Qualifications');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.ok(a >= 0 && a <= 1);
});

test('clamp helpers enforce viscosity [0,1] and trailLength [2,10]', () => {
  assert.equal(clampViscosity(-1), 0);
  assert.equal(clampViscosity(2.5), 1);
  assert.equal(clampViscosity(undefined), 0.52);
  assert.equal(clampTrailLength(1), 2);
  assert.equal(clampTrailLength(20), 10);
  assert.equal(clampTrailLength(undefined), 8);
});

test('hexToRgb and computeLuminance differentiate light and dark ink', () => {
  const whiteLum = computeLuminance('#FFFFFF');
  const darkLum = computeLuminance('#141416');
  assert.ok(whiteLum > 0.95);
  assert.ok(darkLum < 0.02);
  const [r, g, b] = hexToRgb('#65F760');
  assert.ok(g > r && g > b);
});

test('buildPackedSdfFromAlpha packs valid hard (R) and soft (G) SDF channels', () => {
  const w = 32;
  const h = 32;
  const alpha = new Uint8Array(w * h);
  for (let y = 10; y < 22; y += 1) {
    for (let x = 10; x < 22; x += 1) {
      alpha[y * w + x] = 255;
    }
  }
  const packed = buildPackedSdfFromAlpha(alpha, null, w, h, 8);
  assert.equal(packed.data.length, w * h * 4);
  const centerIdx = (16 * w + 16) * 4;
  const cornerIdx = 0;
  assert.ok(packed.data[centerIdx] > 180, 'center should be solidly inside glyph');
  assert.ok(packed.data[cornerIdx] < 80, 'corner should be outside glyph');
  assert.ok(packed.data[centerIdx + 1] > 120, 'soft SDF channel should be populated');
});

test('stepLiquidPhysics pulls head and trailing metaballs smoothly toward pointer', () => {
  const state = createLiquidPhysicsState('Better Care', 400, 120, 12, 6);
  const startX = state.headX;
  for (let i = 0; i < 40; i += 1) {
    stepLiquidPhysics(
      state,
      {
        width: 400,
        height: 120,
        fontSize: 48,
        viscosity: 0.52,
        blobRadius: 12,
        trailLength: 6,
        pointerActive: true,
        pointerX: 350,
        pointerY: 60,
        autoplay: true,
        alwaysActive: false,
      },
      1 / 60
    );
  }
  assert.ok(
    Math.abs(state.headX - startX) > 20 || Math.abs(state.headX - 350) < 120,
    'droplet head should move toward active pointer'
  );
  assert.equal(state.blobs.length, 6);
  assert.ok(Number.isFinite(state.blobs[5].x));
});
