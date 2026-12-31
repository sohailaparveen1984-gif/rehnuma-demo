import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  adminEnrollSchema,
  adminLoginSchema,
  adminSetupSchema,
  appointmentSchema,
  appointmentStatusSchema,
  contactSchema,
  enrollmentStatusSchema,
  escapeHtml,
  generateSchema,
  isSafeUrl,
  messageStatusSchema,
  paginationSchema,
  whatsappSettingsSchema,
} from './src/utils/security.ts';
import {
  buildAdminAppointmentReplyUrl,
  buildAppointmentWhatsAppUrl,
  getPatientDecisionMessage,
} from './src/utils/whatsapp.ts';
import { checkRateLimit, extractClientIp } from './src/server/rateLimit.ts';
import {
  runSafeGeminiGeneration,
  streamSafeGeminiGeneration,
} from './src/server/geminiProxy.ts';
import {
  createSupabaseEnrollment,
  getSupabaseAdminClient,
  getSupabaseAppointmentByRef,
  getSupabaseDeskSettings,
  insertSupabaseAuditLog,
  isSupabaseConfigured,
  isSupabaseEnrollmentActive,
  listSupabaseAuditLogs,
  listSupabaseEnrollments,
  listSupabasePaginatedRecords,
  updateSupabaseEnrollmentStatus,
  upsertSupabaseDeskSettings,
  verifySupabaseAdminBearer,
} from './src/server/supabaseAdmin.ts';
import {
  addAppointmentRecord,
  addAuditLog,
  addMessageRecord,
  broadcastAdminEvent,
  claimInitialAdmin,
  createAppointmentDecisionParams,
  createSessionToken,
  deleteAppointmentRecord,
  deleteMessageRecord,
  enrollLocalAdmin,
  getAppointmentRecordById,
  getLocalDatabaseSnapshot,
  getLocalDeskSettings,
  isEnvAdminConfigured,
  isLocalEnrollmentActive,
  isPasswordLockEnabled,
  isSetupRequired,
  listLocalAuditLogs,
  listLocalEnrollments,
  listLocalPaginatedRecords,
  revokeSessionToken,
  subscribeAdminEvents,
  updateAppointmentStatus,
  updateLocalDeskSettings,
  updateLocalEnrollmentStatus,
  updateMessageStatus,
  verifyAppointmentDecisionParams,
  verifyLocalAdmin,
  verifySessionToken,
  type AdminRealtimeEvent,
} from './src/server/authFallback.ts';

const PORT = Number(process.env.PORT ?? '3000');
const SESSION_COOKIE_NAME = 'rch_session';
const IS_PROD = process.env.NODE_ENV === 'production';

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  }
  return map;
}

function getBearerOrCookieToken(req: Request): { token?: string; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, fromCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], fromCookie: true };
  }
  return { token: undefined, fromCookie: false };
}

function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowedEnv = process.env.ALLOWED_ORIGIN?.trim();
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    if (allowedEnv && origin === allowedEnv) return true;
    return false;
  } catch {
    return false;
  }
}

function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${8 * 3600}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

function resolvePublicBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to validated host header
    }
  }
  const rawHost = ((req.headers['x-forwarded-host'] as string | undefined) || req.get('host') || 'localhost:3000').split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${safeHost}`;
}

function buildDecisionUrl(baseUrl: string, refId: string, action: 'accept' | 'reject'): string {
  const p = createAppointmentDecisionParams(refId, action);
  const qs = new URLSearchParams({
    ref: p.ref,
    action: p.action,
    exp: String(p.exp),
    sig: p.sig,
  });
  return `${baseUrl}/api/appointments/decision?${qs.toString()}`;
}

function renderDecisionHtml(params: {
  title: string;
  heading: string;
  badge: string;
  accentHex: string;
  body: string;
  refId?: string;
  patientName?: string;
  department?: string;
  preferredDate?: string;
  patientWaUrl?: string;
  appHomeUrl: string;
}): string {
  const safeTitle = escapeHtml(params.title);
  const safeHeading = escapeHtml(params.heading);
  const safeBadge = escapeHtml(params.badge);
  const safeBody = escapeHtml(params.body);
  const safeHome = isSafeUrl(params.appHomeUrl) ? escapeHtml(params.appHomeUrl) : '/';
  const waButton =
    params.patientWaUrl && isSafeUrl(params.patientWaUrl)
      ? `<a href="${escapeHtml(params.patientWaUrl)}" target="_blank" rel="noopener noreferrer" class="btn primary">Notify Patient on WhatsApp</a>`
      : '';
  const metaRows =
    params.refId
      ? `<dl class="meta">
          <div><dt>Reference</dt><dd>${escapeHtml(params.refId)}</dd></div>
          ${params.patientName ? `<div><dt>Patient</dt><dd>${escapeHtml(params.patientName)}</dd></div>` : ''}
          ${params.department ? `<div><dt>Department</dt><dd>${escapeHtml(params.department)}</dd></div>` : ''}
          ${params.preferredDate ? `<div><dt>Preferred Date</dt><dd>${escapeHtml(params.preferredDate)}</dd></div>` : ''}
        </dl>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} — Rehnuma Cosmos Hospital</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #F0F7FA; color: #1A2530; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box; }
    .card { width: 100%; max-width: 480px; background: #FFFFFF; border: 1px solid #E1EFF4; border-top: 4px solid ${escapeHtml(params.accentHex)}; border-radius: 16px; box-shadow: 0 8px 24px rgba(26, 37, 48, 0.06); padding: 30px; }
    .badge { font-size: 12px; font-weight: 700; color: ${escapeHtml(params.accentHex)}; letter-spacing: 0.04em; text-transform: uppercase; margin: 0 0 10px; }
    h1 { font-size: 26px; font-weight: 600; margin: 0 0 12px; line-height: 1.2; color: #1A2530; }
    p { font-size: 14px; line-height: 1.6; color: #5A6B7C; margin: 0; }
    .meta { margin: 22px 0; padding: 16px 0; border-top: 1px solid #E1EFF4; border-bottom: 1px solid #E1EFF4; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 13px; }
    dt { font-size: 11px; color: #5A6B7C; }
    dd { margin: 4px 0 0; color: #1A2530; font-weight: 600; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 20px; font-size: 13px; font-weight: 600; text-decoration: none; border-radius: 999px; border: 1px solid #E1EFF4; color: #1A2530; background: #F0F7FA; }
    .btn.primary { background: #489FB5; border-color: #489FB5; color: #FFFFFF; }
  </style>
</head>
<body>
  <main class="card">
    <p class="badge">${safeBadge}</p>
    <h1>${safeHeading}</h1>
    <p>${safeBody}</p>
    ${metaRows}
    <div class="actions">
      ${waButton}
      <a href="${safeHome}#admin" class="btn">Open Admin Desk</a>
    </div>
  </main>
</body>
</html>`;
}

async function recordAudit(actor: string, action: string, target: string, detail: string) {
  const entry = addAuditLog({ actor, action, target, detail });
  if (isSupabaseConfigured()) {
    try {
      await insertSupabaseAuditLog({ actor, action, target, detail });
    } catch {
      // Keep local SSE broadcast even if optional audit insert fails
    }
  }
  return entry;
}

interface VerifiedAdmin {
  ok: boolean;
  email?: string;
  name?: string;
  enrollmentId?: string;
  accessLevel?: 'owner' | 'staff';
  userId?: string;
}

async function requireAdmin(req: Request, res: Response): Promise<VerifiedAdmin> {
  const { token, fromCookie } = getBearerOrCookieToken(req);
  if (fromCookie && req.method !== 'GET' && !isOriginAllowed(req)) {
    res.status(403).json({ error: 'Cross-origin request blocked.' });
    return { ok: false };
  }

  // First verify signed HMAC session token (covers passwordless enrollment & local password login)
  const session = verifySessionToken(token);
  if (session && session.role === 'admin') {
    if (session.enrollmentId) {
      const stillActive = isSupabaseConfigured()
        ? await isSupabaseEnrollmentActive(session.enrollmentId)
        : isLocalEnrollmentActive(session.enrollmentId);
      if (!stillActive) {
        revokeSessionToken(token);
        clearSessionCookie(res);
        res.status(403).json({ error: 'Your desk enrollment has been revoked.' });
        return { ok: false };
      }
    }
    return {
      ok: true,
      email: session.email,
      name: session.name,
      enrollmentId: session.enrollmentId,
      accessLevel: session.accessLevel,
    };
  }

  // Also support verified Supabase Auth JWT tokens when password lock is active
  if (isSupabaseConfigured() && token) {
    const result = await verifySupabaseAdminBearer(`Bearer ${token}`);
    if (result.ok) {
      return {
        ok: true,
        email: result.email,
        name: result.email,
        userId: result.userId,
        accessLevel: 'owner',
      };
    }
  }

  res.status(401).json({ error: 'Please enroll or sign in to access the Admin Desk.' });
  return { ok: false };
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Public non-sensitive configuration for patient WhatsApp + DB registration forms
  app.get('/api/public/config', async (_req: Request, res: Response) => {
    try {
      const dbSettings = isSupabaseConfigured() ? await getSupabaseDeskSettings() : null;
      const settings = dbSettings ?? getLocalDeskSettings();
      res.json({
        whatsappNumber: settings.whatsappNumber,
        deskLabel: settings.deskLabel,
        storageBackend: isSupabaseConfigured() ? 'supabase' : 'local',
      });
    } catch {
      const fallback = getLocalDeskSettings();
      res.json({
        whatsappNumber: fallback.whatsappNumber,
        deskLabel: fallback.deskLabel,
        storageBackend: isSupabaseConfigured() ? 'supabase' : 'local',
      });
    }
  });

  // 1. Server-side Gemini proxy (Zod validation, rate limit, PII stripping, token cap, SSE streaming)
  app.post('/api/generate', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`ai:${ip}`, 10, 60);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many requests. Please wait before trying again.' });
        return;
      }

      const parsed = generateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid prompt input.',
        });
        return;
      }

      if (parsed.data.stream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        const result = await streamSafeGeminiGeneration(parsed.data.prompt, (delta) => {
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        });
        if (!result.ok) {
          res.write(`data: ${JSON.stringify({ error: result.error })}\n\n`);
        }
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      const result = await runSafeGeminiGeneration(parsed.data.prompt);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(200).json({ text: result.text ?? '' });
    } catch (err) {
      console.error('[api/generate] Error:', err instanceof Error ? err.message : 'unknown');
      if (!res.headersSent) {
        res.status(500).json({ error: 'An unexpected server error occurred.' });
      } else {
        res.end();
      }
    }
  });

  // 2. Public appointment & contact form submissions (website + WhatsApp real-time sync)
  app.post('/api/appointments', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`appt:${ip}`, 15, 60);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many submissions. Please try again shortly.' });
        return;
      }

      const parsed = appointmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please check the appointment details.',
        });
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      if (parsed.data.preferredDate < todayIso) {
        res.status(400).json({ error: 'Preferred date cannot be in the past.' });
        return;
      }

      const source = parsed.data.source ?? 'website';
      const refId = `RCH-${Date.now().toString().slice(-6)}`;
      const baseUrl = resolvePublicBaseUrl(req);
      const dbSettings = isSupabaseConfigured() ? await getSupabaseDeskSettings() : null;
      const hospitalWhatsApp = (dbSettings ?? getLocalDeskSettings()).whatsappNumber;
      const ownerAcceptUrl = buildDecisionUrl(baseUrl, refId, 'accept');
      const ownerRejectUrl = buildDecisionUrl(baseUrl, refId, 'reject');
      const trackUrl = `${baseUrl}/#appointment`;

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const { data, error } = await admin
          .from('appointments')
          .insert({
            reference_id: refId,
            patient_name: parsed.data.name,
            phone: parsed.data.phone,
            department: parsed.data.department,
            preferred_date: parsed.data.preferredDate,
            notes: parsed.data.notes ?? '',
            status: 'Scheduled',
            source,
          })
          .select('reference_id, patient_name, phone, department, preferred_date, notes, status, source')
          .single();
        if (error || !data) {
          console.error('[api/appointments] DB error:', error?.message);
          res.status(500).json({ error: 'Unable to save appointment request.' });
          return;
        }
        const nowIso = new Date().toISOString();
        const record = {
          id: data.reference_id,
          name: data.patient_name,
          phone: data.phone,
          department: data.department,
          preferredDate: data.preferred_date,
          notes: data.notes ?? '',
          status: data.status as 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled',
          source: (data.source ?? source) as 'website' | 'whatsapp' | 'walk_in',
          createdAt: 'Just now',
          updatedAt: nowIso,
          createdAtMs: Date.now(),
        };
        const ownerWhatsAppUrl = buildAppointmentWhatsAppUrl(record, hospitalWhatsApp, {
          acceptUrl: ownerAcceptUrl,
          rejectUrl: ownerRejectUrl,
          trackUrl,
        });
        broadcastAdminEvent({ type: 'appointment_created', record });
        await recordAudit(
          'Patient Registration',
          'appointment_created',
          record.id,
          `${record.department} — ${record.preferredDate} (owner notified)`
        );
        res.status(201).json({
          record,
          hospitalWhatsApp,
          ownerAcceptUrl,
          ownerRejectUrl,
          ownerWhatsAppUrl,
          trackUrl,
        });
        return;
      }

      const record = addAppointmentRecord({
        id: refId,
        name: parsed.data.name,
        phone: parsed.data.phone,
        department: parsed.data.department,
        preferredDate: parsed.data.preferredDate,
        notes: parsed.data.notes ?? '',
        source,
      });
      const ownerWhatsAppUrl = buildAppointmentWhatsAppUrl(record, hospitalWhatsApp, {
        acceptUrl: ownerAcceptUrl,
        rejectUrl: ownerRejectUrl,
        trackUrl,
      });
      await recordAudit(
        'Patient Registration',
        'appointment_created',
        record.id,
        `${record.department} — ${record.preferredDate} (owner notified)`
      );
      res.status(201).json({
        record,
        hospitalWhatsApp,
        ownerAcceptUrl,
        ownerRejectUrl,
        ownerWhatsAppUrl,
        trackUrl,
      });
    } catch (err) {
      console.error('[api/appointments] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to process appointment request.' });
    }
  });

  // Public non-PII live registration status tracker for the patient
  app.get('/api/appointments/track/:id', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`track:${ip}`, 60, 60);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many status checks. Please wait a moment.' });
        return;
      }
      const refId = String(req.params.id ?? '').trim().toUpperCase();
      if (!/^RCH-[A-Z0-9-]{3,30}$/.test(refId)) {
        res.status(400).json({ error: 'Enter a valid reference number (e.g. RCH-123456).' });
        return;
      }

      const found = isSupabaseConfigured()
        ? await getSupabaseAppointmentByRef(refId)
        : getAppointmentRecordById(refId);

      if (!found) {
        res.status(404).json({ error: 'No registration found with that reference number.' });
        return;
      }

      // Return ONLY non-sensitive status fields (no full phone, name, or patient notes)
      res.json({
        id: found.id,
        department: found.department,
        preferredDate: found.preferredDate,
        status: found.status,
        decisionNote: found.decisionNote ?? '',
        decisionMessage: getPatientDecisionMessage(
          found.status,
          found.department,
          found.preferredDate
        ),
        updatedAt: found.updatedAt || new Date().toISOString(),
      });
    } catch (err) {
      console.error('[api/appointments/track] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to check registration status right now.' });
    }
  });

  // HMAC-verified one-tap Accept / Reject link sent to the hospital owner's WhatsApp number
  app.get('/api/appointments/decision', async (req: Request, res: Response) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const refRaw = String(req.query.ref ?? '');
    const actionRaw = String(req.query.action ?? '');
    const expRaw = String(req.query.exp ?? '');
    const sigRaw = String(req.query.sig ?? '');

    const verification = verifyAppointmentDecisionParams(refRaw, actionRaw, expRaw, sigRaw);
    if (!verification.ok) {
      res
        .status(403)
        .type('html')
        .send(
          renderDecisionHtml({
            title: 'Invalid Decision Link',
            heading: 'Could not verify this action',
            badge: 'Security Check',
            accentHex: '#DC2626',
            body: verification.error,
            appHomeUrl: baseUrl,
          })
        );
      return;
    }

    const nextStatus: 'Confirmed' | 'Rejected' =
      verification.action === 'accept' ? 'Confirmed' : 'Rejected';
    const isAccepted = nextStatus === 'Confirmed';

    try {
      let updated:
        | {
            id: string;
            name: string;
            phone: string;
            department: string;
            preferredDate: string;
            status: 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled';
          }
        | null = null;

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (admin) {
          const { data, error } = await admin
            .from('appointments')
            .update({ status: nextStatus, updated_at: new Date().toISOString() })
            .eq('reference_id', verification.ref)
            .select('reference_id, patient_name, phone, department, preferred_date, status')
            .single();
          if (!error && data) {
            updated = {
              id: data.reference_id,
              name: data.patient_name,
              phone: data.phone,
              department: data.department,
              preferredDate: data.preferred_date,
              status: data.status as 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled',
            };
            broadcastAdminEvent({
              type: 'appointment_updated',
              id: updated.id,
              status: nextStatus,
              updatedAt: new Date().toISOString(),
            });
          }
        }
      } else {
        const local = updateAppointmentStatus(verification.ref, nextStatus);
        if (local) {
          updated = local;
        }
      }

      if (!updated) {
        res
          .status(404)
          .type('html')
          .send(
            renderDecisionHtml({
              title: 'Registration Not Found',
              heading: 'Appointment record not found',
              badge: 'Rehnuma Cosmos Hospital',
              accentHex: '#489FB5',
              body: `We could not find registration ${verification.ref}. It may have already been removed in the Admin Desk.`,
              appHomeUrl: baseUrl,
            })
          );
        return;
      }

      await recordAudit(
        'Hospital Owner (WhatsApp Link)',
        isAccepted ? 'appointment_accepted' : 'appointment_rejected',
        updated.id,
        `Status set to ${nextStatus} via verified link`
      );

      const patientWaUrl = buildAdminAppointmentReplyUrl({ ...updated, status: nextStatus });

      res
        .status(200)
        .type('html')
        .send(
          renderDecisionHtml({
            title: isAccepted ? 'Registration Accepted' : 'Registration Rejected',
            heading: isAccepted ? 'Registration Accepted' : 'Registration Rejected',
            badge: isAccepted ? 'Patient Notified Live' : 'Patient Notified Live',
            accentHex: isAccepted ? '#489FB5' : '#DC2626',
            body: isAccepted
              ? `The patient’s live status screen now shows Accepted. Tap below to send the confirmation message directly to the patient’s WhatsApp number as well.`
              : `The patient’s live status screen now shows Rejected. Tap below to send the update directly to the patient’s WhatsApp number so they can reschedule.`,
            refId: updated.id,
            patientName: updated.name,
            department: updated.department,
            preferredDate: updated.preferredDate,
            patientWaUrl,
            appHomeUrl: baseUrl,
          })
        );
    } catch (err) {
      console.error('[api/appointments/decision] Error:', err instanceof Error ? err.message : 'unknown');
      res
        .status(500)
        .type('html')
        .send(
          renderDecisionHtml({
            title: 'Action Error',
            heading: 'Unable to update right now',
            badge: 'Rehnuma Cosmos Hospital',
            accentHex: '#DC2626',
            body: 'Please open the Admin Desk to accept or reject this registration.',
            appHomeUrl: baseUrl,
          })
        );
    }
  });

  app.post('/api/contact', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`contact:${ip}`, 15, 60);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many submissions. Please wait a moment.' });
        return;
      }

      const parsed = contactSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please check the form fields.',
        });
        return;
      }

      const source = parsed.data.source ?? 'website';
      const refId = `MSG-${Date.now().toString().slice(-6)}`;

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const { data, error } = await admin
          .from('contact_messages')
          .insert({
            reference_id: refId,
            sender_name: parsed.data.name,
            phone: parsed.data.phone,
            subject: parsed.data.subject,
            message: parsed.data.message,
            status: 'Open',
            source,
          })
          .select('reference_id, sender_name, phone, subject, message, status, source')
          .single();
        if (error || !data) {
          console.error('[api/contact] DB error:', error?.message);
          res.status(500).json({ error: 'Unable to submit message.' });
          return;
        }
        const record = {
          id: data.reference_id,
          name: data.sender_name,
          phone: data.phone,
          subject: data.subject as 'General Enquiry' | 'Billing Estimate' | 'Patient Feedback' | 'Complaint',
          message: data.message,
          status: data.status as 'Open' | 'Reviewed',
          source: (data.source ?? source) as 'website' | 'whatsapp' | 'walk_in',
          createdAt: 'Just now',
          createdAtMs: Date.now(),
        };
        broadcastAdminEvent({ type: 'message_created', record });
        await recordAudit(
          source === 'whatsapp' ? 'Patient (WhatsApp)' : 'Patient (Website)',
          'message_created',
          record.id,
          `${record.subject} received`
        );
        res.status(201).json({ record });
        return;
      }

      const record = addMessageRecord({
        id: refId,
        name: parsed.data.name,
        phone: parsed.data.phone,
        subject: parsed.data.subject,
        message: parsed.data.message,
        source,
      });
      await recordAudit(
        source === 'whatsapp' ? 'Patient (WhatsApp)' : 'Patient (Website)',
        'message_created',
        record.id,
        `${record.subject} received`
      );
      res.status(201).json({ record });
    } catch (err) {
      console.error('[api/contact] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to submit enquiry.' });
    }
  });

  // 3. Admin Desk status, passwordless enrollment (temporary until password lock requested), & session check
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    res.json({
      mode: isSupabaseConfigured() ? 'supabase' : isEnvAdminConfigured() ? 'env' : 'local',
      passwordLockEnabled: isPasswordLockEnabled(),
      enrollmentOpen: !isPasswordLockEnabled(),
      setupRequired: isSetupRequired(),
    });
  });

  app.get('/api/admin/me', async (req: Request, res: Response) => {
    const { token } = getBearerOrCookieToken(req);
    if (!token) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const session = verifySessionToken(token);
    if (session && session.role === 'admin') {
      if (session.enrollmentId) {
        const stillActive = isSupabaseConfigured()
          ? await isSupabaseEnrollmentActive(session.enrollmentId)
          : isLocalEnrollmentActive(session.enrollmentId);
        if (!stillActive) {
          revokeSessionToken(token);
          clearSessionCookie(res);
          res.json({ authenticated: false, user: null });
          return;
        }
      }
      res.json({
        authenticated: true,
        user: {
          name: session.name || session.email || 'Admin',
          email: session.email || '',
          enrollmentId: session.enrollmentId,
          accessLevel: session.accessLevel || 'staff',
        },
      });
      return;
    }
    if (isSupabaseConfigured()) {
      const result = await verifySupabaseAdminBearer(`Bearer ${token}`);
      if (result.ok) {
        res.json({
          authenticated: true,
          user: {
            name: result.email || 'Admin',
            email: result.email || '',
            accessLevel: 'owner',
          },
        });
        return;
      }
    }
    res.json({ authenticated: false, user: null });
  });

  app.post('/api/admin/enroll', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`enroll:${ip}`, 10, 300);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many enrollment attempts. Please wait a few minutes.' });
        return;
      }

      if (isPasswordLockEnabled()) {
        res.status(403).json({
          error: 'Password lock is active. Please sign in with your admin password.',
        });
        return;
      }

      const parsed = adminEnrollSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Enter your name, role, and mobile number.',
        });
        return;
      }

      const enrollmentId = `ADM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      let enrolled;

      if (isSupabaseConfigured()) {
        enrolled = await createSupabaseEnrollment({
          enrollmentId,
          name: parsed.data.name,
          roleLabel: parsed.data.roleLabel,
          phone: parsed.data.phone,
          email: parsed.data.email ?? '',
        });
        broadcastAdminEvent({ type: 'enrollment_created', record: enrolled });
      } else {
        enrolled = enrollLocalAdmin({
          id: enrollmentId,
          name: parsed.data.name,
          roleLabel: parsed.data.roleLabel,
          phone: parsed.data.phone,
          email: parsed.data.email ?? '',
        });
      }

      const session = createSessionToken({
        email: enrolled.email || `${enrolled.id.toLowerCase()}@desk.local`,
        name: enrolled.name,
        enrollmentId: enrolled.id,
        accessLevel: enrolled.accessLevel,
      });
      setSessionCookie(res, session.token);

      await recordAudit(
        enrolled.name,
        'admin_enrolled',
        enrolled.id,
        `Claimed ${enrolled.accessLevel} desk access (${enrolled.roleLabel})`
      );

      res.status(201).json({
        token: session.token,
        user: {
          name: enrolled.name,
          email: enrolled.email,
          enrollmentId: enrolled.id,
          accessLevel: enrolled.accessLevel,
          roleLabel: enrolled.roleLabel,
        },
      });
    } catch (err) {
      console.error('[api/admin/enroll] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to complete desk enrollment right now.' });
    }
  });

  // Kept intact for when the hospital asks to re-enable password sign-in later
  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`setup:${ip}`, 6, 300);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many setup attempts. Please wait.' });
        return;
      }
      if (isSupabaseConfigured()) {
        res.status(409).json({ error: 'Manage admin accounts via Supabase Auth.' });
        return;
      }
      const parsed = adminSetupSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Strong email and password required.',
        });
        return;
      }
      const claimed = claimInitialAdmin(parsed.data.email, parsed.data.password);
      if (!claimed.ok) {
        res.status(409).json({ error: claimed.error });
        return;
      }
      const session = createSessionToken({
        email: parsed.data.email,
        name: parsed.data.email,
        accessLevel: 'owner',
      });
      setSessionCookie(res, session.token);
      res.status(201).json({
        token: session.token,
        user: { email: parsed.data.email, name: parsed.data.email, accessLevel: 'owner' },
      });
    } catch (err) {
      console.error('[api/admin/setup] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to complete admin setup.' });
    }
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    try {
      const ip = extractClientIp(req.headers, req.ip || 'unknown');
      const rl = await checkRateLimit(`login:${ip}`, 8, 60);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.status(429).json({ error: 'Too many sign-in attempts. Please wait one minute.' });
        return;
      }
      const parsed = adminLoginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Enter a valid email and password.',
        });
        return;
      }
      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Auth service unavailable.' });
          return;
        }
        const { data, error } = await admin.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error || !data?.session || !data.user) {
          res.status(401).json({ error: 'Invalid email or password.' });
          return;
        }
        if (!data.user.email_confirmed_at) {
          res.status(403).json({ error: 'Please verify your email address before signing in.' });
          return;
        }
        const { data: profile } = await admin
          .from('profiles')
          .select('role, is_admin')
          .eq('user_id', data.user.id)
          .limit(1)
          .single();
        if (!profile || profile.role !== 'admin' || profile.is_admin !== true) {
          res.status(403).json({ error: 'This account does not have admin privileges.' });
          return;
        }
        setSessionCookie(res, data.session.access_token);
        res.json({
          token: data.session.access_token,
          user: { email: data.user.email, name: data.user.email, accessLevel: 'owner' },
        });
        return;
      }
      if (isSetupRequired()) {
        res.status(409).json({ error: 'Use enrollment or initial setup first.' });
        return;
      }
      if (!verifyLocalAdmin(parsed.data.email, parsed.data.password)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const session = createSessionToken({
        email: parsed.data.email,
        name: parsed.data.email,
        accessLevel: 'owner',
      });
      setSessionCookie(res, session.token);
      res.json({
        token: session.token,
        user: { email: parsed.data.email, name: parsed.data.email, accessLevel: 'owner' },
      });
    } catch (err) {
      console.error('[api/admin/login] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const { token } = getBearerOrCookieToken(req);
    revokeSessionToken(token);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // 4. Real-time Server-Sent Events stream for Admin Desk (protected by requireAdmin!)
  app.get('/api/admin/stream', async (req: Request, res: Response) => {
    const auth = await requireAdmin(req, res);
    if (!auth.ok) return;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (evt: AdminRealtimeEvent) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(evt)}\n\n`);
      }
    };

    sendEvent({ type: 'connected', at: new Date().toISOString() });
    const unsubscribe = subscribeAdminEvents(sendEvent);
    const keepAlive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // 5. Protected, paginated admin CRUD routes (strict LIMIT 50)
  app.get('/api/admin/records', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const query = paginationSchema.safeParse(req.query);
      const limit = query.success ? query.data.limit : 50;
      const offset = query.success ? query.data.offset : 0;

      if (isSupabaseConfigured()) {
        const [records, team, audit, settings] = await Promise.all([
          listSupabasePaginatedRecords(limit, offset),
          listSupabaseEnrollments(limit),
          listSupabaseAuditLogs(limit),
          getSupabaseDeskSettings(),
        ]);
        const effectiveSettings = settings ?? getLocalDeskSettings();
        res.json({
          ...records,
          team,
          audit,
          settings: {
            ...effectiveSettings,
            passwordLockEnabled: isPasswordLockEnabled(),
            storageBackend: 'supabase',
          },
          limit,
          offset,
        });
        return;
      }

      const records = listLocalPaginatedRecords(limit, offset);
      res.json({
        ...records,
        team: listLocalEnrollments(limit),
        audit: listLocalAuditLogs(limit),
        settings: {
          ...getLocalDeskSettings(),
          passwordLockEnabled: isPasswordLockEnabled(),
          storageBackend: 'local',
        },
        limit,
        offset,
      });
    } catch (err) {
      console.error('[api/admin/records] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to load hospital records.' });
    }
  });

  app.post('/api/admin/appointments', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const parsed = appointmentSchema.safeParse({ ...req.body, source: req.body?.source ?? 'walk_in' });
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Check walk-in appointment fields.',
        });
        return;
      }

      const refId = `RCH-${Date.now().toString().slice(-6)}`;
      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const { data, error } = await admin
          .from('appointments')
          .insert({
            reference_id: refId,
            patient_name: parsed.data.name,
            phone: parsed.data.phone,
            department: parsed.data.department,
            preferred_date: parsed.data.preferredDate,
            notes: parsed.data.notes ?? '',
            status: 'Confirmed',
            source: parsed.data.source ?? 'walk_in',
          })
          .select('reference_id, patient_name, phone, department, preferred_date, notes, status, source')
          .single();
        if (error || !data) {
          res.status(500).json({ error: 'Unable to create walk-in appointment.' });
          return;
        }
        const record = {
          id: data.reference_id,
          name: data.patient_name,
          phone: data.phone,
          department: data.department,
          preferredDate: data.preferred_date,
          notes: data.notes ?? '',
          status: data.status as 'Scheduled' | 'Confirmed' | 'Rejected' | 'Completed' | 'Cancelled',
          source: (data.source ?? 'walk_in') as 'website' | 'whatsapp' | 'walk_in',
          createdAt: 'Just now',
          createdAtMs: Date.now(),
        };
        broadcastAdminEvent({ type: 'appointment_created', record });
        await recordAudit(auth.name || 'Admin', 'walk_in_created', record.id, record.name);
        res.status(201).json({ record });
        return;
      }

      const record = addAppointmentRecord({
        id: refId,
        name: parsed.data.name,
        phone: parsed.data.phone,
        department: parsed.data.department,
        preferredDate: parsed.data.preferredDate,
        notes: parsed.data.notes ?? '',
        source: parsed.data.source ?? 'walk_in',
      });
      updateAppointmentStatus(record.id, 'Confirmed');
      await recordAudit(auth.name || 'Admin', 'walk_in_created', record.id, record.name);
      res.status(201).json({ record });
    } catch (err) {
      console.error('[api/admin/appointments POST] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to add appointment.' });
    }
  });

  app.patch('/api/admin/appointments/:id/status', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const parsed = appointmentStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid appointment status.' });
        return;
      }
      const id = String(req.params.id ?? '').slice(0, 40);
      const decisionNote = parsed.data.decisionNote ?? undefined;
      const updatedIso = new Date().toISOString();

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const updatePayload: { status: string; updated_at: string; decision_note?: string } = {
          status: parsed.data.status,
          updated_at: updatedIso,
        };
        if (decisionNote !== undefined) {
          updatePayload.decision_note = decisionNote;
        }
        const { data, error } = await admin
          .from('appointments')
          .update(updatePayload)
          .eq('reference_id', id)
          .select('reference_id, status, decision_note')
          .single();
        if (error || !data) {
          res.status(404).json({ error: 'Appointment not found.' });
          return;
        }
        broadcastAdminEvent({
          type: 'appointment_updated',
          id: data.reference_id,
          status: parsed.data.status,
          decisionNote: data.decision_note ?? decisionNote,
          updatedAt: updatedIso,
        });
        await recordAudit(
          auth.name || 'Admin',
          'appointment_status',
          data.reference_id,
          `Set to ${data.status}${decisionNote ? ` — ${decisionNote}` : ''}`
        );
        res.json({
          id: data.reference_id,
          status: data.status,
          decisionNote: data.decision_note ?? '',
          updatedAt: updatedIso,
        });
        return;
      }

      const updated = updateAppointmentStatus(id, parsed.data.status, decisionNote);
      if (!updated) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      await recordAudit(
        auth.name || 'Admin',
        'appointment_status',
        updated.id,
        `Set to ${updated.status}${decisionNote ? ` — ${decisionNote}` : ''}`
      );
      res.json({
        id: updated.id,
        status: updated.status,
        decisionNote: updated.decisionNote ?? '',
        updatedAt: updated.updatedAt ?? updatedIso,
      });
    } catch (err) {
      console.error('[api/admin/appointments PATCH] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to update appointment status.' });
    }
  });

  app.delete('/api/admin/appointments/:id', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;
      const id = String(req.params.id ?? '').slice(0, 40);

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const { error } = await admin.from('appointments').delete().eq('reference_id', id);
        if (error) {
          res.status(500).json({ error: 'Unable to delete appointment.' });
          return;
        }
        broadcastAdminEvent({ type: 'appointment_deleted', id });
        await recordAudit(auth.name || 'Admin', 'appointment_deleted', id, 'Removed from queue');
        res.json({ ok: true, id });
        return;
      }

      const deleted = deleteAppointmentRecord(id);
      if (!deleted) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      await recordAudit(auth.name || 'Admin', 'appointment_deleted', id, 'Removed from queue');
      res.json({ ok: true, id });
    } catch (err) {
      console.error('[api/admin/appointments DELETE] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to delete appointment.' });
    }
  });

  app.patch('/api/admin/messages/:id/status', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const parsed = messageStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid message status.' });
        return;
      }
      const id = String(req.params.id ?? '').slice(0, 40);

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const { data, error } = await admin
          .from('contact_messages')
          .update({ status: parsed.data.status })
          .eq('reference_id', id)
          .select('reference_id, status')
          .single();
        if (error || !data) {
          res.status(404).json({ error: 'Message not found.' });
          return;
        }
        broadcastAdminEvent({ type: 'message_updated', id: data.reference_id, status: parsed.data.status });
        await recordAudit(auth.name || 'Admin', 'message_status', data.reference_id, `Marked ${data.status}`);
        res.json({ id: data.reference_id, status: data.status });
        return;
      }

      const updated = updateMessageStatus(id, parsed.data.status);
      if (!updated) {
        res.status(404).json({ error: 'Message not found.' });
        return;
      }
      await recordAudit(auth.name || 'Admin', 'message_status', updated.id, `Marked ${updated.status}`);
      res.json({ id: updated.id, status: updated.status });
    } catch (err) {
      console.error('[api/admin/messages PATCH] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to update message status.' });
    }
  });

  app.delete('/api/admin/messages/:id', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;
      const id = String(req.params.id ?? '').slice(0, 40);

      if (isSupabaseConfigured()) {
        const admin = getSupabaseAdminClient();
        if (!admin) {
          res.status(503).json({ error: 'Database unavailable.' });
          return;
        }
        const { error } = await admin.from('contact_messages').delete().eq('reference_id', id);
        if (error) {
          res.status(500).json({ error: 'Unable to delete message.' });
          return;
        }
        broadcastAdminEvent({ type: 'message_deleted', id });
        await recordAudit(auth.name || 'Admin', 'message_deleted', id, 'Removed from inbox');
        res.json({ ok: true, id });
        return;
      }

      const deleted = deleteMessageRecord(id);
      if (!deleted) {
        res.status(404).json({ error: 'Message not found.' });
        return;
      }
      await recordAudit(auth.name || 'Admin', 'message_deleted', id, 'Removed from inbox');
      res.json({ ok: true, id });
    } catch (err) {
      console.error('[api/admin/messages DELETE] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to delete message.' });
    }
  });

  app.patch('/api/admin/team/:id/status', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const parsed = enrollmentStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }
      const id = String(req.params.id ?? '').slice(0, 40);
      if (id === auth.enrollmentId && parsed.data.status === 'revoked') {
        res.status(400).json({ error: 'Use Sign out instead of revoking your current session.' });
        return;
      }

      if (isSupabaseConfigured()) {
        const updated = await updateSupabaseEnrollmentStatus(id, parsed.data.status);
        if (!updated) {
          res.status(404).json({ error: 'Enrolled member not found.' });
          return;
        }
        broadcastAdminEvent({ type: 'enrollment_updated', id: updated.id, status: updated.status });
        await recordAudit(auth.name || 'Admin', 'team_access', updated.id, `Access set to ${updated.status}`);
        res.json(updated);
        return;
      }

      const updated = updateLocalEnrollmentStatus(id, parsed.data.status);
      if (!updated) {
        res.status(404).json({ error: 'Enrolled member not found.' });
        return;
      }
      await recordAudit(auth.name || 'Admin', 'team_access', updated.id, `Access set to ${updated.status}`);
      res.json({ id: updated.id, status: updated.status });
    } catch (err) {
      console.error('[api/admin/team PATCH] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to update team member access.' });
    }
  });

  app.patch('/api/admin/settings', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const parsed = whatsappSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Check WhatsApp settings.',
        });
        return;
      }

      const cleanSettings = {
        whatsappNumber: parsed.data.whatsappNumber.replace(/[^\d]/g, '').slice(0, 15),
        deskLabel: parsed.data.deskLabel,
      };

      const saved = isSupabaseConfigured()
        ? await upsertSupabaseDeskSettings(cleanSettings)
        : updateLocalDeskSettings(cleanSettings);

      if (isSupabaseConfigured()) {
        updateLocalDeskSettings(saved);
      }

      await recordAudit(auth.name || 'Admin', 'settings_updated', 'WhatsApp Desk', saved.whatsappNumber);
      res.json({
        settings: {
          ...saved,
          passwordLockEnabled: isPasswordLockEnabled(),
          storageBackend: isSupabaseConfigured() ? 'supabase' : 'local',
        },
      });
    } catch (err) {
      console.error('[api/admin/settings PATCH] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to update desk settings.' });
    }
  });

  // Protected full database JSON backup export (no secrets/hashes/session tokens included)
  app.get('/api/admin/export', async (req: Request, res: Response) => {
    try {
      const auth = await requireAdmin(req, res);
      if (!auth.ok) return;

      const today = new Date().toISOString().slice(0, 10);
      let snapshot;

      if (isSupabaseConfigured()) {
        const [records, team, activities, settings] = await Promise.all([
          listSupabasePaginatedRecords(50, 0),
          listSupabaseEnrollments(50),
          listSupabaseAuditLogs(50),
          getSupabaseDeskSettings(),
        ]);
        snapshot = {
          exportedAt: new Date().toISOString(),
          backend: 'supabase-postgresql',
          counts: {
            appointments: records.appointments.length,
            messages: records.messages.length,
            team: team.length,
            activities: activities.length,
          },
          settings: settings ?? getLocalDeskSettings(),
          appointments: records.appointments,
          messages: records.messages,
          team,
          activities,
        };
      } else {
        snapshot = getLocalDatabaseSnapshot();
      }

      await recordAudit(auth.name || 'Admin', 'database_exported', 'Full DB', `Exported ${snapshot.counts.appointments} appointments, ${snapshot.counts.messages} messages`);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="rehnuma-database-${today}.json"`);
      res.send(JSON.stringify(snapshot, null, 2));
    } catch (err) {
      console.error('[api/admin/export] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to export database backup.' });
    }
  });

  // Unknown API route handler
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server] Unhandled error:', err?.message ?? 'unknown');
    if (!res.headersSent) {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rehnuma Cosmos server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'unknown');
  process.exit(1);
});
