import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  generateSchema,
  isSafeUrl,
  paginationSchema,
  sanitizePlainText,
  stripPii,
  validatePasswordStrength,
} from './security';

test('stripPii removes emails, phones, IDs, and secrets from prompts', () => {
  const raw =
    'Contact me at patient@example.com or +91 94576 05483, Aadhaar 1234 5678 9012, password=MySecret123!';
  const cleaned = stripPii(raw);
  assert.ok(!cleaned.includes('patient@example.com'));
  assert.ok(!cleaned.includes('94576 05483'));
  assert.ok(!cleaned.includes('1234 5678 9012'));
  assert.ok(!cleaned.includes('MySecret123!'));
  assert.ok(cleaned.includes('[email-removed]'));
  assert.ok(cleaned.includes('[phone-removed]'));
  assert.ok(cleaned.includes('[id-removed]'));
  assert.ok(cleaned.includes('[redacted]'));
});

test('sanitizePlainText and escapeHtml neutralize XSS payloads', () => {
  const payload = '<img src=x onerror=alert(1)>Hello <script>evil()</script>';
  const plain = sanitizePlainText(payload);
  assert.ok(!plain.includes('<img'));
  assert.ok(!plain.includes('<script'));
  assert.ok(plain.includes('Hello'));

  const escaped = escapeHtml(payload);
  assert.ok(!escaped.includes('<script>'));
  assert.ok(escaped.includes('&lt;script&gt;'));
});

test('isSafeUrl blocks javascript: and data: schemes', () => {
  assert.equal(isSafeUrl('https://www.google.com/maps'), true);
  assert.equal(isSafeUrl('tel:+919457605483'), true);
  assert.equal(isSafeUrl('#contact'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('validatePasswordStrength enforces complexity policy', () => {
  assert.equal(validatePasswordStrength('short1!').valid, false);
  assert.equal(validatePasswordStrength('alllowercase123!').valid, false);
  assert.equal(validatePasswordStrength('ALLUPPERCASE123!').valid, false);
  assert.equal(validatePasswordStrength('NoSpecialChars123').valid, false);
  assert.equal(validatePasswordStrength('StrongCare#2026').valid, true);
});

test('Zod schemas enforce max lengths and pagination caps', () => {
  assert.equal(generateSchema.safeParse({ prompt: '' }).success, false);
  assert.equal(generateSchema.safeParse({ prompt: 'a'.repeat(2500) }).success, false);
  assert.equal(generateSchema.safeParse({ prompt: 'Hospital hours?' }).success, true);

  const over = paginationSchema.safeParse({ limit: 500, offset: 0 });
  assert.equal(over.success, false);
  const ok = paginationSchema.safeParse({ limit: 50, offset: 0 });
  assert.equal(ok.success, true);
});
