import DOMPurify from 'dompurify';
import { z } from 'zod';

/**
 * Shared security, XSS sanitization, PII stripping, password policy,
 * and Zod validation schemas used across both browser and server.
 */

export const MAX_QUERY_LIMIT = 50;

export const ALLOWED_DEPARTMENTS = [
  'Emergency & Critical Care',
  'Maternity & Gynaecology',
  'General Medicine',
  'Surgery',
  'Diabetes & Thyroid Care',
  'Respiratory & Infectious Disease',
  'Pathology & Diagnostics',
  'In-house Pharmacy',
] as const;

export const CONTACT_SUBJECTS = [
  'General Enquiry',
  'Billing Estimate',
  'Patient Feedback',
  'Complaint',
] as const;

export const APPOINTMENT_STATUSES = ['Scheduled', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'] as const;
export const MESSAGE_STATUSES = ['Open', 'Reviewed'] as const;
export const REGISTRATION_SOURCES = ['website', 'whatsapp', 'walk_in'] as const;
export const ENROLLMENT_ROLES = ['owner', 'staff'] as const;
export const ENROLLMENT_STATUSES = ['active', 'revoked'] as const;

export const appointmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter the patient’s full name.')
    .max(120, 'Name must be under 120 characters.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => {
        const digits = val.replace(/[^\d]/g, '');
        return digits.length >= 10 && digits.length <= 13;
      },
      { message: 'Enter a valid 10-digit mobile number (with or without +91).' }
    ),
  department: z
    .string()
    .trim()
    .min(2, 'Please select a department.')
    .max(80, 'Invalid department name.'),
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid appointment date (YYYY-MM-DD).'),
  notes: z.string().trim().max(500, 'Notes must be under 500 characters.').optional().default(''),
  source: z.enum(REGISTRATION_SOURCES).optional().default('website'),
});

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please provide your name.')
    .max(120, 'Name must be under 120 characters.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => {
        const digits = val.replace(/[^\d]/g, '');
        return digits.length >= 10 && digits.length <= 13;
      },
      { message: 'Enter a valid phone number so reception can respond.' }
    ),
  subject: z.enum(CONTACT_SUBJECTS),
  message: z
    .string()
    .trim()
    .min(10, 'Please enter at least 10 characters describing your enquiry or concern.')
    .max(1500, 'Message must be under 1,500 characters.'),
  source: z.enum(REGISTRATION_SOURCES).optional().default('website'),
});

export const generateSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, 'Prompt is required.')
    .max(2000, 'Prompt must be under 2,000 characters.'),
  stream: z.boolean().optional().default(false),
});

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password must be under 128 characters.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/\d/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one symbol (e.g. !@#$%).');

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const adminSetupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(160),
  password: passwordSchema,
});

export const appointmentStatusSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
  decisionNote: z.string().trim().max(300, 'Decision note must be under 300 characters.').optional(),
});

export const messageStatusSchema = z.object({
  status: z.enum(MESSAGE_STATUSES),
});

export const adminEnrollSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name.')
    .max(120, 'Name must be under 120 characters.'),
  roleLabel: z
    .string()
    .trim()
    .min(2, 'Please select or enter your desk role.')
    .max(80, 'Role must be under 80 characters.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => {
        const digits = val.replace(/[^\d]/g, '');
        return digits.length >= 10 && digits.length <= 13;
      },
      { message: 'Enter a valid 10-digit mobile / WhatsApp number.' }
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .optional()
    .default('')
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Enter a valid email address or leave it blank.',
    }),
});

export const enrollmentStatusSchema = z.object({
  status: z.enum(ENROLLMENT_STATUSES),
});

export const whatsappSettingsSchema = z.object({
  whatsappNumber: z
    .string()
    .trim()
    .refine(
      (val) => {
        const digits = val.replace(/[^\d]/g, '');
        return digits.length >= 10 && digits.length <= 15;
      },
      { message: 'Enter a valid WhatsApp number (10 to 15 digits).' }
    ),
  deskLabel: z
    .string()
    .trim()
    .min(2, 'Enter a short desk label.')
    .max(80, 'Desk label must be under 80 characters.'),
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_QUERY_LIMIT).default(MAX_QUERY_LIMIT),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});

/**
 * Strip common HTML tags & dangerous characters for plain-text rendering
 * or server-side normalization.
 */
export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizePlainText(input: string, maxLength = 1500): string {
  const trimmed = String(input ?? '').slice(0, maxLength);
  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    return DOMPurify.sanitize(trimmed, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
  }
  return trimmed.replace(/<[^>]*>/g, '').replaceAll('\0', '').trim();
}

export function sanitizeRichHtml(html: string): string {
  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    return DOMPurify.sanitize(String(html ?? ''), {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
    });
  }
  return escapeHtml(String(html ?? ''));
}

export function isSafeUrl(rawUrl: string): boolean {
  const value = String(rawUrl ?? '').trim();
  if (!value) return false;
  if (value.startsWith('#') || value.startsWith('/')) return true;
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'tel:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

/**
 * Strips emails, phone numbers, Aadhaar/PAN-like IDs, card numbers,
 * and password/token patterns before forwarding text to AI models.
 */
export function stripPii(text: string): string {
  return String(text ?? '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email-removed]')
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone-removed]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[id-removed]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[id-removed]')
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[number-removed]')
    .replace(/\b(password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]\s*\S+/gi, '$1=[redacted]')
    .trim();
}

export interface PasswordStrengthCheck {
  valid: boolean;
  checks: {
    length: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    symbol: boolean;
  };
}

export function validatePasswordStrength(password: string): PasswordStrengthCheck {
  const checks = {
    length: password.length >= 12,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  return {
    valid: Object.values(checks).every(Boolean),
    checks,
  };
}
