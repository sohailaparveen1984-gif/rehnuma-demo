import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Bell,
  Check,
  Database,
  Download,
  Eye,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { LiquidText } from '../components/LiquidText';
import { ScrollReveal } from '../components/MotionPrimitives';
import {
  AppointmentRecord,
  AuditLogRecord,
  ContactMessageRecord,
  DEPARTMENTS,
  EnrolledAdminRecord,
  HospitalDeskSettings,
  RegistrationSource,
} from '../data/hospital';
import { computeAdminMetrics } from '../utils/hospital';
import {
  adminEnrollSchema,
  adminLoginSchema,
  APPOINTMENT_STATUSES,
  CONTACT_SUBJECTS,
  isSafeUrl,
  sanitizePlainText,
  whatsappSettingsSchema,
} from '../utils/security';
import {
  buildAdminAppointmentReplyUrl,
  buildAdminMessageReplyUrl,
  buildCsvContent,
  DEFAULT_WHATSAPP_NUMBER,
} from '../utils/whatsapp';

interface AdminPageProps {
  appointments: AppointmentRecord[];
  messages: ContactMessageRecord[];
  onToggleAppointmentStatus: (id: string) => void;
  onToggleMessageStatus: (id: string) => void;
}

type AdminTab = 'appointments' | 'database' | 'messages' | 'live' | 'team' | 'settings' | 'audit';
type DbFilter = 'all' | 'appointment' | 'message' | 'activity' | 'team';

type InspectedRecord =
  | { kind: 'appointment'; data: AppointmentRecord }
  | { kind: 'message'; data: ContactMessageRecord };

interface AdminUser {
  name: string;
  email: string;
  enrollmentId?: string;
  accessLevel: 'owner' | 'staff';
  roleLabel?: string;
}

interface LiveFeedItem {
  id: string;
  label: string;
  detail: string;
  time: string;
}

const ROLE_OPTIONS = [
  'Managing Director',
  'Hospital Owner',
  'Reception Desk',
  'Duty Doctor',
  'Maternity Desk',
  'Billing & Pharmacy',
];

function sourceLabel(source?: RegistrationSource): string {
  if (source === 'whatsapp') return 'WhatsApp';
  if (source === 'walk_in') return 'Walk-in';
  return 'Website';
}

function downloadSafeCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function AdminPage({
  appointments: fallbackAppointments,
  messages: fallbackMessages,
}: AdminPageProps) {
  const [checkingSession, setCheckingSession] = useState(true);
  const [passwordLockEnabled, setPasswordLockEnabled] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [apiAvailable, setApiAvailable] = useState(true);

  // Enrollment form (passwordless for now)
  const [enrollName, setEnrollName] = useState('');
  const [enrollRole, setEnrollRole] = useState(ROLE_OPTIONS[0]);
  const [enrollPhone, setEnrollPhone] = useState('');
  const [enrollEmail, setEnrollEmail] = useState('');

  // Password login state (used automatically only if ADMIN_PASSWORD is enabled later)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Desk state
  const [activeTab, setActiveTab] = useState<AdminTab>('database');
  const [serverAppointments, setServerAppointments] = useState<AppointmentRecord[]>(fallbackAppointments);
  const [serverMessages, setServerMessages] = useState<ContactMessageRecord[]>(fallbackMessages);
  const [team, setTeam] = useState<EnrolledAdminRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [settings, setSettings] = useState<HospitalDeskSettings>({
    whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
    deskLabel: 'Rehnuma Cosmos 24x7 Reception',
    passwordLockEnabled: false,
    storageBackend: 'local',
  });
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [deskNotice, setDeskNotice] = useState('');
  const [deskError, setDeskError] = useState('');
  const [recentDecision, setRecentDecision] = useState<{
    id: string;
    name: string;
    status: 'Confirmed' | 'Rejected';
    waUrl: string;
  } | null>(null);
  const [dbQuery, setDbQuery] = useState('');
  const [dbFilter, setDbFilter] = useState<DbFilter>('all');
  const [inspected, setInspected] = useState<InspectedRecord | null>(null);
  const [decisionNoteDraft, setDecisionNoteDraft] = useState('');
  const [exportingDb, setExportingDb] = useState(false);

  useEffect(() => {
    if (!inspected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setInspected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspected]);

  // Search & filters
  const [apptQuery, setApptQuery] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState<'All' | AppointmentRecord['status']>('All');
  const [apptSourceFilter, setApptSourceFilter] = useState<'All' | RegistrationSource>('All');
  const [msgQuery, setMsgQuery] = useState('');
  const [msgStatusFilter, setMsgStatusFilter] = useState<'All' | ContactMessageRecord['status']>('All');
  const [msgSubjectFilter, setMsgSubjectFilter] = useState<'All' | ContactMessageRecord['subject']>('All');

  // Inline delete confirm (no window.confirm)
  const [confirmDeleteAppt, setConfirmDeleteAppt] = useState<string | null>(null);
  const [confirmDeleteMsg, setConfirmDeleteMsg] = useState<string | null>(null);

  // Walk-in appointment drawer
  const todayIso = new Date().toISOString().slice(0, 10);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    name: '',
    phone: '',
    department: DEPARTMENTS[0].name,
    preferredDate: todayIso,
    notes: '',
    source: 'walk_in' as RegistrationSource,
  });
  const [savingWalkIn, setSavingWalkIn] = useState(false);

  // WhatsApp settings form
  const [whatsappInput, setWhatsappInput] = useState(DEFAULT_WHATSAPP_NUMBER);
  const [deskLabelInput, setDeskLabelInput] = useState('Rehnuma Cosmos 24x7 Reception');
  const [savingSettings, setSavingSettings] = useState(false);

  const authHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {};
      if (includeJson) headers['Content-Type'] = 'application/json';
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      return headers;
    },
    [sessionToken]
  );

  const pushLiveEvent = useCallback((label: string, detail: string) => {
    const time = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    setLiveFeed((prev) => [
      { id: `${Date.now()}-${Math.random()}`, label, detail, time },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const flashNotice = useCallback((text: string) => {
    setDeskNotice(text);
    setDeskError('');
    window.setTimeout(() => {
      setDeskNotice((curr) => (curr === text ? '' : curr));
    }, 3500);
  }, []);

  const loadAllRecords = useCallback(
    async (overrideToken?: string) => {
      setLoadingRecords(true);
      setDeskError('');
      try {
        const headers: Record<string, string> = {};
        const tok = overrideToken ?? sessionToken;
        if (tok) headers.Authorization = `Bearer ${tok}`;
        const res = await fetch('/api/admin/records?limit=50&offset=0', {
          headers,
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (res.status === 401 || res.status === 403) {
          setAdminUser(null);
          setSessionToken(null);
          setAuthError('Your desk session ended. Enroll or claim access again.');
          return;
        }
        if (!res.ok) {
          setDeskError('Unable to load hospital desk records.');
          return;
        }
        const data = (await res.json()) as {
          appointments?: AppointmentRecord[];
          messages?: ContactMessageRecord[];
          team?: EnrolledAdminRecord[];
          audit?: AuditLogRecord[];
          settings?: HospitalDeskSettings;
        };
        if (Array.isArray(data.appointments)) setServerAppointments(data.appointments);
        if (Array.isArray(data.messages)) setServerMessages(data.messages);
        if (Array.isArray(data.team)) setTeam(data.team);
        if (Array.isArray(data.audit)) setAuditLogs(data.audit);
        if (data.settings) {
          setSettings(data.settings);
          setWhatsappInput(data.settings.whatsappNumber);
          setDeskLabelInput(data.settings.deskLabel);
          setPasswordLockEnabled(data.settings.passwordLockEnabled);
        }
      } catch {
        setDeskError('Network error while loading hospital records.');
      } finally {
        setLoadingRecords(false);
      }
    },
    [sessionToken]
  );

  // Initial status + session restore (cookie-based)
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const statusRes = await fetch('/api/admin/status', { cache: 'no-store' });
        const ct = (statusRes.headers.get('content-type') || '').toLowerCase();
        if (!statusRes.ok || !ct.includes('application/json')) {
          if (active) {
            setApiAvailable(false);
            setCheckingSession(false);
          }
          return;
        }
        const statusData = (await statusRes.json()) as {
          passwordLockEnabled?: boolean;
          mode?: 'supabase' | 'local' | 'env';
        };
        if (!active) return;
        setPasswordLockEnabled(Boolean(statusData.passwordLockEnabled));

        const meRes = await fetch('/api/admin/me', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (meRes.ok && active) {
          const meData = (await meRes.json()) as { user?: AdminUser };
          if (meData.user) {
            setAdminUser(meData.user);
            await loadAllRecords();
          }
        }
      } catch {
        if (active) setApiAvailable(false);
      } finally {
        if (active) setCheckingSession(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadAllRecords]);

  // Real-time Server-Sent Events stream for instant incoming registrations
  const abortStreamRef = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!adminUser) {
      setStreamConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | undefined;

    const connectStream = async () => {
      if (cancelled) return;
      const controller = new AbortController();
      abortStreamRef.current = controller;

      try {
        const headers: Record<string, string> = {};
        if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
        const res = await fetch('/api/admin/stream', {
          headers,
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          setStreamConnected(false);
          if (!cancelled && res.status !== 401 && res.status !== 403) {
            reconnectTimer = window.setTimeout(connectStream, 3500);
          }
          return;
        }

        setStreamConnected(true);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';

          for (const block of blocks) {
            const line = block.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            try {
              const evt = JSON.parse(line.slice(6)) as {
                type: string;
                record?: AppointmentRecord | ContactMessageRecord | EnrolledAdminRecord;
                id?: string;
                status?: string;
                decisionNote?: string;
                updatedAt?: string;
                entry?: AuditLogRecord;
                settings?: { whatsappNumber: string; deskLabel: string };
              };
              if (evt.type === 'appointment_created' && evt.record) {
                const appt = evt.record as AppointmentRecord;
                setServerAppointments((prev) =>
                  prev.some((x) => x.id === appt.id) ? prev : [appt, ...prev]
                );
                pushLiveEvent(
                  `New appointment (${sourceLabel(appt.source)})`,
                  `${appt.name} · ${appt.phone} — ${appt.department} (${appt.id})`
                );
              } else if (evt.type === 'appointment_updated' && evt.id && evt.status) {
                setServerAppointments((prev) =>
                  prev.map((x) =>
                    x.id === evt.id
                      ? {
                          ...x,
                          status: evt.status as AppointmentRecord['status'],
                          decisionNote: evt.decisionNote ?? x.decisionNote,
                          updatedAt: evt.updatedAt ?? x.updatedAt,
                        }
                      : x
                  )
                );
                setInspected((curr) =>
                  curr && curr.kind === 'appointment' && curr.data.id === evt.id
                    ? {
                        kind: 'appointment',
                        data: {
                          ...curr.data,
                          status: evt.status as AppointmentRecord['status'],
                          decisionNote: evt.decisionNote ?? curr.data.decisionNote,
                          updatedAt: evt.updatedAt ?? curr.data.updatedAt,
                        },
                      }
                    : curr
                );
                pushLiveEvent('Appointment updated', `${evt.id} → ${evt.status}`);
              } else if (evt.type === 'appointment_deleted' && evt.id) {
                setServerAppointments((prev) => prev.filter((x) => x.id !== evt.id));
                pushLiveEvent('Appointment removed', `${evt.id}`);
              } else if (evt.type === 'message_created' && evt.record) {
                const msg = evt.record as ContactMessageRecord;
                setServerMessages((prev) =>
                  prev.some((x) => x.id === msg.id) ? prev : [msg, ...prev]
                );
                pushLiveEvent(
                  `New ${msg.subject.toLowerCase()} (${sourceLabel(msg.source)})`,
                  `${msg.name} (${msg.id})`
                );
              } else if (evt.type === 'message_updated' && evt.id && evt.status) {
                setServerMessages((prev) =>
                  prev.map((x) =>
                    x.id === evt.id
                      ? { ...x, status: evt.status as ContactMessageRecord['status'] }
                      : x
                  )
                );
                pushLiveEvent('Message updated', `${evt.id} → ${evt.status}`);
              } else if (evt.type === 'message_deleted' && evt.id) {
                setServerMessages((prev) => prev.filter((x) => x.id !== evt.id));
                pushLiveEvent('Message removed', `${evt.id}`);
              } else if (evt.type === 'enrollment_created' && evt.record) {
                const member = evt.record as EnrolledAdminRecord;
                setTeam((prev) =>
                  prev.some((x) => x.id === member.id) ? prev : [member, ...prev]
                );
                pushLiveEvent('Team enrolled', `${member.name} (${member.roleLabel})`);
              } else if (evt.type === 'enrollment_updated' && evt.id && evt.status) {
                setTeam((prev) =>
                  prev.map((x) =>
                    x.id === evt.id
                      ? { ...x, status: evt.status as EnrolledAdminRecord['status'] }
                      : x
                  )
                );
                if (evt.id === adminUser.enrollmentId && evt.status === 'revoked') {
                  setAdminUser(null);
                  setSessionToken(null);
                  setAuthError('Your desk enrollment was revoked by an administrator.');
                }
              } else if (evt.type === 'audit_created' && evt.entry) {
                const entry = evt.entry;
                setAuditLogs((prev) =>
                  prev.some((x) => x.id === entry.id) ? prev : [entry, ...prev.slice(0, 49)]
                );
              } else if (evt.type === 'settings_updated' && evt.settings) {
                setSettings((prev) => ({ ...prev, ...evt.settings }));
                setWhatsappInput(evt.settings.whatsappNumber);
                setDeskLabelInput(evt.settings.deskLabel);
              }
            } catch {
              // Ignore malformed heartbeat chunk
            }
          }
        }
      } catch {
        setStreamConnected(false);
      } finally {
        if (!cancelled) {
          setStreamConnected(false);
          reconnectTimer = window.setTimeout(connectStream, 3500);
        }
      }
    };

    void connectStream();
    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      abortStreamRef.current?.abort();
    };
  }, [adminUser, sessionToken, pushLiveEvent]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const parsed = adminEnrollSchema.safeParse({
      name: enrollName,
      roleLabel: enrollRole,
      phone: enrollPhone,
      email: enrollEmail,
    });
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message || 'Enter your name, role, and mobile number.');
      return;
    }

    setSubmittingAuth(true);
    try {
      const res = await fetch('/api/admin/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AdminUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setAuthError(data.error || 'Could not enroll for Admin Desk.');
        return;
      }
      setSessionToken(data.token ?? null);
      setAdminUser(data.user);
      setEnrollName('');
      setEnrollPhone('');
      setEnrollEmail('');
      await loadAllRecords(data.token);
      pushLiveEvent('Desk session opened', `${data.user.name} claimed ${data.user.accessLevel} access`);
    } catch {
      setAuthError('Unable to reach server right now.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const parsed = adminLoginSchema.safeParse({
      email: loginEmail,
      password: loginPassword,
    });
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message || 'Enter valid email and password.');
      return;
    }
    setSubmittingAuth(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AdminUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setAuthError(data.error || 'Invalid credentials.');
        return;
      }
      setSessionToken(data.token ?? null);
      setAdminUser(data.user);
      setLoginPassword('');
      await loadAllRecords(data.token);
    } catch {
      setAuthError('Unable to reach authentication server.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
    } catch {
      // Clear local session regardless
    }
    abortStreamRef.current?.abort();
    setSessionToken(null);
    setAdminUser(null);
    setStreamConnected(false);
  };

  const handleSetAppointmentStatus = async (
    id: string,
    status: AppointmentRecord['status'],
    decisionNote?: string
  ) => {
    try {
      const payload: { status: AppointmentRecord['status']; decisionNote?: string } = { status };
      if (decisionNote !== undefined && decisionNote.trim().length > 0) {
        payload.decisionNote = sanitizePlainText(decisionNote, 300);
      }
      const res = await fetch(`/api/admin/appointments/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: authHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setDeskError('Unable to update appointment status.');
        return;
      }
      const resp = (await res.json()) as { decisionNote?: string; updatedAt?: string };
      const existing = serverAppointments.find((item) => item.id === id);
      setServerAppointments((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                decisionNote: resp.decisionNote ?? payload.decisionNote ?? item.decisionNote,
                updatedAt: resp.updatedAt ?? new Date().toISOString(),
              }
            : item
        )
      );
      setInspected((curr) =>
        curr && curr.kind === 'appointment' && curr.data.id === id
          ? {
              kind: 'appointment',
              data: {
                ...curr.data,
                status,
                decisionNote: resp.decisionNote ?? payload.decisionNote ?? curr.data.decisionNote,
                updatedAt: resp.updatedAt ?? new Date().toISOString(),
              },
            }
          : curr
      );
      if ((status === 'Confirmed' || status === 'Rejected') && existing) {
        const waUrl = buildAdminAppointmentReplyUrl({ ...existing, status });
        setRecentDecision({
          id: existing.id,
          name: existing.name,
          status,
          waUrl,
        });
        flashNotice(
          `${status === 'Confirmed' ? 'Accepted' : 'Rejected'} ${id}. Patient live tracker updated.`
        );
      } else {
        flashNotice(`Updated ${id} to ${status}.`);
      }
    } catch {
      setDeskError('Network error while updating appointment.');
    }
  };

  const handleDownloadDbBackup = async () => {
    setExportingDb(true);
    setDeskError('');
    try {
      const res = await fetch('/api/admin/export', {
        headers: authHeaders(),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!res.ok) {
        setDeskError('Unable to download database backup.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `rehnuma-database-${todayIso}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      flashNotice('Downloaded full JSON database backup.');
    } catch {
      setDeskError('Network error while exporting database backup.');
    } finally {
      setExportingDb(false);
    }
  };

  const openAppointmentInspector = (appt: AppointmentRecord) => {
    setInspected({ kind: 'appointment', data: appt });
    setDecisionNoteDraft(appt.decisionNote ?? '');
  };

  const openMessageInspector = (msg: ContactMessageRecord) => {
    setInspected({ kind: 'message', data: msg });
    setDecisionNoteDraft('');
  };

  const handleDeleteAppointment = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/appointments/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setDeskError('Unable to remove appointment.');
        return;
      }
      setServerAppointments((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteAppt(null);
      flashNotice(`Removed appointment ${id}.`);
    } catch {
      setDeskError('Network error while deleting appointment.');
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeskError('');
    setSavingWalkIn(true);
    try {
      const res = await fetch('/api/admin/appointments', {
        method: 'POST',
        headers: authHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify(walkInForm),
      });
      const data = (await res.json()) as { record?: AppointmentRecord; error?: string };
      if (!res.ok || !data.record) {
        setDeskError(data.error || 'Could not add walk-in appointment.');
        return;
      }
      setServerAppointments((prev) =>
        prev.some((x) => x.id === data.record!.id) ? prev : [data.record!, ...prev]
      );
      setWalkInForm({
        name: '',
        phone: '',
        department: DEPARTMENTS[0].name,
        preferredDate: todayIso,
        notes: '',
        source: 'walk_in',
      });
      setShowWalkIn(false);
      flashNotice(`Added ${data.record.id} (${data.record.name}).`);
    } catch {
      setDeskError('Network error while adding appointment.');
    } finally {
      setSavingWalkIn(false);
    }
  };

  const handleToggleMessage = async (msg: ContactMessageRecord) => {
    const nextStatus: ContactMessageRecord['status'] =
      msg.status === 'Open' ? 'Reviewed' : 'Open';
    try {
      const res = await fetch(`/api/admin/messages/${encodeURIComponent(msg.id)}/status`, {
        method: 'PATCH',
        headers: authHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        setDeskError('Unable to update message status.');
        return;
      }
      setServerMessages((prev) =>
        prev.map((item) => (item.id === msg.id ? { ...item, status: nextStatus } : item))
      );
      flashNotice(`Marked ${msg.id} as ${nextStatus}.`);
    } catch {
      setDeskError('Network error while updating message.');
    }
  };

  const handleDeleteMessage = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setDeskError('Unable to delete message.');
        return;
      }
      setServerMessages((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteMsg(null);
      flashNotice(`Removed message ${id}.`);
    } catch {
      setDeskError('Network error while deleting message.');
    }
  };

  const handleUpdateMemberStatus = async (member: EnrolledAdminRecord) => {
    const nextStatus: EnrolledAdminRecord['status'] =
      member.status === 'active' ? 'revoked' : 'active';
    try {
      const res = await fetch(`/api/admin/team/${encodeURIComponent(member.id)}/status`, {
        method: 'PATCH',
        headers: authHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setDeskError(data.error || 'Unable to update team access.');
        return;
      }
      setTeam((prev) =>
        prev.map((item) => (item.id === member.id ? { ...item, status: nextStatus } : item))
      );
      flashNotice(`${member.name} access set to ${nextStatus}.`);
    } catch {
      setDeskError('Network error while updating team access.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeskError('');
    const parsed = whatsappSettingsSchema.safeParse({
      whatsappNumber: whatsappInput,
      deskLabel: deskLabelInput,
    });
    if (!parsed.success) {
      setDeskError(parsed.error.issues[0]?.message || 'Check WhatsApp settings.');
      return;
    }
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: authHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as { settings?: HospitalDeskSettings; error?: string };
      if (!res.ok || !data.settings) {
        setDeskError(data.error || 'Unable to save settings.');
        return;
      }
      setSettings(data.settings);
      setWhatsappInput(data.settings.whatsappNumber);
      setDeskLabelInput(data.settings.deskLabel);
      flashNotice('Hospital WhatsApp & desk settings updated live.');
    } catch {
      setDeskError('Network error while saving settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredAppointments = useMemo(() => {
    const q = apptQuery.trim().toLowerCase();
    return serverAppointments.filter((item) => {
      if (apptStatusFilter !== 'All' && item.status !== apptStatusFilter) return false;
      if (apptSourceFilter !== 'All' && (item.source ?? 'website') !== apptSourceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q)
      );
    });
  }, [serverAppointments, apptQuery, apptStatusFilter, apptSourceFilter]);

  const filteredMessages = useMemo(() => {
    const q = msgQuery.trim().toLowerCase();
    return serverMessages.filter((item) => {
      if (msgStatusFilter !== 'All' && item.status !== msgStatusFilter) return false;
      if (msgSubjectFilter !== 'All' && item.subject !== msgSubjectFilter) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [serverMessages, msgQuery, msgStatusFilter, msgSubjectFilter]);

  const metrics = computeAdminMetrics(serverAppointments, serverMessages);
  const pendingAppointments = useMemo(
    () => serverAppointments.filter((item) => item.status === 'Scheduled'),
    [serverAppointments]
  );
  const activeTeamCount = team.filter((t) => t.status === 'active').length;

  const unifiedDbRows = useMemo(() => {
    const q = dbQuery.trim().toLowerCase();
    const rows: Array<{
      key: string;
      kind: Exclude<DbFilter, 'all'>;
      ref: string;
      primary: string;
      contact: string;
      category: string;
      details: string;
      status: string;
      time: string;
      onInspect?: () => void;
    }> = [];

    for (const a of serverAppointments) {
      rows.push({
        key: `appt-${a.id}`,
        kind: 'appointment',
        ref: a.id,
        primary: a.name,
        contact: a.phone,
        category: `${a.department} · ${a.preferredDate} · ${sourceLabel(a.source)}`,
        details: [a.notes ? `Notes: ${a.notes}` : 'No notes added', a.decisionNote ? `Decision note: ${a.decisionNote}` : '']
          .filter(Boolean)
          .join(' | '),
        status: a.status,
        time: a.createdAt,
        onInspect: () => openAppointmentInspector(a),
      });
    }
    for (const m of serverMessages) {
      rows.push({
        key: `msg-${m.id}`,
        kind: 'message',
        ref: m.id,
        primary: m.name,
        contact: m.phone,
        category: `${m.subject} · ${sourceLabel(m.source)}`,
        details: m.message,
        status: m.status,
        time: m.createdAt,
        onInspect: () => openMessageInspector(m),
      });
    }
    for (const act of auditLogs) {
      rows.push({
        key: `act-${act.id}`,
        kind: 'activity',
        ref: act.target || act.id,
        primary: act.actor,
        contact: 'Activity Log',
        category: act.action.replaceAll('_', ' '),
        details: act.detail,
        status: 'Logged',
        time: act.createdAt,
      });
    }
    for (const member of team) {
      rows.push({
        key: `team-${member.id}`,
        kind: 'team',
        ref: member.id,
        primary: member.name,
        contact: member.email ? `${member.phone} · ${member.email}` : member.phone,
        category: `${member.roleLabel} · ${member.accessLevel}`,
        details: `Enrolled desk account (${member.status})`,
        status: member.status,
        time: member.enrolledAt,
      });
    }

    return rows.filter((row) => {
      if (dbFilter !== 'all' && row.kind !== dbFilter) return false;
      if (!q) return true;
      return (
        row.ref.toLowerCase().includes(q) ||
        row.primary.toLowerCase().includes(q) ||
        row.contact.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.details.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q)
      );
    });
  }, [serverAppointments, serverMessages, auditLogs, team, dbFilter, dbQuery]);

  const totalDbCount =
    serverAppointments.length + serverMessages.length + auditLogs.length + team.length;

  // Unauthenticated / Enrollment Screen (NO password required right now!)
  if (!adminUser) {
    return (
      <div className="mx-auto max-w-7xl px-5 pb-28 pt-12 sm:px-8 sm:pb-32 sm:pt-16">
        <ScrollReveal direction="up">
          <div className="mx-auto max-w-lg rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-8 sm:p-10">
            <div className="flex items-center gap-3 text-[#489FB5]">
              <UserCheck className="h-5 w-5" />
              <span className="text-sm font-medium">
                {passwordLockEnabled
                  ? 'Password-locked admin desk'
                  : 'Open enrollment · No password required yet'}
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-medium text-[#1A2530]">
              <LiquidText
                text={passwordLockEnabled ? 'Admin Desk Sign In' : 'Claim Admin Desk Access'}
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                lastWordTint="#358399"
                viscosity={0.5}
                priority
                compact
                textClassName="font-display font-medium tracking-tight"
              />
            </h1>

            {checkingSession ? (
              <p className="mt-4 text-sm text-[#5A6B7C]">Connecting to hospital desk...</p>
            ) : !apiAvailable ? (
              <p className="mt-4 text-sm leading-relaxed text-[#5A6B7C]">
                The hospital server API is offline on this static preview. Run the full-stack server or connect your Supabase environment variables to enable live Admin Desk enrollment and WhatsApp sync.
              </p>
            ) : passwordLockEnabled ? (
              <form onSubmit={handlePasswordLogin} noValidate className="mt-7 space-y-5">
                <div>
                  <label htmlFor="admin-login-email" className="block text-sm font-medium text-[#1A2530]">
                    Admin email
                  </label>
                  <input
                    id="admin-login-email"
                    type="email"
                    autoComplete="username"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@yourdomain.com"
                    className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="admin-login-pass" className="block text-sm font-medium text-[#1A2530]">
                    Password
                  </label>
                  <input
                    id="admin-login-pass"
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                  />
                </div>
                {authError ? (
                  <p role="alert" className="text-xs text-[#DC2626]">
                    {authError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#489FB5] bg-[#489FB5] px-6 py-2.5 text-sm font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60"
                >
                  {submittingAuth ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <>
                <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
                  Password protection is temporarily turned off as requested. Enter your desk details below to enroll and claim Admin Desk access right away. Every action is logged and can be revoked anytime from the Team tab.
                </p>

                <form onSubmit={handleEnroll} noValidate className="mt-7 space-y-5">
                  <div>
                    <label htmlFor="enroll-name" className="block text-sm font-medium text-[#1A2530]">
                      Full name
                    </label>
                    <input
                      id="enroll-name"
                      type="text"
                      value={enrollName}
                      onChange={(e) => setEnrollName(e.target.value)}
                      placeholder="e.g. Dr. Zubair Khan or Reception Staff"
                      className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="enroll-role" className="block text-sm font-medium text-[#1A2530]">
                        Desk role
                      </label>
                      <select
                        id="enroll-role"
                        value={enrollRole}
                        onChange={(e) => setEnrollRole(e.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                      >
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role} value={role} className="bg-[#FFFFFF] text-[#1A2530]">
                            {role}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="enroll-phone" className="block text-sm font-medium text-[#1A2530]">
                        Mobile / WhatsApp
                      </label>
                      <input
                        id="enroll-phone"
                        type="tel"
                        value={enrollPhone}
                        onChange={(e) => setEnrollPhone(e.target.value)}
                        placeholder="+91 98XXX XXXXX"
                        className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm tabular-nums text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="enroll-email" className="block text-sm font-medium text-[#1A2530]">
                      Email (optional)
                    </label>
                    <input
                      id="enroll-email"
                      type="email"
                      value={enrollEmail}
                      onChange={(e) => setEnrollEmail(e.target.value)}
                      placeholder="name@hospital.com"
                      className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                    />
                  </div>

                  {authError ? (
                    <p role="alert" className="text-xs text-[#DC2626]">
                      {authError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={submittingAuth}
                    className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-[#489FB5] bg-[#489FB5] px-6 py-2.5 text-sm font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60"
                  >
                    {submittingAuth ? 'Enrolling...' : 'Claim Admin Desk Access'}
                  </button>
                </form>

                <div className="mt-6 flex items-start gap-2.5 border-t border-[#E1EFF4] pt-4 text-xs leading-relaxed text-[#5A6B7C]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#489FB5]" />
                  <p>
                    Protected with input sanitization, rate limiting, HttpOnly signed sessions, audit logging, and Supabase Row-Level Security. Turn on password lock anytime by setting <span className="text-[#1A2530]">ADMIN_PASSWORD</span> when ready.
                  </p>
                </div>
              </>
            )}
          </div>
        </ScrollReveal>
      </div>
    );
  }

  // Authenticated Full Hospital Admin Desk
  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-18">
      <div className="flex flex-col justify-between gap-6 border-b border-[#E1EFF4] pb-8 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#489FB5]">
            {sanitizePlainText(adminUser.name, 100)} ·{' '}
            {adminUser.accessLevel === 'owner' ? 'Owner Admin' : 'Enrolled Staff'}
            {adminUser.roleLabel ? ` · ${sanitizePlainText(adminUser.roleLabel, 80)}` : ''}
          </p>
          <h1 className="mt-2 font-display text-4xl font-medium tracking-tight text-[#1A2530]">
            <LiquidText
              text="Hospital Admin Desk"
              color="#1A2530"
              highlight="#C4E4EC"
              accentColor="#489FB5"
              lastWordTint="#358399"
              viscosity={0.5}
              priority
              textClassName="font-display font-medium tracking-tight"
            />
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5A6B7C]">
            <span>
              {streamConnected ? 'Real-time sync active' : 'Reconnecting live stream...'}
            </span>
            <span>
              Backend:{' '}
              {settings.storageBackend === 'supabase'
                ? 'Supabase PostgreSQL'
                : 'Persistent Local DB (Ready for Supabase)'}
            </span>
            <span>
              {settings.passwordLockEnabled
                ? 'Password lock enabled'
                : 'Temporary open enrollment active'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <button
            type="button"
            onClick={() => void loadAllRecords()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#1A2530] shadow-[0_2px_8px_rgba(26,37,48,0.04)] transition-colors hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#1A2530] shadow-[0_2px_8px_rgba(26,37,48,0.04)] transition-colors hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {deskNotice ? (
        <div
          role="status"
          className="mt-5 flex items-center gap-2 rounded-2xl border border-[#C4E4EC] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] px-4 py-3 text-xs text-[#1A2530]"
        >
          <Check className="h-4 w-4 shrink-0 text-[#489FB5]" />
          <span>{deskNotice}</span>
        </div>
      ) : null}

      {deskError ? (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-2 border rounded-2xl border-[#FECACA] bg-[#FFFFFF] px-4 py-3 text-xs text-[#1A2530]"
        >
          <span>{deskError}</span>
          <button type="button" onClick={() => setDeskError('')} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {recentDecision ? (
        <div
          role="status"
          className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-[#82C0CC] bg-[#E8F4F8] px-4 py-3.5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#1A2530]">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#489FB5]" />
            <p>
              <span className="font-semibold">
                {recentDecision.status === 'Confirmed' ? 'Accepted' : 'Rejected'} {recentDecision.id}
              </span>{' '}
              ({sanitizePlainText(recentDecision.name, 100)}). The patient’s website status tracker now shows this decision live.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isSafeUrl(recentDecision.waUrl) ? (
              <a
                href={recentDecision.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#489FB5] bg-[#489FB5] px-3 text-xs font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Notify Patient on WhatsApp
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setRecentDecision(null)}
              aria-label="Dismiss decision banner"
              className="inline-flex h-8 w-8 items-center justify-center border border-[#E1EFF4] text-[#5A6B7C] hover:text-[#1A2530]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* KPI Strip */}
      <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 border-b border-[#E1EFF4] pb-8 lg:grid-cols-5">
        <div>
          <p className="text-xs text-[#5A6B7C]">Today’s appointments</p>
          <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-[#489FB5]">
            {metrics.todayAppointments}
          </p>
        </div>
        <div className="lg:border-l lg:border-[#E1EFF4] lg:pl-7">
          <p className="text-xs text-[#5A6B7C]">Total appointments</p>
          <p className="mt-2 font-display text-4xl font-medium tabular-nums text-[#1A2530]">
            {metrics.totalAppointments}
          </p>
        </div>
        <div className="lg:border-l lg:border-[#E1EFF4] lg:pl-7">
          <p className="text-xs text-[#5A6B7C]">Open messages</p>
          <p className="mt-2 font-display text-4xl font-semibold tabular-nums text-[#489FB5]">
            {metrics.pendingMessages}
          </p>
        </div>
        <div className="lg:border-l lg:border-[#E1EFF4] lg:pl-7">
          <p className="text-xs text-[#5A6B7C]">Enrolled staff</p>
          <p className="mt-2 font-display text-4xl font-medium tabular-nums text-[#1A2530]">
            {activeTeamCount}
          </p>
        </div>
        <div className="lg:border-l lg:border-[#E1EFF4] lg:pl-7">
          <p className="text-xs text-[#5A6B7C]">Doctors listed</p>
          <p className="mt-2 font-display text-4xl font-medium tabular-nums text-[#1A2530]">
            {metrics.activeDoctors}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin desk sections"
        className="mt-8 flex flex-wrap gap-2"
      >
        {(
          [
            ['database', `Database (${totalDbCount})`],
            ['appointments', `Appointments (${serverAppointments.length})`],
            ['messages', `Messages (${serverMessages.length})`],
            ['live', `Live Feed (${liveFeed.length})`],
            ['team', `Enrolled Team (${team.length})`],
            ['settings', 'WhatsApp & DB'],
            ['audit', `Audit Log (${auditLogs.length})`],
          ] as [AdminTab, string][]
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            onClick={() => setActiveTab(tabId)}
            className={`whitespace-nowrap border px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === tabId
                ? 'rounded-full border-[#489FB5] bg-[#489FB5] font-semibold text-[#FFFFFF]'
                : 'rounded-full border-[#E1EFF4] bg-[#FFFFFF] text-[#5A6B7C] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loadingRecords ? (
        <p className="mt-8 text-sm text-[#5A6B7C]">Loading latest hospital desk records...</p>
      ) : activeTab === 'database' ? (
        <div className="mt-6 space-y-5">
          <div className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex items-center gap-2 text-[#489FB5]">
                  <Database className="h-4 w-4" />
                  <h2 className="text-sm font-semibold text-[#1A2530]">
                    Unified Real-Time Hospital Database
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6B7C]">
                  Every filled patient registration field, note/symptom, enquiry, decision, team enrollment, and activity streams live here and persists across restarts. Click <span className="text-[#1A2530]">Details</span> on any patient or enquiry row to view every field and timeline.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    downloadSafeCsv(
                      `rehnuma-full-patients-${todayIso}.csv`,
                      [
                        'Reference',
                        'Patient Name',
                        'Mobile',
                        'Department',
                        'Preferred Date',
                        'Status',
                        'Channel',
                        'Patient Notes / Symptoms',
                        'Hospital Decision Note',
                        'Submitted At',
                        'Updated At',
                      ],
                      serverAppointments.map((a) => [
                        a.id,
                        a.name,
                        a.phone,
                        a.department,
                        a.preferredDate,
                        a.status,
                        sourceLabel(a.source),
                        a.notes,
                        a.decisionNote ?? '',
                        a.createdAt,
                        a.updatedAt ?? '',
                      ])
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-3.5 text-xs font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Patient CSV
                </button>
                <button
                  type="button"
                  disabled={exportingDb}
                  onClick={() => void handleDownloadDbBackup()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#489FB5] bg-[#489FB5] px-3.5 text-xs font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60"
                >
                  <Database className="h-3.5 w-3.5" />
                  {exportingDb ? 'Exporting...' : 'JSON Backup'}
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['all', `All (${totalDbCount})`],
                    ['appointment', `Appointments (${serverAppointments.length})`],
                    ['message', `Messages (${serverMessages.length})`],
                    ['activity', `Activities (${auditLogs.length})`],
                    ['team', `Team (${team.length})`],
                  ] as [DbFilter, string][]
                ).map(([fId, fLabel]) => (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => setDbFilter(fId)}
                    className={`border px-3 py-1.5 text-xs font-medium transition-colors ${
                      dbFilter === fId
                        ? 'rounded-full border-[#489FB5] bg-[#489FB5] font-semibold text-[#FFFFFF]'
                        : 'rounded-full border-[#E1EFF4] bg-[#FFFFFF] text-[#5A6B7C] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]'
                    }`}
                  >
                    {fLabel}
                  </button>
                ))}
              </div>
              <div className="relative w-full lg:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6B7C]" />
                <input
                  type="text"
                  value={dbQuery}
                  onChange={(e) => setDbQuery(e.target.value)}
                  placeholder="Search name, phone, ref, or notes"
                  className="h-9 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] pl-9 pr-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] ">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E1EFF4] text-xs text-[#5A6B7C]">
                  <th className="px-4 py-3.5 font-medium">Type &amp; Ref</th>
                  <th className="px-4 py-3.5 font-medium">Patient / Actor</th>
                  <th className="px-4 py-3.5 font-medium">Department / Action</th>
                  <th className="px-4 py-3.5 font-medium">Filled Details / Notes</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 font-medium">Time</th>
                  <th className="px-4 py-3.5 font-medium text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFF4]">
                {unifiedDbRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-[#5A6B7C]">
                      No matching database records found.
                    </td>
                  </tr>
                ) : (
                  unifiedDbRows.map((row) => (
                    <tr key={row.key} className="hover:bg-[#F0F7FA]">
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                        <p className="capitalize font-semibold text-[#1A2530]">{row.kind}</p>
                        <p className="tabular-nums text-[#489FB5]">{sanitizePlainText(row.ref, 40)}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-medium text-[#1A2530]">{sanitizePlainText(row.primary, 120)}</p>
                        <p className="whitespace-nowrap tabular-nums text-[#5A6B7C]">{sanitizePlainText(row.contact, 120)}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#5A6B7C]">
                        {sanitizePlainText(row.category, 140)}
                      </td>
                      <td className="max-w-sm px-4 py-3.5 text-xs leading-relaxed text-[#5A6B7C]">
                        {sanitizePlainText(row.details, 500)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-[#1A2530]">{row.status}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-[#5A6B7C]">
                        {sanitizePlainText(row.time, 40)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {row.onInspect ? (
                          <button
                            type="button"
                            onClick={row.onInspect}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-3 text-[11px] font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                          >
                            <Eye className="h-3 w-3" />
                            Details
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#5A6B7C]/70">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'appointments' ? (
        <div className="mt-6 space-y-5">
          {pendingAppointments.length > 0 ? (
            <div className="rounded-2xl border border-[#C4E4EC] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-5">
              <div className="flex items-center gap-2 text-[#489FB5]">
                <Bell className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-[#1A2530]">
                  Incoming registrations awaiting decision ({pendingAppointments.length})
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#5A6B7C]">
                Accept or reject directly below. The patient receives an instant notification on their tracking screen, and you can send the update to their WhatsApp in one tap.
              </p>
              <ul className="mt-4 divide-y divide-[#E1EFF4] border-t border-[#E1EFF4]">
                {pendingAppointments.slice(0, 5).map((pending) => (
                  <li
                    key={pending.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 text-xs">
                      <p className="font-semibold text-[#1A2530]">
                        {sanitizePlainText(pending.name, 120)}{' '}
                        <span className="font-normal tabular-nums text-[#489FB5]">
                          · {sanitizePlainText(pending.id, 40)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[#5A6B7C]">
                        {sanitizePlainText(pending.department, 80)} · {sanitizePlainText(pending.preferredDate, 20)} · {sanitizePlainText(pending.phone, 24)} · {sanitizePlainText(pending.createdAt, 40)}
                      </p>
                      {pending.notes ? (
                        <p className="mt-1 text-[11px] text-[#5A6B7C]">
                          Notes: {sanitizePlainText(pending.notes, 200)}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openAppointmentInspector(pending)}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSetAppointmentStatus(pending.id, 'Confirmed')}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#489FB5] bg-[#489FB5] px-3 text-xs font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSetAppointmentStatus(pending.id, 'Rejected')}
                        className="inline-flex h-8 items-center gap-1 border rounded-full border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#DC2626] hover:text-[#FFFFFF]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6B7C]" />
                <input
                  type="text"
                  value={apptQuery}
                  onChange={(e) => setApptQuery(e.target.value)}
                  placeholder="Search patient, mobile, reference, or department"
                  className="h-10 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] pl-9 pr-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter appointments by status"
                value={apptStatusFilter}
                onChange={(e) =>
                  setApptStatusFilter(e.target.value as 'All' | AppointmentRecord['status'])
                }
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              >
                <option value="All" className="bg-[#FFFFFF] text-[#1A2530]">All statuses</option>
                {APPOINTMENT_STATUSES.map((s) => (
                  <option key={s} value={s} className="bg-[#FFFFFF] text-[#1A2530]">
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter appointments by source"
                value={apptSourceFilter}
                onChange={(e) =>
                  setApptSourceFilter(e.target.value as 'All' | RegistrationSource)
                }
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              >
                <option value="All" className="bg-[#FFFFFF] text-[#1A2530]">All channels</option>
                <option value="website" className="bg-[#FFFFFF] text-[#1A2530]">Website DB</option>
                <option value="whatsapp" className="bg-[#FFFFFF] text-[#1A2530]">WhatsApp</option>
                <option value="walk_in" className="bg-[#FFFFFF] text-[#1A2530]">Walk-in</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowWalkIn((v) => !v)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#489FB5] bg-[#489FB5] px-4 text-xs font-semibold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Walk-in / Phone
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadSafeCsv(
                    `rehnuma-appointments-${todayIso}.csv`,
                    ['Ref', 'Patient', 'Phone', 'Department', 'Date', 'Status', 'Source', 'Notes'],
                    filteredAppointments.map((a) => [
                      a.id,
                      a.name,
                      a.phone,
                      a.department,
                      a.preferredDate,
                      a.status,
                      sourceLabel(a.source),
                      a.notes,
                    ])
                  )
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-4 text-xs font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {showWalkIn ? (
            <form
              onSubmit={handleCreateWalkIn}
              className="grid grid-cols-1 gap-4 rounded-2xl border border-[#C4E4EC] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              <input
                type="text"
                required
                placeholder="Patient full name"
                value={walkInForm.name}
                onChange={(e) => setWalkInForm({ ...walkInForm, name: e.target.value })}
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
              />
              <input
                type="tel"
                required
                placeholder="+91 98XXX XXXXX"
                value={walkInForm.phone}
                onChange={(e) => setWalkInForm({ ...walkInForm, phone: e.target.value })}
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
              />
              <select
                value={walkInForm.department}
                onChange={(e) => setWalkInForm({ ...walkInForm, department: e.target.value })}
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.id} value={d.name} className="bg-[#FFFFFF] text-[#1A2530]">
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={walkInForm.preferredDate}
                onChange={(e) => setWalkInForm({ ...walkInForm, preferredDate: e.target.value })}
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              />
              <select
                value={walkInForm.source}
                onChange={(e) =>
                  setWalkInForm({ ...walkInForm, source: e.target.value as RegistrationSource })
                }
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              >
                <option value="walk_in" className="bg-[#FFFFFF] text-[#1A2530]">Walk-in</option>
                <option value="whatsapp" className="bg-[#FFFFFF] text-[#1A2530]">WhatsApp</option>
                <option value="website" className="bg-[#FFFFFF] text-[#1A2530]">Website</option>
              </select>
              <input
                type="text"
                placeholder="Notes (optional)"
                value={walkInForm.notes}
                onChange={(e) => setWalkInForm({ ...walkInForm, notes: e.target.value })}
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
              />
              <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                <button
                  type="submit"
                  disabled={savingWalkIn}
                  className="inline-flex h-10 items-center rounded-full border border-[#489FB5] bg-[#489FB5] px-5 text-xs font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60"
                >
                  {savingWalkIn ? 'Saving...' : 'Save Appointment'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowWalkIn(false)}
                  className="inline-flex h-10 items-center border rounded-full border-[#E1EFF4] bg-[#FFFFFF] px-4 text-xs text-[#5A6B7C] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          <div className="overflow-x-auto rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] ">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E1EFF4] text-xs text-[#5A6B7C]">
                  <th className="px-4 py-3.5 font-medium">Reference</th>
                  <th className="px-4 py-3.5 font-medium">Patient</th>
                  <th className="px-4 py-3.5 font-medium">Department</th>
                  <th className="px-4 py-3.5 font-medium">Date</th>
                  <th className="px-4 py-3.5 font-medium">Channel</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFF4]">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-[#5A6B7C]">
                      No matching appointments found.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((appt) => {
                    const waUrl = buildAdminAppointmentReplyUrl(appt);
                    const telHref = `tel:${appt.phone.replace(/[^\d+]/g, '')}`;
                    return (
                      <tr key={appt.id} className="hover:bg-[#F0F7FA]">
                        <td className="px-4 py-4 tabular-nums text-xs text-[#489FB5]">
                          {sanitizePlainText(appt.id, 40)}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-[#1A2530]">
                            {sanitizePlainText(appt.name, 120)}
                          </p>
                          <p className="text-xs tabular-nums text-[#5A6B7C]">
                            {sanitizePlainText(appt.phone, 24)} · {sanitizePlainText(appt.createdAt, 40)}
                          </p>
                          {appt.notes ? (
                            <p className="mt-1 max-w-xs text-xs text-[#5A6B7C]">
                              Notes: {sanitizePlainText(appt.notes, 180)}
                            </p>
                          ) : null}
                          {appt.decisionNote ? (
                            <p className="mt-0.5 max-w-xs text-[11px] text-[#489FB5]">
                              Hospital note: {sanitizePlainText(appt.decisionNote, 180)}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-4 text-xs text-[#5A6B7C]">
                          {sanitizePlainText(appt.department, 80)}
                        </td>
                        <td className="px-4 py-4 tabular-nums text-xs text-[#5A6B7C]">
                          {sanitizePlainText(appt.preferredDate, 20)}
                        </td>
                        <td className="px-4 py-4 text-xs text-[#5A6B7C]">
                          {sourceLabel(appt.source)}
                        </td>
                        <td className="px-4 py-4">
                          <select
                            aria-label={`Status for ${appt.id}`}
                            value={appt.status}
                            onChange={(e) =>
                              void handleSetAppointmentStatus(
                                appt.id,
                                e.target.value as AppointmentRecord['status']
                              )
                            }
                            className="h-8 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-2 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                          >
                            {APPOINTMENT_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-[#FFFFFF] text-[#1A2530]">
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openAppointmentInspector(appt)}
                              title="View full patient details"
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-3 text-[11px] font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                            >
                              <Eye className="h-3 w-3" />
                              Details
                            </button>
                            {appt.status === 'Scheduled' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleSetAppointmentStatus(appt.id, 'Confirmed')}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#489FB5] bg-[#489FB5] px-2.5 text-[11px] font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399]"
                                >
                                  <Check className="h-3 w-3" />
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSetAppointmentStatus(appt.id, 'Rejected')}
                                  className="inline-flex h-8 items-center gap-1 border rounded-full border-[#FECACA] bg-[#FEF2F2] px-2.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#DC2626] hover:text-[#FFFFFF]"
                                >
                                  <X className="h-3 w-3" />
                                  Reject
                                </button>
                              </>
                            ) : null}
                            {isSafeUrl(waUrl) ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Notify patient on WhatsApp"
                                className="inline-flex h-8 w-8 items-center justify-center border border-[#C4E4EC] bg-transparent text-[#489FB5] hover:border-[#489FB5]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            {isSafeUrl(telHref) ? (
                              <a
                                href={telHref}
                                title="Call patient"
                                className="inline-flex h-8 w-8 items-center justify-center border border-[#C4E4EC] bg-transparent text-[#1A2530] hover:border-[#489FB5] hover:text-[#489FB5]"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            {confirmDeleteAppt === appt.id ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteAppointment(appt.id)}
                                className="h-8 border rounded-full border-[#DC2626] bg-[#DC2626] px-2.5 text-[11px] font-semibold text-[#FFFFFF] hover:bg-[#B91C1C]"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Remove record"
                                onClick={() => setConfirmDeleteAppt(appt.id)}
                                className="inline-flex h-8 w-8 items-center justify-center border border-[#C4E4EC] rounded-full bg-[#FFFFFF] text-[#5A6B7C] hover:border-[#DC2626]/50 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'messages' ? (
        <div className="mt-6 space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6B7C]" />
                <input
                  type="text"
                  value={msgQuery}
                  onChange={(e) => setMsgQuery(e.target.value)}
                  placeholder="Search sender, phone, or message"
                  className="h-10 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] pl-9 pr-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter messages by status"
                value={msgStatusFilter}
                onChange={(e) =>
                  setMsgStatusFilter(e.target.value as 'All' | ContactMessageRecord['status'])
                }
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              >
                <option value="All" className="bg-[#FFFFFF] text-[#1A2530]">All statuses</option>
                <option value="Open" className="bg-[#FFFFFF] text-[#1A2530]">Open</option>
                <option value="Reviewed" className="bg-[#FFFFFF] text-[#1A2530]">Reviewed</option>
              </select>
              <select
                aria-label="Filter messages by category"
                value={msgSubjectFilter}
                onChange={(e) =>
                  setMsgSubjectFilter(e.target.value as 'All' | ContactMessageRecord['subject'])
                }
                className="h-10 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
              >
                <option value="All" className="bg-[#FFFFFF] text-[#1A2530]">All categories</option>
                {CONTACT_SUBJECTS.map((sub) => (
                  <option key={sub} value={sub} className="bg-[#FFFFFF] text-[#1A2530]">
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                downloadSafeCsv(
                  `rehnuma-messages-${todayIso}.csv`,
                  ['Ref', 'Sender', 'Phone', 'Category', 'Channel', 'Status', 'Message'],
                  filteredMessages.map((m) => [
                    m.id,
                    m.name,
                    m.phone,
                    m.subject,
                    sourceLabel(m.source),
                    m.status,
                    m.message,
                  ])
                )
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-4 text-xs font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] ">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E1EFF4] text-xs text-[#5A6B7C]">
                  <th className="px-4 py-3.5 font-medium">Reference</th>
                  <th className="px-4 py-3.5 font-medium">Sender</th>
                  <th className="px-4 py-3.5 font-medium">Category</th>
                  <th className="px-4 py-3.5 font-medium">Message</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFF4]">
                {filteredMessages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-xs text-[#5A6B7C]">
                      No matching messages found.
                    </td>
                  </tr>
                ) : (
                  filteredMessages.map((msg) => {
                    const waUrl = buildAdminMessageReplyUrl(msg);
                    const telHref = `tel:${msg.phone.replace(/[^\d+]/g, '')}`;
                    return (
                      <tr key={msg.id} className="hover:bg-[#F0F7FA]">
                        <td className="px-4 py-4 tabular-nums text-xs text-[#489FB5]">
                          {sanitizePlainText(msg.id, 40)}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-[#1A2530]">
                            {sanitizePlainText(msg.name, 120)}
                          </p>
                          <p className="text-xs tabular-nums text-[#5A6B7C]">
                            {sanitizePlainText(msg.phone, 24)} · {sourceLabel(msg.source)} · {sanitizePlainText(msg.createdAt, 40)}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs text-[#5A6B7C]">
                          {sanitizePlainText(msg.subject, 60)}
                        </td>
                        <td className="max-w-xs px-4 py-4 text-xs leading-relaxed text-[#5A6B7C]">
                          {sanitizePlainText(msg.message, 1500)}
                        </td>
                        <td className="px-4 py-4 text-xs text-[#1A2530]">{msg.status}</td>
                        <td className="px-4 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openMessageInspector(msg)}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-2.5 text-xs text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                            >
                              <Eye className="h-3 w-3" />
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleMessage(msg)}
                              className="h-8 whitespace-nowrap rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-2.5 text-xs text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                            >
                              {msg.status === 'Open' ? 'Mark reviewed' : 'Reopen'}
                            </button>
                            {isSafeUrl(waUrl) ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Reply on WhatsApp"
                                className="inline-flex h-8 w-8 items-center justify-center border border-[#C4E4EC] bg-transparent text-[#489FB5] hover:border-[#489FB5]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            {isSafeUrl(telHref) ? (
                              <a
                                href={telHref}
                                title="Call sender"
                                className="inline-flex h-8 w-8 items-center justify-center border border-[#C4E4EC] bg-transparent text-[#1A2530] hover:border-[#489FB5] hover:text-[#489FB5]"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            {confirmDeleteMsg === msg.id ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMessage(msg.id)}
                                className="h-8 border rounded-full border-[#DC2626] bg-[#DC2626] px-2.5 text-[11px] font-semibold text-[#FFFFFF] hover:bg-[#B91C1C]"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Remove message"
                                onClick={() => setConfirmDeleteMsg(msg.id)}
                                className="inline-flex h-8 w-8 items-center justify-center border border-[#C4E4EC] rounded-full bg-[#FFFFFF] text-[#5A6B7C] hover:border-[#DC2626]/50 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'live' ? (
        <div className="mt-6 rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#489FB5]">
            <Activity className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-[#1A2530]">
              Real-Time Registration &amp; Desk Activity
            </h2>
          </div>
          <p className="mt-2 text-xs text-[#5A6B7C]">
            Any appointment or message submitted through the website database or WhatsApp flow appears here instantaneously without refreshing.
          </p>
          <ul className="mt-6 divide-y divide-[#E1EFF4] border-t border-[#E1EFF4]">
            {liveFeed.length === 0 ? (
              <li className="py-8 text-center text-xs text-[#5A6B7C]">
                Waiting for live incoming events...
              </li>
            ) : (
              liveFeed.map((item) => (
                <li key={item.id} className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-medium text-[#1A2530]">{item.label}</p>
                    <p className="text-xs text-[#5A6B7C]">{item.detail}</p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-[#489FB5]">{item.time}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : activeTab === 'team' ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-5 text-xs leading-relaxed text-[#5A6B7C]">
            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#489FB5]" />
              <p>
                Everyone who enrolls on the Admin Desk appears here with their role and timestamp. You can immediately revoke access for any member below. When you are ready to enable passwords, set <span className="text-[#1A2530]">ADMIN_PASSWORD</span> on the server or enable Supabase Auth sign-in.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] ">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E1EFF4] text-xs text-[#5A6B7C]">
                  <th className="px-4 py-3.5 font-medium">ID</th>
                  <th className="px-4 py-3.5 font-medium">Member</th>
                  <th className="px-4 py-3.5 font-medium">Desk Role</th>
                  <th className="px-4 py-3.5 font-medium">Level</th>
                  <th className="px-4 py-3.5 font-medium">Enrolled</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 font-medium text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFF4]">
                {team.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-xs text-[#5A6B7C]">
                      No enrolled staff yet.
                    </td>
                  </tr>
                ) : (
                  team.map((member) => (
                    <tr key={member.id} className="hover:bg-[#F0F7FA]">
                      <td className="px-4 py-4 tabular-nums text-xs text-[#489FB5]">
                        {sanitizePlainText(member.id, 30)}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-[#1A2530]">
                          {sanitizePlainText(member.name, 120)}
                        </p>
                        <p className="text-xs text-[#5A6B7C]">
                          {sanitizePlainText(member.phone, 24)}
                          {member.email ? ` · ${sanitizePlainText(member.email, 160)}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-[#5A6B7C]">
                        {sanitizePlainText(member.roleLabel, 80)}
                      </td>
                      <td className="px-4 py-4 text-xs capitalize text-[#489FB5]">
                        {member.accessLevel}
                      </td>
                      <td className="px-4 py-4 text-xs text-[#5A6B7C]">
                        {sanitizePlainText(member.enrolledAt, 40)}
                      </td>
                      <td className="px-4 py-4 text-xs capitalize text-[#1A2530]">
                        {member.status}
                      </td>
                      <td className="px-4 py-4 text-right">
                        {member.id === adminUser.enrollmentId ? (
                          <span className="text-xs text-[#5A6B7C]">Current session</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleUpdateMemberStatus(member)}
                            className="h-8 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-3 text-xs text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                          >
                            {member.status === 'active' ? 'Revoke' : 'Restore'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'settings' ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-6 sm:p-8 lg:col-span-7"
          >
            <h2 className="font-display text-2xl font-medium text-[#1A2530]">
              WhatsApp Desk Configuration
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5A6B7C]">
              Changes saved here immediately update the WhatsApp number used on both the Book Appointment and Contact pages so patients reach the active desk line.
            </p>

            <div className="mt-6 space-y-5">
              <div>
                <label htmlFor="wa-number" className="block text-sm font-medium text-[#1A2530]">
                  Hospital WhatsApp number (with country code)
                </label>
                <input
                  id="wa-number"
                  type="tel"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="919457605483"
                  className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm tabular-nums text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="desk-label" className="block text-sm font-medium text-[#1A2530]">
                  Desk label
                </label>
                <input
                  id="desk-label"
                  type="text"
                  value={deskLabelInput}
                  onChange={(e) => setDeskLabelInput(e.target.value)}
                  placeholder="Rehnuma Cosmos 24x7 Reception"
                  className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#489FB5] bg-[#489FB5] px-6 py-2.5 text-sm font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save WhatsApp Settings'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-2.5 text-[#489FB5]">
              <Database className="h-4 w-4" />
              <h2 className="text-sm font-semibold text-[#1A2530]">
                Supabase PostgreSQL Connection
              </h2>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#5A6B7C]">
              Active storage:{' '}
              <span className="font-semibold text-[#1A2530]">
                {settings.storageBackend === 'supabase'
                  ? 'Connected to Supabase PostgreSQL'
                  : 'Live Server Store (ready for Supabase keys)'}
              </span>
            </p>
            <ol className="mt-5 space-y-3 border-t border-[#E1EFF4] pt-4 text-xs leading-relaxed text-[#5A6B7C]">
              <li>1. Create a Supabase project and run <span className="text-[#1A2530]">supabase/schema.sql</span> in the SQL Editor (enables RLS, blocks public reads, and turns on Realtime).</li>
              <li>2. Set server-only environment variables <span className="text-[#1A2530]">SUPABASE_URL</span> and <span className="text-[#1A2530]">SUPABASE_SERVICE_ROLE_KEY</span> in your hosting settings (never prefix with VITE_).</li>
              <li>3. Whenever you want password protection turned back on, set <span className="text-[#1A2530]">ADMIN_PASSWORD</span> on the server.</li>
            </ol>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] ">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E1EFF4] text-xs text-[#5A6B7C]">
                <th className="px-4 py-3.5 font-medium">Time</th>
                <th className="px-4 py-3.5 font-medium">Actor</th>
                <th className="px-4 py-3.5 font-medium">Action</th>
                <th className="px-4 py-3.5 font-medium">Target</th>
                <th className="px-4 py-3.5 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFF4]">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#5A6B7C]">
                    No audit activity recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F0F7FA]">
                    <td className="px-4 py-3.5 tabular-nums text-xs text-[#489FB5]">
                      {sanitizePlainText(entry.createdAt, 40)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#1A2530]">
                      {sanitizePlainText(entry.actor, 120)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5A6B7C]">
                      {sanitizePlainText(entry.action, 80)}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-xs text-[#5A6B7C]">
                      {sanitizePlainText(entry.target, 80)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5A6B7C]">
                      {sanitizePlainText(entry.detail, 500)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Patient / Enquiry Record Inspector Modal (portaled above stacking context & dock) */}
      {inspected
        ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full record details"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1A2530]/40 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspected(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E1EFF4] border-t-4 border-t-[#489FB5] bg-[#FFFFFF] shadow-[0_14px_34px_rgba(26,37,48,0.12)] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-[#E1EFF4] pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#489FB5]">
                  {inspected.kind === 'appointment'
                    ? 'Complete Patient Registration Record'
                    : 'Complete Contact Enquiry Record'}
                </p>
                <h2 className="mt-1 font-display text-2xl font-medium text-[#1A2530]">
                  {sanitizePlainText(inspected.data.name, 120)}
                </h2>
                <p className="mt-0.5 text-xs tabular-nums text-[#5A6B7C]">
                  Reference: {sanitizePlainText(inspected.data.id, 40)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Close record details"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#C4E4EC] bg-transparent text-[#5A6B7C] hover:border-[#489FB5] hover:text-[#1A2530]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {inspected.kind === 'appointment' ? (
              <div className="mt-5 space-y-5">
                <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Patient Full Name</dt>
                    <dd className="mt-1 font-medium text-[#1A2530]">{sanitizePlainText(inspected.data.name, 120)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Mobile / WhatsApp Number</dt>
                    <dd className="mt-1 font-medium tabular-nums text-[#1A2530]">{sanitizePlainText(inspected.data.phone, 24)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Department</dt>
                    <dd className="mt-1 text-[#1A2530]">{sanitizePlainText(inspected.data.department, 80)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Preferred Visit Date</dt>
                    <dd className="mt-1 tabular-nums text-[#1A2530]">{sanitizePlainText(inspected.data.preferredDate, 20)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Registration Channel</dt>
                    <dd className="mt-1 text-[#1A2530]">{sourceLabel(inspected.data.source)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Current Status</dt>
                    <dd className="mt-1 font-semibold text-[#489FB5]">{inspected.data.status}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Submitted At</dt>
                    <dd className="mt-1 tabular-nums text-[#5A6B7C]">{sanitizePlainText(inspected.data.createdAt, 40)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Last Updated</dt>
                    <dd className="mt-1 tabular-nums text-[#5A6B7C]">
                      {inspected.data.updatedAt
                        ? new Date(inspected.data.updatedAt).toLocaleString('en-IN')
                        : sanitizePlainText(inspected.data.createdAt, 40)}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-4">
                  <p className="text-[11px] text-[#5A6B7C]">Patient Notes / Symptoms</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#1A2530]">
                    {inspected.data.notes
                      ? sanitizePlainText(inspected.data.notes, 500)
                      : 'No notes or symptoms entered by the patient.'}
                  </p>
                </div>

                <div>
                  <label htmlFor="inspector-decision-note" className="block text-xs font-medium text-[#1A2530]">
                    Hospital decision note (visible on patient’s live notification tracker)
                  </label>
                  <input
                    id="inspector-decision-note"
                    type="text"
                    value={decisionNoteDraft}
                    onChange={(e) => setDecisionNoteDraft(e.target.value)}
                    placeholder="e.g. Arrive at 10:30 AM, Room 2 — or call reception to reschedule"
                    className="mt-2 h-10 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 text-xs text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSetAppointmentStatus(inspected.data.id, 'Confirmed', decisionNoteDraft)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#489FB5] bg-[#489FB5] px-4 text-xs font-semibold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept &amp; Save Note
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSetAppointmentStatus(inspected.data.id, 'Rejected', decisionNoteDraft)}
                    className="inline-flex h-10 items-center gap-1.5 border rounded-full border-[#FECACA] bg-[#FEF2F2] px-4 text-xs font-semibold text-[#B91C1C] hover:bg-[#DC2626] hover:text-[#FFFFFF]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject &amp; Save Note
                  </button>
                  <a
                    href={buildAdminAppointmentReplyUrl(inspected.data)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-4 text-xs font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#489FB5]" />
                    WhatsApp Patient
                  </a>
                  <a
                    href={`tel:${inspected.data.phone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-4 text-xs font-medium text-[#1A2530] hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#489FB5]" />
                    Call
                  </a>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Sender Name</dt>
                    <dd className="mt-1 font-medium text-[#1A2530]">{sanitizePlainText(inspected.data.name, 120)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Mobile Number</dt>
                    <dd className="mt-1 tabular-nums text-[#1A2530]">{sanitizePlainText(inspected.data.phone, 24)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Category</dt>
                    <dd className="mt-1 text-[#1A2530]">{sanitizePlainText(inspected.data.subject, 60)}</dd>
                  </div>
                  <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-3.5">
                    <dt className="text-[11px] text-[#5A6B7C]">Submitted At</dt>
                    <dd className="mt-1 tabular-nums text-[#5A6B7C]">{sanitizePlainText(inspected.data.createdAt, 40)}</dd>
                  </div>
                </dl>
                <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-4">
                  <p className="text-[11px] text-[#5A6B7C]">Full Message</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#1A2530]">
                    {sanitizePlainText(inspected.data.message, 1500)}
                  </p>
                </div>
              </div>
            )}

            {/* Filtered Activity History for this specific reference ID */}
            <div className="mt-6 border-t border-[#E1EFF4] pt-4">
              <h3 className="text-xs font-semibold text-[#1A2530]">
                Activity history for {sanitizePlainText(inspected.data.id, 40)}
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {auditLogs.filter((l) => l.target === inspected.data.id).length === 0 ? (
                  <li className="text-[#5A6B7C]">No recorded activity entries for this reference yet.</li>
                ) : (
                  auditLogs
                    .filter((l) => l.target === inspected.data.id)
                    .map((l) => (
                      <li key={l.id} className="flex flex-col justify-between gap-1 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3 py-2 sm:flex-row sm:items-center">
                        <div>
                          <span className="font-medium text-[#1A2530]">{sanitizePlainText(l.actor, 100)}</span>{' '}
                          <span className="text-[#489FB5]">{sanitizePlainText(l.action.replaceAll('_', ' '), 80)}</span>{' '}
                          <span className="text-[#5A6B7C]">— {sanitizePlainText(l.detail, 300)}</span>
                        </div>
                        <span className="shrink-0 tabular-nums text-[#5A6B7C]">{sanitizePlainText(l.createdAt, 40)}</span>
                      </li>
                    ))
                )}
              </ul>
            </div>
          </div>
        </div>,
            document.body
          )
        : null}
    </div>
  );
}
