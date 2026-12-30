import {
  AppointmentRecord,
  ContactMessageRecord,
  DOCTORS,
  RouteId,
  ROUTES,
} from '../data/hospital';
import {
  appointmentSchema,
  contactSchema,
  sanitizePlainText,
} from './security';

const VALID_ROUTE_IDS = new Set<RouteId>(ROUTES.map((r) => r.id));

export function parseHashRoute(hash: string): RouteId {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase().split('?')[0];
  if (VALID_ROUTE_IDS.has(cleaned as RouteId)) {
    return cleaned as RouteId;
  }
  return 'home';
}

export function formatRouteHash(route: RouteId): string {
  return `#${route}`;
}

export interface AppointmentInput {
  name: string;
  phone: string;
  department: string;
  preferredDate: string;
  notes: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  errors: Partial<Record<keyof T, string>>;
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function validateAppointment(
  input: AppointmentInput,
  todayIso: string = new Date().toISOString().slice(0, 10)
): ValidationResult<AppointmentInput> {
  const errors: Partial<Record<keyof AppointmentInput, string>> = {};
  const parsed = appointmentSchema.safeParse({
    ...input,
    name: sanitizePlainText(input.name, 120),
    phone: sanitizePlainText(input.phone, 24),
    department: sanitizePlainText(input.department, 80),
    notes: sanitizePlainText(input.notes ?? '', 500),
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof AppointmentInput | undefined;
      if (key && !errors[key]) {
        errors[key] = issue.message;
      }
    }
  }

  if (!errors.preferredDate && input.preferredDate.trim() < todayIso) {
    errors.preferredDate = 'Preferred date cannot be in the past.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface ContactInput {
  name: string;
  phone: string;
  subject: ContactMessageRecord['subject'];
  message: string;
}

export function validateContactForm(input: ContactInput): ValidationResult<ContactInput> {
  const errors: Partial<Record<keyof ContactInput, string>> = {};
  const parsed = contactSchema.safeParse({
    ...input,
    name: sanitizePlainText(input.name, 120),
    phone: sanitizePlainText(input.phone, 24),
    message: sanitizePlainText(input.message, 1500),
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof ContactInput | undefined;
      if (key && !errors[key]) {
        errors[key] = issue.message;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateReferenceId(prefix: string, count: number): string {
  const serial = String(100 + count + 1).padStart(3, '0');
  return `${prefix}-${serial}`;
}

export interface AdminMetrics {
  todayAppointments: number;
  activeDoctors: number;
  patientsThisMonth: number;
  pendingMessages: number;
  totalAppointments: number;
}

export function computeAdminMetrics(
  appointments: AppointmentRecord[],
  messages: ContactMessageRecord[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): AdminMetrics {
  const todayAppointments = appointments.filter((a) => a.preferredDate === todayIso).length;
  const activeDoctors = DOCTORS.length;
  const currentMonth = todayIso.slice(0, 7);
  const patientsThisMonth = appointments.filter((a) =>
    a.preferredDate.startsWith(currentMonth)
  ).length;
  const pendingMessages = messages.filter((m) => m.status === 'Open').length;

  return {
    todayAppointments,
    activeDoctors,
    patientsThisMonth,
    pendingMessages,
    totalAppointments: appointments.length,
  };
}

export function safeLoadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSaveJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-browsing errors cleanly
  }
}
