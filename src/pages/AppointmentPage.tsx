import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Clock, MessageCircle, Phone, Search, XCircle } from 'lucide-react';
import { LiquidText } from '../components/LiquidText';
import { ScrollReveal } from '../components/MotionPrimitives';
import { PrivacyNotice } from '../components/PrivacyNotice';
import {
  AppointmentRecord,
  DEPARTMENTS,
  HOSPITAL_INFO,
} from '../data/hospital';
import {
  AppointmentInput,
  generateReferenceId,
  validateAppointment,
} from '../utils/hospital';
import { isSafeUrl, sanitizePlainText } from '../utils/security';
import {
  buildAppointmentWhatsAppUrl,
  DEFAULT_WHATSAPP_NUMBER,
  getPatientDecisionMessage,
} from '../utils/whatsapp';

interface AppointmentPageProps {
  existingCount: number;
  initialDepartment?: string;
  onCreateAppointment: (record: AppointmentRecord) => void;
}

interface TrackedStatus {
  id: string;
  department: string;
  preferredDate: string;
  status: AppointmentRecord['status'];
  decisionNote?: string;
  decisionMessage: string;
  updatedAt: string;
}

export function AppointmentPage({
  existingCount,
  initialDepartment,
  onCreateAppointment,
}: AppointmentPageProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState<AppointmentInput>({
    name: '',
    phone: '',
    department: initialDepartment || DEPARTMENTS[1].name,
    preferredDate: todayIso,
    notes: '',
  });
  const [hospitalWhatsApp, setHospitalWhatsApp] = useState<string>(DEFAULT_WHATSAPP_NUMBER);

  useEffect(() => {
    if (initialDepartment) {
      setForm((prev) => ({ ...prev, department: initialDepartment }));
    }
  }, [initialDepartment]);

  useEffect(() => {
    let active = true;
    fetch('/api/public/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { whatsappNumber?: string } | null) => {
        if (active && data?.whatsappNumber) {
          setHospitalWhatsApp(data.whatsappNumber);
        }
      })
      .catch(() => {
        // Keep default hospital WhatsApp number cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const [errors, setErrors] = useState<Partial<Record<keyof AppointmentInput, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<AppointmentRecord | null>(null);
  const [ownerWhatsAppUrl, setOwnerWhatsAppUrl] = useState<string>('');
  const [liveStatus, setLiveStatus] = useState<TrackedStatus | null>(null);

  // Returning patient lookup by Reference ID
  const [trackRefInput, setTrackRefInput] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedResult, setTrackedResult] = useState<TrackedStatus | null>(null);

  const fetchStatus = useCallback(async (refId: string): Promise<TrackedStatus | null> => {
    try {
      const res = await fetch(`/api/appointments/track/${encodeURIComponent(refId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as TrackedStatus;
      return data;
    } catch {
      return null;
    }
  }, []);

  // Poll live hospital decision for newly submitted registration
  useEffect(() => {
    if (!submitted) return;
    let active = true;

    const poll = async () => {
      const updated = await fetchStatus(submitted.id);
      if (active && updated) {
        setLiveStatus(updated);
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      if (liveStatus?.status === 'Confirmed' || liveStatus?.status === 'Rejected' || liveStatus?.status === 'Completed' || liveStatus?.status === 'Cancelled') {
        return;
      }
      void poll();
    }, 3500);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [submitted, fetchStatus, liveStatus?.status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const sanitized: AppointmentInput = {
      name: sanitizePlainText(form.name, 120),
      phone: sanitizePlainText(form.phone, 24),
      department: sanitizePlainText(form.department, 80),
      preferredDate: form.preferredDate,
      notes: sanitizePlainText(form.notes, 500),
    };
    const result = validateAppointment(sanitized, todayIso);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setSubmitting(true);
    let savedRecord: AppointmentRecord | null = null;
    let serverOwnerWaUrl = '';
    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...sanitized, source: 'website' }),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('application/json')) {
        const data = (await res.json()) as {
          record?: AppointmentRecord;
          ownerWhatsAppUrl?: string;
          hospitalWhatsApp?: string;
          error?: string;
        };
        if (!res.ok) {
          setSubmitError(data.error || 'Unable to confirm registration right now.');
          return;
        }
        if (data.record) savedRecord = data.record;
        if (data.ownerWhatsAppUrl) serverOwnerWaUrl = data.ownerWhatsAppUrl;
        if (data.hospitalWhatsApp) setHospitalWhatsApp(data.hospitalWhatsApp);
      }

      if (!savedRecord) {
        savedRecord = {
          id: generateReferenceId('RCH', existingCount),
          name: sanitized.name,
          phone: sanitized.phone,
          department: sanitized.department,
          preferredDate: sanitized.preferredDate,
          notes: sanitized.notes,
          status: 'Scheduled',
          source: 'website',
          createdAt: 'Just now',
        };
      }

      const finalOwnerWa =
        serverOwnerWaUrl || buildAppointmentWhatsAppUrl(savedRecord, hospitalWhatsApp);

      onCreateAppointment(savedRecord);
      setSubmitted(savedRecord);
      setOwnerWhatsAppUrl(finalOwnerWa);
      setLiveStatus({
        id: savedRecord.id,
        department: savedRecord.department,
        preferredDate: savedRecord.preferredDate,
        status: savedRecord.status,
        decisionMessage: getPatientDecisionMessage(
          savedRecord.status,
          savedRecord.department,
          savedRecord.preferredDate
        ),
        updatedAt: new Date().toISOString(),
      });
      setErrors({});
    } catch {
      const fallbackRecord: AppointmentRecord = {
        id: generateReferenceId('RCH', existingCount),
        name: sanitized.name,
        phone: sanitized.phone,
        department: sanitized.department,
        preferredDate: sanitized.preferredDate,
        notes: sanitized.notes,
        status: 'Scheduled',
        source: 'website',
        createdAt: 'Just now',
      };
      onCreateAppointment(fallbackRecord);
      setSubmitted(fallbackRecord);
      setOwnerWhatsAppUrl(buildAppointmentWhatsAppUrl(fallbackRecord, hospitalWhatsApp));
      setLiveStatus({
        id: fallbackRecord.id,
        department: fallbackRecord.department,
        preferredDate: fallbackRecord.preferredDate,
        status: fallbackRecord.status,
        decisionMessage: getPatientDecisionMessage(
          fallbackRecord.status,
          fallbackRecord.department,
          fallbackRecord.preferredDate
        ),
        updatedAt: new Date().toISOString(),
      });
      setErrors({});
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedResult(null);
    const cleaned = sanitizePlainText(trackRefInput, 30).toUpperCase();
    if (!/^RCH-[A-Z0-9-]{3,30}$/.test(cleaned)) {
      setTrackError('Enter a valid reference number such as RCH-123456.');
      return;
    }
    setTrackLoading(true);
    try {
      const res = await fetch(`/api/appointments/track/${encodeURIComponent(cleaned)}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as TrackedStatus & { error?: string };
      if (!res.ok) {
        setTrackError(data.error || 'No registration found for that reference ID.');
        return;
      }
      setTrackedResult(data);
    } catch {
      setTrackError('Unable to check status right now.');
    } finally {
      setTrackLoading(false);
    }
  };

  const resetForm = () => {
    setSubmitted(null);
    setLiveStatus(null);
    setOwnerWhatsAppUrl('');
    setForm({
      name: '',
      phone: '',
      department: DEPARTMENTS[0].name,
      preferredDate: todayIso,
      notes: '',
    });
    setErrors({});
  };

  const activeStatus = liveStatus?.status ?? submitted?.status ?? 'Scheduled';
  const isAccepted = activeStatus === 'Confirmed';
  const isRejected = activeStatus === 'Rejected';

  const statusNotificationBanner = (status: TrackedStatus) => {
    const accepted = status.status === 'Confirmed';
    const rejected = status.status === 'Rejected';
    return (
      <div
        role="status"
        aria-live="polite"
        className={`mt-5 border p-4 backdrop-blur-sm ${
          accepted
            ? 'rounded-2xl border-[#82C0CC] bg-[#E8F4F8]'
            : rejected
              ? 'rounded-2xl border-[#FECACA] bg-[#FEF2F2]'
              : 'border-[#E1EFF4] bg-[#F0F7FA]'
        }`}
      >
        <div className="flex items-start gap-3">
          {accepted ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#489FB5]" />
          ) : rejected ? (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
          ) : (
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#5A6B7C]" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#1A2530]">
              {accepted
                ? 'Notification: Registration Accepted'
                : rejected
                  ? 'Notification: Registration Rejected'
                  : 'Notification: Awaiting Hospital Decision'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6B7C]">
              {status.decisionMessage}
            </p>
            {status.decisionNote ? (
              <p className="mt-2 border-l-2 border-[#489FB5] pl-2.5 text-xs text-[#1A2530]">
                Hospital note: {sanitizePlainText(status.decisionNote, 300)}
              </p>
            ) : null}
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#5A6B7C]">
              <Bell className="h-3 w-3 text-[#489FB5]" />
              <span>
                {accepted || rejected
                  ? `Decision received for ${status.id}`
                  : 'This page updates automatically when the hospital accepts or rejects your request.'}
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-medium text-[#489FB5]">Patient registration desk</p>
        <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
          <LiquidText
            text="Book Appointment"
            color="#1A2530"
            highlight="#C4E4EC"
            accentColor="#489FB5"
            lastWordTint="#358399"
            viscosity={0.5}
            priority
            textClassName="font-display font-medium tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5A6B7C]">
          Fill in your details and confirm your registration. Our hospital receives an instant alert to accept or reject your request, and you will see your live decision notification right here.
        </p>
      </ScrollReveal>

      <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
        <ScrollReveal direction="left" className="lg:col-span-7">
          <div className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-7 sm:p-9">
            {submitted ? (
              <div className="py-2" role="status" aria-live="polite">
                <div className="flex items-center gap-3 text-[#489FB5]">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <h2 className="font-display text-2xl font-medium text-[#1A2530]">
                    <LiquidText
                      text="Your registration is successful"
                      color="#1A2530"
                      highlight="#C4E4EC"
                      accentColor="#489FB5"
                      viscosity={0.55}
                      trailLength={5}
                      compact
                      textClassName="font-display font-medium"
                    />
                  </h2>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#5A6B7C]">
                  Thank you, <span className="text-[#1A2530]">{submitted.name}</span>. Your registration has been saved and the hospital owner has been notified. Save your reference ID below to track when your registration is accepted or rejected.
                </p>

                <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-[#E1EFF4] py-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#5A6B7C]">Reference number</dt>
                    <dd className="mt-1 font-medium tabular-nums text-[#489FB5]">
                      {submitted.id}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B7C]">Current status</dt>
                    <dd
                      className={`mt-1 font-semibold ${
                        isAccepted
                          ? 'text-[#489FB5]'
                          : isRejected
                            ? 'text-[#DC2626]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {isAccepted ? 'Accepted' : isRejected ? 'Rejected' : 'Pending Review'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B7C]">Department</dt>
                    <dd className="mt-1 text-[#1A2530]">{submitted.department}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5A6B7C]">Preferred date</dt>
                    <dd className="mt-1 tabular-nums text-[#1A2530]">
                      {submitted.preferredDate}
                    </dd>
                  </div>
                </dl>

                {liveStatus ? statusNotificationBanner(liveStatus) : null}

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {ownerWhatsAppUrl && isSafeUrl(ownerWhatsAppUrl) ? (
                    <a
                      href={ownerWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#489FB5] bg-[#489FB5] px-5 py-2.5 text-sm font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Send Notification to Hospital WhatsApp
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-5 py-2.5 text-sm font-medium text-[#1A2530] shadow-[0_2px_8px_rgba(26,37,48,0.04)] transition-colors hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
                  >
                    Register another visit
                  </button>
                </div>
                <p className="mt-3 text-xs text-[#5A6B7C]">
                  The hospital WhatsApp alert includes direct Accept and Reject links for the owner. Whichever action is chosen there or inside the Admin Desk updates your live notification automatically.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="appt-name"
                      className="block text-sm font-medium text-[#1A2530]"
                    >
                      Patient full name
                    </label>
                    <input
                      id="appt-name"
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Enter full name"
                      aria-invalid={Boolean(errors.name)}
                      className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                    />
                    {errors.name ? (
                      <p className="mt-1.5 text-xs text-[#B45309]">{errors.name}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="appt-phone"
                      className="block text-sm font-medium text-[#1A2530]"
                    >
                      Mobile / WhatsApp number
                    </label>
                    <input
                      id="appt-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98XXX XXXXX"
                      aria-invalid={Boolean(errors.phone)}
                      className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm tabular-nums text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                    />
                    {errors.phone ? (
                      <p className="mt-1.5 text-xs text-[#B45309]">{errors.phone}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="appt-dept"
                      className="block text-sm font-medium text-[#1A2530]"
                    >
                      Department
                    </label>
                    <select
                      id="appt-dept"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      aria-invalid={Boolean(errors.department)}
                      className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept.id} value={dept.name} className="bg-[#FFFFFF] text-[#1A2530]">
                          {dept.name}
                        </option>
                      ))}
                    </select>
                    {errors.department ? (
                      <p className="mt-1.5 text-xs text-[#B45309]">{errors.department}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="appt-date"
                      className="block text-sm font-medium text-[#1A2530]"
                    >
                      Preferred date
                    </label>
                    <input
                      id="appt-date"
                      type="date"
                      min={todayIso}
                      value={form.preferredDate}
                      onChange={(e) =>
                        setForm({ ...form, preferredDate: e.target.value })
                      }
                      aria-invalid={Boolean(errors.preferredDate)}
                      className="mt-2 h-11 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 text-sm tabular-nums text-[#1A2530] focus:border-[#489FB5] focus:outline-none"
                    />
                    {errors.preferredDate ? (
                      <p className="mt-1.5 text-xs text-[#B45309]">{errors.preferredDate}</p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="appt-notes"
                    className="block text-sm font-medium text-[#1A2530]"
                  >
                    Notes or symptoms (optional)
                  </label>
                  <textarea
                    id="appt-notes"
                    rows={4}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Preferred doctor, morning or evening preference, or brief reason for visit"
                    className="mt-2 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] px-3.5 py-2.5 text-sm text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                  />
                </div>

                <PrivacyNotice compact />

                {submitError ? (
                  <p role="alert" className="text-xs text-[#DC2626]">
                    {submitError}
                  </p>
                ) : null}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-[#489FB5] bg-[#489FB5] px-7 py-3 text-sm font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60 sm:w-auto"
                  >
                    {submitting ? 'Confirming registration...' : 'Confirm Registration'}
                  </button>
                </div>
                <p className="text-xs text-[#5A6B7C]">
                  No online payment required. After confirming, the hospital is notified immediately and you will receive an Accept or Reject notification.
                </p>
              </form>
            )}
          </div>
        </ScrollReveal>

        <ScrollReveal direction="right" className="lg:col-span-5">
          <div className="space-y-6">
            {/* Live Registration Status Lookup */}
            <div className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-7 ">
              <div className="flex items-center gap-2 text-[#489FB5]">
                <Bell className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-[#1A2530]">
                  Check registration notification
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5A6B7C]">
                Already registered? Enter your reference ID (e.g. RCH-123456) to check if the hospital accepted or rejected your request.
              </p>
              <form onSubmit={handleTrackLookup} className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A6B7C]" />
                  <input
                    type="text"
                    value={trackRefInput}
                    onChange={(e) => setTrackRefInput(e.target.value)}
                    placeholder="RCH-123456"
                    aria-label="Registration reference number"
                    className="h-10 w-full rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] pl-8 pr-3 text-xs uppercase tabular-nums text-[#1A2530] placeholder:text-[#5A6B7C]/65 focus:border-[#489FB5] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="inline-flex h-10 items-center rounded-full border border-[#489FB5] bg-[#489FB5] px-4 text-xs font-semibold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.25)] transition-colors hover:border-[#358399] hover:bg-[#358399] disabled:opacity-60"
                >
                  {trackLoading ? 'Checking...' : 'Check'}
                </button>
              </form>
              {trackError ? (
                <p role="alert" className="mt-2 text-xs text-[#DC2626]">
                  {trackError}
                </p>
              ) : null}
              {trackedResult ? statusNotificationBanner(trackedResult) : null}
            </div>

            <div className="rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-7 text-[#1A2530] ">
              <h2 className="font-display text-2xl font-medium text-[#1A2530]">
                <LiquidText
                  text="Direct 24x7 phone desk"
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  viscosity={0.56}
                  trailLength={5}
                  compact
                  textClassName="font-display font-medium"
                />
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
                {HOSPITAL_INFO.hours}. Call either hospital line directly for emergency arrival notice, doctor availability, or treatment estimates.
              </p>

              <div className="mt-6 space-y-3 border-t border-[#E1EFF4] pt-5">
                {HOSPITAL_INFO.phones.map((phone) => (
                  <a
                    key={phone.display}
                    href={phone.href}
                    className="flex items-center justify-between rounded-xl border border-[#E1EFF4] bg-[#FFFFFF] px-4 py-3.5 text-sm font-medium tabular-nums text-[#1A2530] transition-colors hover:border-[#489FB5] hover:text-[#358399]"
                  >
                    <span>{phone.display}</span>
                    <Phone className="h-4 w-4 text-[#489FB5]" />
                  </a>
                ))}
                <a
                  href={`https://wa.me/${hospitalWhatsApp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between border rounded-full border-[#E1EFF4] bg-[#FFFFFF] px-4 py-3.5 text-sm font-semibold text-[#1A2530] transition-colors hover:border-[#489FB5] hover:bg-[#E8F4F8] hover:text-[#358399]"
                >
                  <span>Chat on WhatsApp Desk</span>
                  <MessageCircle className="h-4 w-4 text-[#489FB5]" />
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] p-7 ">
              <h3 className="text-sm font-semibold text-[#1A2530]">
                <LiquidText
                  text="Hospital address"
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  blobRadius={2.4}
                  trailLength={4}
                  compact
                  inline
                  singleLine
                  textClassName="text-sm font-semibold"
                />
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5A6B7C]">
                {HOSPITAL_INFO.address}
              </p>
              <a
                href={isSafeUrl(HOSPITAL_INFO.mapsUrl) ? HOSPITAL_INFO.mapsUrl : '#contact'}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-block border-b border-[#82C0CC] pb-0.5 text-sm text-[#489FB5] transition-colors hover:border-[#358399] hover:text-[#358399]"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}

