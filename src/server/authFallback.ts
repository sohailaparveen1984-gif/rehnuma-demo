import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_QUERY_LIMIT,
  sanitizePlainText,
} from '../utils/security.ts';

/**
 * Server-side auth, enrollment, audit, settings, pub/sub live feed, and bounded store
 * used when Supabase env vars are not configured (and for real-time SSE fan-out across
 * both Supabase and local modes).
 */

export type RegistrationSource = 'website' | 'whatsapp' | 'walk_in';

export interface ServerAppointment {
  id: string;
  name: string;
  phone: string;
  department: string;
  preferredDate: string;
  notes: string;
  status: 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled';
  source: RegistrationSource;
  decisionNote?: string;
  updatedAt?: string;
  createdAt: string;
  createdAtMs: number;
  isDemo?: boolean;
}

export interface ServerMessage {
  id: string;
  name: string;
  phone: string;
  subject: 'General Enquiry' | 'Billing Estimate' | 'Patient Feedback' | 'Complaint';
  message: string;
  status: 'Open' | 'Reviewed';
  source: RegistrationSource;
  createdAt: string;
  createdAtMs: number;
  isDemo?: boolean;
}

export interface ServerEnrollment {
  id: string;
  name: string;
  roleLabel: string;
  phone: string;
  email: string;
  accessLevel: 'owner' | 'staff';
  status: 'active' | 'revoked';
  enrolledAt: string;
  createdAtMs: number;
}

export interface ServerAuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
  createdAtMs: number;
}

export interface ServerDeskSettings {
  whatsappNumber: string;
  deskLabel: string;
}

export type AdminRealtimeEvent =
  | { type: 'connected'; at: string }
  | { type: 'appointment_created'; record: ServerAppointment }
  | {
      type: 'appointment_updated';
      id: string;
      status: ServerAppointment['status'];
      decisionNote?: string;
      updatedAt?: string;
    }
  | { type: 'appointment_deleted'; id: string }
  | { type: 'message_created'; record: ServerMessage }
  | { type: 'message_updated'; id: string; status: ServerMessage['status'] }
  | { type: 'message_deleted'; id: string }
  | { type: 'enrollment_created'; record: ServerEnrollment }
  | { type: 'enrollment_updated'; id: string; status: ServerEnrollment['status'] }
  | { type: 'settings_updated'; settings: ServerDeskSettings }
  | { type: 'audit_created'; entry: ServerAuditLog };

interface StoredAdminCredential {
  email: string;
  salt: string;
  hash: string;
}

interface SessionRecord {
  email: string;
  name: string;
  enrollmentId?: string;
  role: 'admin';
  accessLevel: 'owner' | 'staff';
  expiresAt: number;
}

const MAX_RECORDS = 500;
const MAX_AUDIT_LOGS = 200;
const MAX_ENROLLMENTS = 100;
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

let claimedAdmin: StoredAdminCredential | null = null;
const activeSessions = new Map<string, SessionRecord>();
const eventListeners = new Set<(event: AdminRealtimeEvent) => void>();

const deskSettings: ServerDeskSettings = {
  whatsappNumber: '919457605483',
  deskLabel: 'Rehnuma Cosmos 24x7 Reception',
};

const enrollmentsStore: ServerEnrollment[] = [];
const auditLogsStore: ServerAuditLog[] = [];

const nowMs = Date.now();
const todayIso = new Date().toISOString().slice(0, 10);
const tomorrowIso = new Date(nowMs + 86400000).toISOString().slice(0, 10);

const appointmentsStore: ServerAppointment[] = [
  {
    id: 'RCH-DEMO-101',
    name: 'Sample Patient — Antenatal Visit',
    phone: '+91 94576 XXXXX',
    department: 'Maternity & Gynaecology',
    preferredDate: todayIso,
    notes: 'Demo entry for routine consultation scheduling preview.',
    status: 'Confirmed',
    source: 'website',
    createdAt: 'Today, 09:15',
    createdAtMs: nowMs - 3600_000,
    isDemo: true,
  },
  {
    id: 'RCH-DEMO-102',
    name: 'Sample Patient — Fever Evaluation',
    phone: '+91 90689 XXXXX',
    department: 'Respiratory & Infectious Disease',
    preferredDate: todayIso,
    notes: 'Demo entry illustrating blood panel and physician review request.',
    status: 'Scheduled',
    source: 'whatsapp',
    createdAt: 'Today, 10:40',
    createdAtMs: nowMs - 2400_000,
    isDemo: true,
  },
  {
    id: 'RCH-DEMO-103',
    name: 'Sample Patient — Thyroid Follow-up',
    phone: '+91 94576 XXXXX',
    department: 'Diabetes & Thyroid Care',
    preferredDate: tomorrowIso,
    notes: 'Demo entry showing upcoming consultation queue.',
    status: 'Scheduled',
    source: 'walk_in',
    createdAt: 'Yesterday, 17:20',
    createdAtMs: nowMs - 86400_000,
    isDemo: true,
  },
];

const messagesStore: ServerMessage[] = [
  {
    id: 'MSG-DEMO-201',
    name: 'Sample Enquiry — Diagnostics',
    phone: '+91 94576 XXXXX',
    subject: 'Billing Estimate',
    message: 'Demo message requesting approximate consultation and ECG estimate before visiting.',
    status: 'Open',
    source: 'whatsapp',
    createdAt: 'Today, 08:50',
    createdAtMs: nowMs - 4200_000,
    isDemo: true,
  },
  {
    id: 'MSG-DEMO-202',
    name: 'Sample Feedback — Cleanliness',
    phone: '+91 90689 XXXXX',
    subject: 'Patient Feedback',
    message: 'Demo feedback note highlighting short waiting time during morning OPD.',
    status: 'Reviewed',
    source: 'website',
    createdAt: 'Yesterday, 14:05',
    createdAtMs: nowMs - 90000_000,
    isDemo: true,
  },
];

// Atomic local disk persistence so records survive server restarts when Supabase env vars are unset
const DB_DIR = path.resolve(process.cwd(), '.runtime-db');
const DB_FILE = path.join(DB_DIR, 'hospital-db.json');

interface PersistedDatabase {
  appointments: ServerAppointment[];
  messages: ServerMessage[];
  enrollments: ServerEnrollment[];
  auditLogs: ServerAuditLog[];
  settings: ServerDeskSettings;
  savedAt: string;
}

function loadPersistedDatabase(): void {
  try {
    if (!fs.existsSync(DB_FILE)) return;
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
    if (Array.isArray(parsed.appointments) && parsed.appointments.length > 0) {
      appointmentsStore.length = 0;
      appointmentsStore.push(...parsed.appointments.slice(0, MAX_RECORDS));
    }
    if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
      messagesStore.length = 0;
      messagesStore.push(...parsed.messages.slice(0, MAX_RECORDS));
    }
    if (Array.isArray(parsed.enrollments)) {
      enrollmentsStore.length = 0;
      enrollmentsStore.push(...parsed.enrollments.slice(0, MAX_ENROLLMENTS));
    }
    if (Array.isArray(parsed.auditLogs)) {
      auditLogsStore.length = 0;
      auditLogsStore.push(...parsed.auditLogs.slice(0, MAX_AUDIT_LOGS));
    }
    if (parsed.settings?.whatsappNumber && parsed.settings?.deskLabel) {
      deskSettings.whatsappNumber = String(parsed.settings.whatsappNumber).replace(/[^\d]/g, '').slice(0, 15);
      deskSettings.deskLabel = sanitizePlainText(parsed.settings.deskLabel, 80);
    }
  } catch (err) {
    console.warn('[local-db] Could not restore persisted database:', err instanceof Error ? err.message : 'unknown');
  }
}

function persistDatabase(): void {
  try {
    if (!DB_DIR.startsWith(path.resolve(process.cwd()) + path.sep)) return;
    fs.mkdirSync(DB_DIR, { recursive: true, mode: 0o700 });
    const payload: PersistedDatabase = {
      appointments: appointmentsStore.slice(0, MAX_RECORDS),
      messages: messagesStore.slice(0, MAX_RECORDS),
      enrollments: enrollmentsStore.slice(0, MAX_ENROLLMENTS),
      auditLogs: auditLogsStore.slice(0, MAX_AUDIT_LOGS),
      settings: { ...deskSettings },
      savedAt: new Date().toISOString(),
    };
    const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Graceful no-op on read-only serverless filesystems
  }
}

loadPersistedDatabase();

export function subscribeAdminEvents(listener: (event: AdminRealtimeEvent) => void): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

export function broadcastAdminEvent(event: AdminRealtimeEvent): void {
  for (const listener of eventListeners) {
    try {
      listener(event);
    } catch {
      // Ignore individual disconnected client errors
    }
  }
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Temporary passwordless enrollment mode is active while ADMIN_PASSWORD is unset.
 * Setting ADMIN_PASSWORD in environment variables later locks the desk behind passwords automatically.
 */
export function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD?.trim());
}

export function isPasswordLockEnabled(): boolean {
  return isEnvAdminConfigured();
}

export function isSetupRequired(): boolean {
  return !isEnvAdminConfigured() && claimedAdmin === null;
}

export function claimInitialAdmin(email: string, password: string): { ok: boolean; error?: string } {
  if (isEnvAdminConfigured()) {
    return { ok: false, error: 'Admin access is already configured via environment variables.' };
  }
  if (claimedAdmin !== null) {
    return { ok: false, error: 'Initial admin setup has already been completed.' };
  }
  const normalizedEmail = email.trim().toLowerCase();
  const { salt, hash } = hashPassword(password);
  claimedAdmin = { email: normalizedEmail, salt, hash };
  return { ok: true };
}

export function verifyLocalAdmin(email: string, password: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (envPass) {
    const emailOk = envEmail ? safeEqualText(normalizedEmail, envEmail) : normalizedEmail.includes('@');
    const passOk = safeEqualText(password, envPass);
    return emailOk && passOk;
  }

  if (!claimedAdmin) return false;
  if (!safeEqualText(normalizedEmail, claimedAdmin.email)) return false;
  const candidate = hashPassword(password, claimedAdmin.salt);
  return safeEqualHex(candidate.hash, claimedAdmin.hash);
}

export function enrollLocalAdmin(input: {
  id?: string;
  name: string;
  roleLabel: string;
  phone: string;
  email: string;
  accessLevel?: 'owner' | 'staff';
}): ServerEnrollment {
  const hasOwner = enrollmentsStore.some((item) => item.accessLevel === 'owner');
  const record: ServerEnrollment = {
    id: input.id ?? `ADM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    name: sanitizePlainText(input.name, 120),
    roleLabel: sanitizePlainText(input.roleLabel, 80),
    phone: sanitizePlainText(input.phone, 24),
    email: sanitizePlainText(input.email, 160).toLowerCase(),
    accessLevel: input.accessLevel ?? (hasOwner ? 'staff' : 'owner'),
    status: 'active',
    enrolledAt: `Today, ${formatTimeNow()}`,
    createdAtMs: Date.now(),
  };
  enrollmentsStore.unshift(record);
  if (enrollmentsStore.length > MAX_ENROLLMENTS) {
    enrollmentsStore.length = MAX_ENROLLMENTS;
  }
  persistDatabase();
  broadcastAdminEvent({ type: 'enrollment_created', record });
  return record;
}

export function listLocalEnrollments(limit = MAX_QUERY_LIMIT): ServerEnrollment[] {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_QUERY_LIMIT);
  return enrollmentsStore.slice(0, safeLimit);
}

export function updateLocalEnrollmentStatus(
  id: string,
  status: ServerEnrollment['status']
): ServerEnrollment | null {
  const target = enrollmentsStore.find((item) => item.id === id);
  if (!target) return null;
  target.status = status;
  if (status === 'revoked') {
    for (const [sid, session] of activeSessions.entries()) {
      if (session.enrollmentId === id) activeSessions.delete(sid);
    }
  }
  persistDatabase();
  broadcastAdminEvent({ type: 'enrollment_updated', id, status });
  return target;
}

export function isLocalEnrollmentActive(enrollmentId: string | undefined): boolean {
  if (!enrollmentId) return true;
  const target = enrollmentsStore.find((item) => item.id === enrollmentId);
  return target ? target.status === 'active' : true;
}

export function createSessionToken(input: {
  email: string;
  name: string;
  enrollmentId?: string;
  accessLevel?: 'owner' | 'staff';
}): { token: string; expiresAt: number } {
  const id = crypto.randomBytes(24).toString('hex');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(id)
    .digest('hex');
  const token = `${id}.${signature}`;
  const expiresAt = Date.now() + SESSION_TTL_MS;

  const now = Date.now();
  for (const [k, s] of activeSessions.entries()) {
    if (s.expiresAt <= now) activeSessions.delete(k);
  }
  activeSessions.set(id, {
    email: input.email.trim().toLowerCase(),
    name: sanitizePlainText(input.name, 120),
    enrollmentId: input.enrollmentId,
    role: 'admin',
    accessLevel: input.accessLevel ?? 'staff',
    expiresAt,
  });
  return { token, expiresAt };
}

export function verifySessionToken(rawToken: string | undefined): SessionRecord | null {
  if (!rawToken) return null;
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;
  const [id, sig] = parts;
  if (!id || !sig) return null;

  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(id)
    .digest('hex');
  if (!safeEqualHex(sig, expected)) return null;

  const session = activeSessions.get(id);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    activeSessions.delete(id);
    return null;
  }
  return session;
}

export function revokeSessionToken(rawToken: string | undefined): void {
  if (!rawToken) return;
  const [id] = rawToken.split('.');
  if (id) activeSessions.delete(id);
}

export function addAuditLog(input: {
  actor: string;
  action: string;
  target: string;
  detail: string;
}): ServerAuditLog {
  const entry: ServerAuditLog = {
    id: `AUD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    actor: sanitizePlainText(input.actor, 140),
    action: sanitizePlainText(input.action, 80),
    target: sanitizePlainText(input.target, 80),
    detail: sanitizePlainText(input.detail, 500),
    createdAt: formatTimeNow(),
    createdAtMs: Date.now(),
  };
  auditLogsStore.unshift(entry);
  if (auditLogsStore.length > MAX_AUDIT_LOGS) {
    auditLogsStore.length = MAX_AUDIT_LOGS;
  }
  persistDatabase();
  broadcastAdminEvent({ type: 'audit_created', entry });
  return entry;
}

export function listLocalAuditLogs(limit = MAX_QUERY_LIMIT): ServerAuditLog[] {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_QUERY_LIMIT);
  return auditLogsStore.slice(0, safeLimit);
}

export function getLocalDeskSettings(): ServerDeskSettings {
  return { ...deskSettings };
}

export function updateLocalDeskSettings(next: ServerDeskSettings): ServerDeskSettings {
  deskSettings.whatsappNumber = next.whatsappNumber.replace(/[^\d]/g, '').slice(0, 15);
  deskSettings.deskLabel = sanitizePlainText(next.deskLabel, 80);
  persistDatabase();
  broadcastAdminEvent({ type: 'settings_updated', settings: { ...deskSettings } });
  return { ...deskSettings };
}

export function addAppointmentRecord(input: {
  id?: string;
  name: string;
  phone: string;
  department: string;
  preferredDate: string;
  notes: string;
  source?: RegistrationSource;
}): ServerAppointment {
  const record: ServerAppointment = {
    id: input.id ?? `RCH-${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 9)}`,
    name: sanitizePlainText(input.name, 120),
    phone: sanitizePlainText(input.phone, 24),
    department: sanitizePlainText(input.department, 80),
    preferredDate: input.preferredDate,
    notes: sanitizePlainText(input.notes, 500),
    status: 'Scheduled',
    source: input.source ?? 'website',
    createdAt: `Today, ${formatTimeNow()}`,
    createdAtMs: Date.now(),
  };
  appointmentsStore.unshift(record);
  if (appointmentsStore.length > MAX_RECORDS) {
    appointmentsStore.length = MAX_RECORDS;
  }
  persistDatabase();
  broadcastAdminEvent({ type: 'appointment_created', record });
  return record;
}

export function addMessageRecord(input: {
  id?: string;
  name: string;
  phone: string;
  subject: ServerMessage['subject'];
  message: string;
  source?: RegistrationSource;
}): ServerMessage {
  const record: ServerMessage = {
    id: input.id ?? `MSG-${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 9)}`,
    name: sanitizePlainText(input.name, 120),
    phone: sanitizePlainText(input.phone, 24),
    subject: input.subject,
    message: sanitizePlainText(input.message, 1500),
    status: 'Open',
    source: input.source ?? 'website',
    createdAt: `Today, ${formatTimeNow()}`,
    createdAtMs: Date.now(),
  };
  messagesStore.unshift(record);
  if (messagesStore.length > MAX_RECORDS) {
    messagesStore.length = MAX_RECORDS;
  }
  persistDatabase();
  broadcastAdminEvent({ type: 'message_created', record });
  return record;
}

export function listLocalPaginatedRecords(limit = MAX_QUERY_LIMIT, offset = 0) {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_QUERY_LIMIT);
  const safeOffset = Math.max(0, Math.floor(offset));
  return {
    appointments: appointmentsStore
      .slice()
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(safeOffset, safeOffset + safeLimit),
    messages: messagesStore
      .slice()
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(safeOffset, safeOffset + safeLimit),
    totalAppointments: appointmentsStore.length,
    totalMessages: messagesStore.length,
  };
}

export function getAppointmentRecordById(id: string): ServerAppointment | null {
  return appointmentsStore.find((a) => a.id.toUpperCase() === id.trim().toUpperCase()) ?? null;
}

export function updateAppointmentStatus(
  id: string,
  status: ServerAppointment['status'],
  decisionNote?: string
): ServerAppointment | null {
  const item = appointmentsStore.find((a) => a.id.toUpperCase() === id.trim().toUpperCase());
  if (!item) return null;
  item.status = status;
  item.updatedAt = new Date().toISOString();
  if (decisionNote !== undefined) {
    item.decisionNote = sanitizePlainText(decisionNote, 300);
  }
  persistDatabase();
  broadcastAdminEvent({
    type: 'appointment_updated',
    id: item.id,
    status,
    decisionNote: item.decisionNote,
    updatedAt: item.updatedAt,
  });
  return item;
}

const DECISION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function createAppointmentDecisionParams(
  refId: string,
  action: 'accept' | 'reject'
): { ref: string; action: 'accept' | 'reject'; exp: number; sig: string } {
  const cleanRef = refId.trim().toUpperCase();
  const exp = Date.now() + DECISION_TTL_MS;
  const payload = `${cleanRef}:${action}:${exp}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
  return { ref: cleanRef, action, exp, sig };
}

export function verifyAppointmentDecisionParams(
  refId: string,
  action: string,
  expRaw: string,
  sigRaw: string
): { ok: true; ref: string; action: 'accept' | 'reject' } | { ok: false; error: string } {
  const cleanRef = refId.trim().toUpperCase();
  if (!/^RCH-[A-Z0-9-]{3,30}$/.test(cleanRef)) {
    return { ok: false, error: 'Invalid registration reference.' };
  }
  if (action !== 'accept' && action !== 'reject') {
    return { ok: false, error: 'Invalid decision action.' };
  }
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return { ok: false, error: 'This decision link has expired. Please use the Admin Desk instead.' };
  }
  if (!sigRaw || !/^[0-9a-f]{64}$/i.test(sigRaw)) {
    return { ok: false, error: 'Invalid security signature.' };
  }
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${cleanRef}:${action}:${exp}`)
    .digest('hex');
  if (!safeEqualHex(sigRaw.toLowerCase(), expected)) {
    return { ok: false, error: 'Verification failed. This link may have been modified.' };
  }
  return { ok: true, ref: cleanRef, action };
}

export function deleteAppointmentRecord(id: string): boolean {
  const idx = appointmentsStore.findIndex((a) => a.id === id);
  if (idx === -1) return false;
  appointmentsStore.splice(idx, 1);
  persistDatabase();
  broadcastAdminEvent({ type: 'appointment_deleted', id });
  return true;
}

export function updateMessageStatus(
  id: string,
  status: ServerMessage['status']
): ServerMessage | null {
  const item = messagesStore.find((m) => m.id === id);
  if (!item) return null;
  item.status = status;
  persistDatabase();
  broadcastAdminEvent({ type: 'message_updated', id, status });
  return item;
}

export function deleteMessageRecord(id: string): boolean {
  const idx = messagesStore.findIndex((m) => m.id === id);
  if (idx === -1) return false;
  messagesStore.splice(idx, 1);
  persistDatabase();
  broadcastAdminEvent({ type: 'message_deleted', id });
  return true;
}

export function getLocalDatabaseSnapshot() {
  return {
    exportedAt: new Date().toISOString(),
    backend: 'persistent-local-db' as const,
    counts: {
      appointments: appointmentsStore.length,
      messages: messagesStore.length,
      team: enrollmentsStore.length,
      activities: auditLogsStore.length,
    },
    settings: { ...deskSettings },
    appointments: appointmentsStore.slice().sort((a, b) => b.createdAtMs - a.createdAtMs),
    messages: messagesStore.slice().sort((a, b) => b.createdAtMs - a.createdAtMs),
    team: enrollmentsStore.slice(),
    activities: auditLogsStore.slice(),
  };
}
