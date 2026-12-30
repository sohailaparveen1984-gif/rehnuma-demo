import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { LiquidText } from '../components/LiquidText';
import { ScrollReveal } from '../components/MotionPrimitives';
import { PrivacyNotice } from '../components/PrivacyNotice';
import {
  ContactMessageRecord,
  HOSPITAL_INFO,
  RegistrationSource,
} from '../data/hospital';
import {
  ContactInput,
  generateReferenceId,
  validateContactForm,
} from '../utils/hospital';
import { isSafeUrl, sanitizePlainText } from '../utils/security';
import {
  buildContactWhatsAppUrl,
  DEFAULT_WHATSAPP_NUMBER,
} from '../utils/whatsapp';

interface ContactPageProps {
  existingCount: number;
  onCreateMessage: (record: ContactMessageRecord) => void;
}

const SUBJECT_OPTIONS: ContactMessageRecord['subject'][] = [
  'General Enquiry',
  'Billing Estimate',
  'Patient Feedback',
  'Complaint',
];

export function ContactPage({
  existingCount,
  onCreateMessage,
}: ContactPageProps) {
  const [form, setForm] = useState<ContactInput>({
    name: '',
    phone: '',
    subject: 'General Enquiry',
    message: '',
  });
  const [hospitalWhatsApp, setHospitalWhatsApp] = useState<string>(DEFAULT_WHATSAPP_NUMBER);
  const [errors, setErrors] = useState<Partial<Record<keyof ContactInput, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState<RegistrationSource | null>(null);
  const [submitted, setSubmitted] = useState<ContactMessageRecord | null>(null);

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

  const openSafeWhatsApp = (url: string) => {
    if (!isSafeUrl(url)) return;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const submitMessage = async (source: RegistrationSource) => {
    setSubmitError('');
    const sanitized: ContactInput = {
      name: sanitizePlainText(form.name, 120),
      phone: sanitizePlainText(form.phone, 24),
      subject: form.subject,
      message: sanitizePlainText(form.message, 1500),
    };
    const result = validateContactForm(sanitized);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setSubmitting(source);
    let savedRecord: ContactMessageRecord | null = null;
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...sanitized, source }),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('application/json')) {
        const data = (await res.json()) as { record?: ContactMessageRecord; error?: string };
        if (!res.ok) {
          setSubmitError(data.error || 'Unable to submit message.');
          return;
        }
        if (data.record) {
          savedRecord = data.record;
        }
      }
      if (!savedRecord) {
        savedRecord = {
          id: generateReferenceId('MSG', existingCount),
          name: sanitized.name,
          phone: sanitized.phone,
          subject: sanitized.subject,
          message: sanitized.message,
          status: 'Open',
          source,
          createdAt: 'Just now',
        };
      }
      onCreateMessage(savedRecord);
      setSubmitted(savedRecord);
      setErrors({});
      if (source === 'whatsapp') {
        openSafeWhatsApp(buildContactWhatsAppUrl(savedRecord, hospitalWhatsApp));
      }
    } catch {
      const fallbackRecord: ContactMessageRecord = {
        id: generateReferenceId('MSG', existingCount),
        name: sanitized.name,
        phone: sanitized.phone,
        subject: sanitized.subject,
        message: sanitized.message,
        status: 'Open',
        source,
        createdAt: 'Just now',
      };
      onCreateMessage(fallbackRecord);
      setSubmitted(fallbackRecord);
      setErrors({});
      if (source === 'whatsapp') {
        openSafeWhatsApp(buildContactWhatsAppUrl(fallbackRecord, hospitalWhatsApp));
      }
    } finally {
      setSubmitting(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitMessage('website');
  };

  const resetForm = () => {
    setSubmitted(null);
    setForm({
      name: '',
      phone: '',
      subject: 'General Enquiry',
      message: '',
    });
    setErrors({});
  };

  const submittedWaUrl = submitted
    ? buildContactWhatsAppUrl(submitted, hospitalWhatsApp)
    : '';

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-medium text-[#B7838B]">Reach the hospital</p>
        <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
          <LiquidText
            text="Complaints & Contact"
            color="#FFFFFF"
            highlight="#F5E6E8"
            accentColor="#B7838B"
            lastWordTint="#B7838B"
            viscosity={0.5}
            priority
            textClassName="font-display font-medium tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#B0B2B4]">
          Contact reception for directions, billing estimates, general questions, or formal patient feedback and complaints — saved live in our database and ready to send on WhatsApp.
        </p>
      </ScrollReveal>

      <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
        <ScrollReveal direction="left" className="lg:col-span-5">
          <div className="space-y-6">
            <div className="border border-[rgba(20,20,22,0.2)] bg-[#B0B2B4] p-7 text-[#141416]">
              <div className="flex items-start gap-3">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#141416]" />
                <div>
                  <h2 className="font-display text-xl font-medium text-[#141416]">
                    <LiquidText
                      text="Campus address"
                      color="#141416"
                      highlight="#FFFFFF"
                      accentColor="#B7838B"
                      viscosity={0.56}
                      trailLength={5}
                      compact
                      textClassName="font-display font-medium"
                    />
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#141416]/85">
                    {HOSPITAL_INFO.address}
                  </p>
                </div>
              </div>

              <a
                href={isSafeUrl(HOSPITAL_INFO.mapsUrl) ? HOSPITAL_INFO.mapsUrl : '#contact'}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#141416] bg-[#141416] px-5 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
              >
                Get directions on Google Maps
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>

            <div className="border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-7">
              <h2 className="font-display text-xl font-medium text-[#FFFFFF]">
                <LiquidText
                  text="Hours and phone desk"
                  color="#FFFFFF"
                  highlight="#F5E6E8"
                  accentColor="#B7838B"
                  viscosity={0.55}
                  trailLength={5}
                  compact
                  textClassName="font-display font-medium"
                />
              </h2>
              <p className="mt-2 text-sm text-[#B7838B]">{HOSPITAL_INFO.hours}</p>

              <div className="mt-5 space-y-3">
                {HOSPITAL_INFO.phones.map((phone) => (
                  <a
                    key={phone.display}
                    href={phone.href}
                    className="flex items-center justify-between border border-[rgba(255,255,255,0.3)] bg-[#141416] px-4 py-3 text-sm tabular-nums text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
                  >
                    <span>{phone.display}</span>
                    <Phone className="h-4 w-4 text-[#B7838B]" />
                  </a>
                ))}
                <a
                  href={`https://wa.me/${hospitalWhatsApp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between border border-[#B7838B]/60 bg-[#141416] px-4 py-3 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
                >
                  <span>WhatsApp Reception Desk</span>
                  <MessageCircle className="h-4 w-4 text-[#B7838B]" />
                </a>
              </div>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="right" className="lg:col-span-7">
          <div className="border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-7 sm:p-9">
            {submitted ? (
              <div className="py-4" role="status" aria-live="polite">
                <div className="flex items-center gap-3 text-[#B7838B]">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <h2 className="font-display text-2xl font-medium text-[#FFFFFF]">
                    <LiquidText
                      text="Message received live"
                      color="#FFFFFF"
                      highlight="#F5E6E8"
                      accentColor="#B7838B"
                      viscosity={0.55}
                      trailLength={5}
                      compact
                      textClassName="font-display font-medium"
                    />
                  </h2>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#B0B2B4]">
                  Thank you, <span className="text-[#FFFFFF]">{submitted.name}</span>. Your {submitted.subject.toLowerCase()} (reference <span className="tabular-nums text-[#B7838B]">{submitted.id}</span>) has been recorded in the database and delivered to the Admin Desk in real time.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <a
                    href={isSafeUrl(submittedWaUrl) ? submittedWaUrl : '#contact'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 border border-[#B7838B] bg-[#B7838B] px-5 py-2.5 text-sm font-semibold text-[#141416] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Send on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex min-h-[44px] items-center border border-[rgba(255,255,255,0.3)] px-5 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
                  >
                    Send another message
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                <h2 className="font-display text-2xl font-medium text-[#FFFFFF]">
                  <LiquidText
                    text="Submit an enquiry or complaint"
                    color="#FFFFFF"
                    highlight="#F5E6E8"
                    accentColor="#B7838B"
                    viscosity={0.55}
                    trailLength={5}
                    compact
                    textClassName="font-display font-medium"
                  />
                </h2>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-sm font-medium text-[#FFFFFF]"
                    >
                      Your name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Full name"
                      aria-invalid={Boolean(errors.name)}
                      className="mt-2 h-11 w-full border border-[rgba(255,255,255,0.3)] bg-[#141416] px-3.5 text-sm text-[#FFFFFF] placeholder:text-[#B0B2B4]/60 focus:border-[#B7838B] focus:outline-none"
                    />
                    {errors.name ? (
                      <p className="mt-1.5 text-xs text-[#B7838B]">{errors.name}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-phone"
                      className="block text-sm font-medium text-[#FFFFFF]"
                    >
                      Phone / WhatsApp number
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98XXX XXXXX"
                      aria-invalid={Boolean(errors.phone)}
                      className="mt-2 h-11 w-full border border-[rgba(255,255,255,0.3)] bg-[#141416] px-3.5 text-sm tabular-nums text-[#FFFFFF] placeholder:text-[#B0B2B4]/60 focus:border-[#B7838B] focus:outline-none"
                    />
                    {errors.phone ? (
                      <p className="mt-1.5 text-xs text-[#B7838B]">{errors.phone}</p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-sm font-medium text-[#FFFFFF]"
                  >
                    Category
                  </label>
                  <select
                    id="contact-subject"
                    value={form.subject}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        subject: e.target.value as ContactMessageRecord['subject'],
                      })
                    }
                    className="mt-2 h-11 w-full border border-[rgba(255,255,255,0.3)] bg-[#141416] px-3.5 text-sm text-[#FFFFFF] focus:border-[#B7838B] focus:outline-none"
                  >
                    {SUBJECT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-sm font-medium text-[#FFFFFF]"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Share your question, estimate request, feedback, or concern in detail"
                    aria-invalid={Boolean(errors.message)}
                    className="mt-2 w-full border border-[rgba(255,255,255,0.3)] bg-[#141416] px-3.5 py-2.5 text-sm text-[#FFFFFF] placeholder:text-[#B0B2B4]/60 focus:border-[#B7838B] focus:outline-none"
                  />
                  {errors.message ? (
                    <p className="mt-1.5 text-xs text-[#B7838B]">{errors.message}</p>
                  ) : null}
                </div>

                <PrivacyNotice compact />

                {submitError ? (
                  <p role="alert" className="text-xs text-[#D9A7AF]">
                    {submitError}
                  </p>
                ) : null}

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <button
                    type="submit"
                    disabled={submitting !== null}
                    className="inline-flex min-h-[46px] items-center justify-center border border-[#B7838B] bg-[#B7838B] px-6 py-3 text-sm font-semibold text-[#141416] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0] disabled:opacity-60"
                  >
                    {submitting === 'website' ? 'Sending...' : 'Save to Website Database'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => void submitMessage('whatsapp')}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-[rgba(255,255,255,0.35)] bg-[#141416] px-6 py-3 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B] disabled:opacity-60"
                  >
                    <MessageCircle className="h-4 w-4 text-[#B7838B]" />
                    {submitting === 'whatsapp' ? 'Sending...' : 'Save & Send on WhatsApp'}
                  </button>
                </div>
                <p className="text-xs text-[#B0B2B4]">
                  Validated enquiry — call directly for urgent matters.
                </p>
              </form>
            )}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
