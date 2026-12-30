import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { MAX_QUERY_LIMIT } from '../utils/security.ts';
import type { RegistrationSource, ServerDeskSettings } from './authFallback.ts';

/**
 * Server-side Supabase Admin client for production PostgreSQL persistence & RLS-backed queries.
 * Uses private server-only env vars (never VITE_ or NEXT_PUBLIC_).
 */

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifySupabaseAdminBearer(
  authHeader: string | undefined
): Promise<{ ok: boolean; userId?: string; email?: string; error?: string }> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { ok: false, error: 'Database auth is not configured.' };

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Missing authorization token.' };
  }
  const token = authHeader.slice(7).trim();
  if (!token) return { ok: false, error: 'Invalid authorization token.' };

  try {
    const { data: authData, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return { ok: false, error: 'Session expired or invalid.' };
    }

    if (!authData.user.email_confirmed_at) {
      return { ok: false, error: 'Email verification is required before admin access.' };
    }

    const { data: profile, error: profileErr } = await admin
      .from('profiles')
      .select('role, is_admin')
      .eq('user_id', authData.user.id)
      .limit(1)
      .single();

    if (profileErr || !profile || profile.role !== 'admin' || profile.is_admin !== true) {
      return { ok: false, error: 'Admin privileges required.' };
    }

    return { ok: true, userId: authData.user.id, email: authData.user.email ?? undefined };
  } catch (err) {
    console.error('[supabase-admin] Verification error:', err instanceof Error ? err.message : 'unknown');
    return { ok: false, error: 'Unable to verify admin session.' };
  }
}

export async function listSupabasePaginatedRecords(limit = MAX_QUERY_LIMIT, offset = 0) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error('Supabase admin client unavailable');

  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_QUERY_LIMIT);
  const safeOffset = Math.max(0, Math.floor(offset));

  const [appointmentsRes, messagesRes] = await Promise.all([
    admin
      .from('appointments')
      .select('id, reference_id, patient_name, phone, department, preferred_date, notes, status, source, decision_note, updated_at, created_at')
      .order('created_at', { ascending: false })
      .range(safeOffset, safeOffset + safeLimit - 1)
      .limit(safeLimit),
    admin
      .from('contact_messages')
      .select('id, reference_id, sender_name, phone, subject, message, status, source, created_at')
      .order('created_at', { ascending: false })
      .range(safeOffset, safeOffset + safeLimit - 1)
      .limit(safeLimit),
  ]);

  if (appointmentsRes.error) throw appointmentsRes.error;
  if (messagesRes.error) throw messagesRes.error;

  return {
    appointments: (appointmentsRes.data ?? []).map((row) => ({
      id: row.reference_id || row.id,
      name: row.patient_name,
      phone: row.phone,
      department: row.department,
      preferredDate: row.preferred_date,
      notes: row.notes ?? '',
      status: row.status,
      source: (row.source as RegistrationSource) || 'website',
      decisionNote: row.decision_note ?? '',
      updatedAt: row.updated_at || row.created_at,
      createdAt: new Date(row.created_at).toLocaleString('en-IN'),
    })),
    messages: (messagesRes.data ?? []).map((row) => ({
      id: row.reference_id || row.id,
      name: row.sender_name,
      phone: row.phone,
      subject: row.subject,
      message: row.message,
      status: row.status,
      source: (row.source as RegistrationSource) || 'website',
      createdAt: new Date(row.created_at).toLocaleString('en-IN'),
    })),
  };
}

export async function getSupabaseAppointmentByRef(refId: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const cleanRef = refId.trim().toUpperCase();
  const { data, error } = await admin
    .from('appointments')
    .select('reference_id, patient_name, phone, department, preferred_date, status, decision_note, updated_at, created_at')
    .eq('reference_id', cleanRef)
    .limit(1)
    .single();
  if (error || !data) return null;
  return {
    id: data.reference_id,
    name: data.patient_name,
    phone: data.phone,
    department: data.department,
    preferredDate: data.preferred_date,
    status: data.status as 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled',
    decisionNote: data.decision_note ?? '',
    updatedAt: data.updated_at || data.created_at,
  };
}

export async function createSupabaseEnrollment(input: {
  enrollmentId: string;
  name: string;
  roleLabel: string;
  phone: string;
  email: string;
}) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error('Supabase admin client unavailable');

  const { count } = await admin
    .from('admin_enrollments')
    .select('id', { count: 'exact', head: true })
    .eq('access_level', 'owner');

  const accessLevel: 'owner' | 'staff' = (count ?? 0) === 0 ? 'owner' : 'staff';

  const { data, error } = await admin
    .from('admin_enrollments')
    .insert({
      enrollment_id: input.enrollmentId,
      full_name: input.name,
      role_label: input.roleLabel,
      phone: input.phone,
      email: input.email,
      access_level: accessLevel,
      status: 'active',
    })
    .select('enrollment_id, full_name, role_label, phone, email, access_level, status, created_at')
    .single();

  if (error || !data) throw error ?? new Error('Unable to save enrollment.');

  return {
    id: data.enrollment_id,
    name: data.full_name,
    roleLabel: data.role_label,
    phone: data.phone,
    email: data.email ?? '',
    accessLevel: data.access_level as 'owner' | 'staff',
    status: data.status as 'active' | 'revoked',
    enrolledAt: new Date(data.created_at).toLocaleString('en-IN'),
    createdAtMs: new Date(data.created_at).getTime(),
  };
}

export async function isSupabaseEnrollmentActive(enrollmentId: string): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from('admin_enrollments')
    .select('status')
    .eq('enrollment_id', enrollmentId)
    .limit(1)
    .single();
  if (error || !data) return false;
  return data.status === 'active';
}

export async function listSupabaseEnrollments(limit = MAX_QUERY_LIMIT) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error('Supabase admin client unavailable');
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_QUERY_LIMIT);

  const { data, error } = await admin
    .from('admin_enrollments')
    .select('enrollment_id, full_name, role_label, phone, email, access_level, status, created_at')
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.enrollment_id,
    name: row.full_name,
    roleLabel: row.role_label,
    phone: row.phone,
    email: row.email ?? '',
    accessLevel: row.access_level as 'owner' | 'staff',
    status: row.status as 'active' | 'revoked',
    enrolledAt: new Date(row.created_at).toLocaleString('en-IN'),
  }));
}

export async function updateSupabaseEnrollmentStatus(
  enrollmentId: string,
  status: 'active' | 'revoked'
) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error('Supabase admin client unavailable');
  const { data, error } = await admin
    .from('admin_enrollments')
    .update({ status })
    .eq('enrollment_id', enrollmentId)
    .select('enrollment_id, status')
    .single();
  if (error || !data) return null;
  return { id: data.enrollment_id, status: data.status as 'active' | 'revoked' };
}

export async function insertSupabaseAuditLog(input: {
  actor: string;
  action: string;
  target: string;
  detail: string;
}) {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('audit_logs')
    .insert({
      actor: input.actor.slice(0, 140),
      action: input.action.slice(0, 80),
      target: input.target.slice(0, 80),
      detail: input.detail.slice(0, 500),
    })
    .select('id, actor, action, target, detail, created_at')
    .single();
  if (error || !data) return null;
  return {
    id: String(data.id).slice(0, 12),
    actor: data.actor,
    action: data.action,
    target: data.target,
    detail: data.detail,
    createdAt: new Date(data.created_at).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
  };
}

export async function listSupabaseAuditLogs(limit = MAX_QUERY_LIMIT) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error('Supabase admin client unavailable');
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_QUERY_LIMIT);

  const { data, error } = await admin
    .from('audit_logs')
    .select('id, actor, action, target, detail, created_at')
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: String(row.id).slice(0, 12),
    actor: row.actor,
    action: row.action,
    target: row.target,
    detail: row.detail,
    createdAt: new Date(row.created_at).toLocaleString('en-IN'),
  }));
}

export async function getSupabaseDeskSettings(): Promise<ServerDeskSettings | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('hospital_settings')
    .select('whatsapp_number, desk_label')
    .eq('id', 'default')
    .limit(1)
    .single();
  if (error || !data) return null;
  return {
    whatsappNumber: data.whatsapp_number,
    deskLabel: data.desk_label,
  };
}

export async function upsertSupabaseDeskSettings(next: ServerDeskSettings): Promise<ServerDeskSettings> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error('Supabase admin client unavailable');
  const cleanNumber = next.whatsappNumber.replace(/[^\d]/g, '').slice(0, 15);
  const { data, error } = await admin
    .from('hospital_settings')
    .upsert({
      id: 'default',
      whatsapp_number: cleanNumber,
      desk_label: next.deskLabel,
      updated_at: new Date().toISOString(),
    })
    .select('whatsapp_number, desk_label')
    .single();
  if (error || !data) throw error ?? new Error('Unable to save settings.');
  return {
    whatsappNumber: data.whatsapp_number,
    deskLabel: data.desk_label,
  };
}
