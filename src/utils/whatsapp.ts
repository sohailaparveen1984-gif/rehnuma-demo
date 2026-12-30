import type { AppointmentRecord, ContactMessageRecord } from '../data/hospital.ts';
import { isSafeUrl, sanitizePlainText } from './security.ts';

export const DEFAULT_WHATSAPP_NUMBER = '919457605483';

/**
 * Normalizes a phone number into digits suitable for wa.me links.
 * Prepends India country code (91) for 10-digit numbers.
 */
export function normalizeWhatsAppDigits(raw: string): string {
  const digits = String(raw ?? '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function buildSafeWaLink(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone) || DEFAULT_WHATSAPP_NUMBER;
  const encoded = encodeURIComponent(message.slice(0, 1800));
  const candidate = `https://wa.me/${digits}?text=${encoded}`;
  return isSafeUrl(candidate) ? candidate : `https://wa.me/${DEFAULT_WHATSAPP_NUMBER}`;
}

export interface OwnerDecisionLinks {
  acceptUrl?: string;
  rejectUrl?: string;
  trackUrl?: string;
}

export function buildAppointmentWhatsAppUrl(
  record: Pick<AppointmentRecord, 'id' | 'name' | 'phone' | 'department' | 'preferredDate' | 'notes'>,
  hospitalWhatsApp: string = DEFAULT_WHATSAPP_NUMBER,
  decisionLinks?: OwnerDecisionLinks
): string {
  const lines = [
    '*New Patient Registration — Rehnuma Cosmos Hospital*',
    `Ref: ${sanitizePlainText(record.id, 40)}`,
    `Patient: ${sanitizePlainText(record.name, 120)}`,
    `Mobile: ${sanitizePlainText(record.phone, 24)}`,
    `Department: ${sanitizePlainText(record.department, 80)}`,
    `Preferred Date: ${sanitizePlainText(record.preferredDate, 20)}`,
  ];
  const notes = sanitizePlainText(record.notes ?? '', 500);
  if (notes) {
    lines.push(`Notes: ${notes}`);
  }
  if (decisionLinks?.acceptUrl && isSafeUrl(decisionLinks.acceptUrl)) {
    lines.push('', `ACCEPT registration: ${decisionLinks.acceptUrl}`);
  }
  if (decisionLinks?.rejectUrl && isSafeUrl(decisionLinks.rejectUrl)) {
    lines.push(`REJECT registration: ${decisionLinks.rejectUrl}`);
  }
  if (!decisionLinks?.acceptUrl && !decisionLinks?.rejectUrl) {
    lines.push('Please review and accept or reject this registration from the Admin Desk.');
  }
  return buildSafeWaLink(hospitalWhatsApp, lines.join('\n'));
}

export function buildContactWhatsAppUrl(
  record: Pick<ContactMessageRecord, 'id' | 'name' | 'phone' | 'subject' | 'message'>,
  hospitalWhatsApp: string = DEFAULT_WHATSAPP_NUMBER
): string {
  const lines = [
    '*Rehnuma Cosmos Hospital — Patient Enquiry*',
    `Ref: ${sanitizePlainText(record.id, 40)}`,
    `Name: ${sanitizePlainText(record.name, 120)}`,
    `Mobile: ${sanitizePlainText(record.phone, 24)}`,
    `Category: ${sanitizePlainText(record.subject, 60)}`,
    `Message: ${sanitizePlainText(record.message, 1000)}`,
  ];
  return buildSafeWaLink(hospitalWhatsApp, lines.join('\n'));
}

export function getPatientDecisionMessage(
  status: AppointmentRecord['status'],
  department: string,
  preferredDate: string
): string {
  const cleanDept = sanitizePlainText(department, 80);
  const cleanDate = sanitizePlainText(preferredDate, 20);
  switch (status) {
    case 'Confirmed':
      return `Your registration for ${cleanDept} on ${cleanDate} has been ACCEPTED by Rehnuma Cosmos Hospital. Please arrive 15 minutes early at reception.`;
    case 'Rejected':
      return `Your registration request for ${cleanDept} on ${cleanDate} could not be accepted at this time. Please call +91 94576 05483 to reschedule or ask for another slot.`;
    case 'Completed':
      return `Your visit for ${cleanDept} on ${cleanDate} has been marked completed. Thank you for choosing Rehnuma Cosmos Hospital.`;
    case 'Cancelled':
      return `Your registration for ${cleanDept} on ${cleanDate} has been cancelled. Call +91 94576 05483 if you need to rebook.`;
    default:
      return `Your registration is successful and has been sent to Rehnuma Cosmos Hospital for review. You will be notified here once it is accepted or rejected.`;
  }
}

export function buildAdminAppointmentReplyUrl(
  record: Pick<AppointmentRecord, 'id' | 'name' | 'phone' | 'department' | 'preferredDate' | 'status'>
): string {
  const ref = sanitizePlainText(record.id, 40);
  const name = sanitizePlainText(record.name, 120);
  const dept = sanitizePlainText(record.department, 80);
  const date = sanitizePlainText(record.preferredDate, 20);
  const statusHeadline =
    record.status === 'Confirmed'
      ? 'Registration ACCEPTED'
      : record.status === 'Rejected'
        ? 'Registration REJECTED'
        : `Status: ${sanitizePlainText(record.status, 30)}`;
  const statusBody = getPatientDecisionMessage(record.status, dept, date);

  const lines = [
    `*Rehnuma Cosmos Hospital — ${statusHeadline}*`,
    `Hello ${name},`,
    `Ref: ${ref}`,
    statusBody,
    'Helpline: +91 94576 05483 / +91 90689 79904',
  ];
  return buildSafeWaLink(record.phone, lines.join('\n'));
}

export function buildAdminMessageReplyUrl(
  record: Pick<ContactMessageRecord, 'id' | 'name' | 'phone' | 'subject' | 'status'>
): string {
  const lines = [
    `Hello ${sanitizePlainText(record.name, 120)},`,
    `Thank you for contacting Rehnuma Cosmos Hospital regarding your ${sanitizePlainText(record.subject, 60).toLowerCase()} (Ref: ${sanitizePlainText(record.id, 40)}).`,
    `Status: ${sanitizePlainText(record.status, 30)}.`,
    'How can our reception team assist you further?',
  ];
  return buildSafeWaLink(record.phone, lines.join('\n'));
}

/**
 * Safely escapes a CSV cell and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, CR) so exported files are safe to open in Excel/Sheets.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replaceAll('\0', '');
  const trimmed = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = trimmed.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}
