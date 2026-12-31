import { useState } from 'react';
import { Calendar, ChevronDown, MapPin, Phone, Stethoscope } from 'lucide-react';
import { HeartbeatShader } from '../components/HeartbeatShader';
import { LiquidText } from '../components/LiquidText';
import { DepartmentIcon } from '../components/MedicalIcons';
import {
  CountUp,
  SafeImage,
  ScrollReveal,
  TiltCard,
} from '../components/MotionPrimitives';
import {
  DEPARTMENTS,
  DOCTORS,
  HOSPITAL_INFO,
  IMAGES,
  RouteId,
} from '../data/hospital';

interface HomePageProps {
  onNavigate: (route: RouteId, department?: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const featuredDepts = DEPARTMENTS.slice(0, 4);
  const [selectedDept, setSelectedDept] = useState<string>(DEPARTMENTS[0].name);
  const [selectedDoctor, setSelectedDoctor] = useState<string>(DOCTORS[0].name);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  const handleQuickBook = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate('appointment', selectedDept);
  };

  return (
    <div>
      {/* Soft Light-Blue / Aqua Gradient Hero with Floating Glassmorphic Booking Bar */}
      <section className="hero-aqua-gradient relative overflow-hidden border-b border-[#E1EFF4]">
        <HeartbeatShader />

        <div className="relative z-10 mx-auto max-w-7xl px-5 pb-14 pt-12 sm:px-8 sm:pb-16 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column — Hero Typography & Actions */}
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-[rgba(255,255,255,0.9)] bg-[rgba(255,255,255,0.75)] px-4 py-1.5 text-xs font-semibold text-[#358399] shadow-[0_4px_14px_rgba(26,37,48,0.04)] backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#489FB5]" aria-hidden="true" />
                Budaun, Uttar Pradesh — {HOSPITAL_INFO.tagline}
              </p>

              <h1 className="mt-5 font-display text-[clamp(2.5rem,5vw,4.35rem)] font-semibold leading-[1.08] tracking-tight text-[#1A2530]">
                <LiquidText
                  text="Rehnuma Cosmos Hospital"
                  color="#1A2530"
                  highlight="#FFFFFF"
                  accentColor="#489FB5"
                  lastWordTint="#358399"
                  viscosity={0.48}
                  trailLength={8}
                  priority
                  alwaysActive
                  textClassName="font-display font-semibold tracking-tight"
                />
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5A6B7C] sm:text-lg">
                A 24x7 multi-specialty hospital on Nahar Khan Sarai Road delivering emergency stabilization, maternity care, general medicine, surgery, in-house pathology, and pharmacy under one disciplined roof.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#appointment"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('appointment');
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#489FB5] px-7 py-3 text-sm font-semibold text-[#FFFFFF] shadow-[0_8px_20px_rgba(72,159,181,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#358399]"
                >
                  Book Appointment
                </a>
                <a
                  href="#departments"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('departments');
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[rgba(255,255,255,0.9)] bg-[rgba(255,255,255,0.78)] px-7 py-3 text-sm font-semibold text-[#1A2530] shadow-[0_4px_14px_rgba(26,37,48,0.05)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFFFFF] hover:text-[#358399]"
                >
                  Explore Departments
                </a>
              </div>

              <div className="mt-8 flex flex-col gap-2 border-t border-[#489FB5]/20 pt-4 text-sm text-[#5A6B7C]">
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-7">
                  <span className="font-semibold text-[#1A2530]">{HOSPITAL_INFO.hours}</span>
                  <a
                    href={HOSPITAL_INFO.phones[0].href}
                    className="inline-flex items-center gap-1.5 font-medium tabular-nums text-[#358399] transition-colors hover:text-[#1A2530]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {HOSPITAL_INFO.phones[0].display}
                  </a>
                  <a
                    href={HOSPITAL_INFO.phones[1].href}
                    className="inline-flex items-center gap-1.5 font-medium tabular-nums text-[#358399] transition-colors hover:text-[#1A2530]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {HOSPITAL_INFO.phones[1].display}
                  </a>
                </div>
                <p className="flex items-start gap-1.5 text-xs leading-relaxed text-[#5A6B7C]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#489FB5]" />
                  <span>
                    Samrat Ashok Nagar, opposite Galla Godam, Sheikhupur Road, Budaun, Uttar Pradesh 243601
                  </span>
                </p>
              </div>
            </div>

            {/* Right Column — Customized Hospital Campus Photo Card */}
            <div className="lg:col-span-5">
              <ScrollReveal direction="right" delayMs={80}>
                <figure className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] p-2.5 shadow-[0_14px_34px_rgba(26,37,48,0.08)] lg:ml-auto lg:mr-0">
                  <div className="relative overflow-hidden rounded-xl bg-[#E8F4F8]">
                    <SafeImage
                      src={IMAGES.campus}
                      alt="Rehnuma Cosmos Hospital exterior building on Nahar Khan Sarai Road, Budaun"
                      label="Rehnuma Cosmos Hospital"
                      className="aspect-[3/4] max-h-[410px] w-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                    />
                  </div>
                  <figcaption className="flex items-center justify-between gap-4 px-2.5 pb-1 pt-3.5">
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold leading-tight tracking-tight text-[#1A2530]">
                        Nahar Khan Sarai Road
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#489FB5]">
                        Budaun · Open 24×7 Multi-Specialty Campus
                      </p>
                    </div>
                    <img
                      src={IMAGES.logo}
                      alt="Rehnuma Cosmos Hospital logo"
                      className="h-10 w-10 shrink-0 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] object-contain p-0.5"
                    />
                  </figcaption>
                </figure>
              </ScrollReveal>
            </div>
          </div>

          {/* Floating Glassmorphic Appointment Booking Bar */}
          <ScrollReveal direction="up" delayMs={120}>
            <form
              onSubmit={handleQuickBook}
              aria-label="Quick appointment booking"
              className="medical-glass mt-12 rounded-2xl p-4 sm:rounded-full sm:p-2.5 sm:pl-5"
            >
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 lg:grid-cols-12">
                <div className="relative lg:col-span-4">
                  <label htmlFor="hero-dept" className="sr-only">
                    Select department
                  </label>
                  <Stethoscope className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#489FB5]" />
                  <select
                    id="hero-dept"
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                    className="h-12 w-full appearance-none rounded-full border border-[#E1EFF4] bg-[#FFFFFF] pl-10 pr-9 text-sm font-medium text-[#1A2530] shadow-[0_2px_8px_rgba(26,37,48,0.03)] focus:border-[#489FB5] focus:outline-none"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6B7C]" />
                </div>

                <div className="relative lg:col-span-3">
                  <label htmlFor="hero-doctor" className="sr-only">
                    Preferred doctor
                  </label>
                  <select
                    id="hero-doctor"
                    value={selectedDoctor}
                    onChange={(e) => setSelectedDoctor(e.target.value)}
                    className="h-12 w-full appearance-none rounded-full border border-[#E1EFF4] bg-[#FFFFFF] pl-4 pr-9 text-sm font-medium text-[#1A2530] shadow-[0_2px_8px_rgba(26,37,48,0.03)] focus:border-[#489FB5] focus:outline-none"
                  >
                    {DOCTORS.filter((d) => !d.confirmationPending).map((doc) => (
                      <option key={doc.id} value={doc.name}>
                        {doc.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6B7C]" />
                </div>

                <div className="relative lg:col-span-3">
                  <label htmlFor="hero-date" className="sr-only">
                    Preferred date
                  </label>
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#489FB5]" />
                  <input
                    id="hero-date"
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="h-12 w-full rounded-full border border-[#E1EFF4] bg-[#FFFFFF] pl-10 pr-4 text-sm font-medium tabular-nums text-[#1A2530] shadow-[0_2px_8px_rgba(26,37,48,0.03)] focus:border-[#489FB5] focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#489FB5] px-5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.28)] transition-all duration-200 hover:bg-[#358399]"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </form>
          </ScrollReveal>

          <div
            className="relative mt-10 h-px w-full overflow-hidden bg-[#489FB5]/20"
            aria-hidden="true"
          >
            <div className="ecg-sweep absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#489FB5] to-transparent" />
          </div>

          {/* Key Stats as Clean Charcoal Numerals */}
          <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-7 md:grid-cols-4">
            <ScrollReveal direction="up" delayMs={0}>
              <div className="border-t border-[#489FB5]/20 pt-5 md:border-t-0 md:pt-0">
                <p className="font-display text-4xl font-semibold text-[#1A2530] sm:text-5xl">
                  <CountUp value={24} suffix="x7" />
                </p>
                <p className="mt-2 text-sm text-[#5A6B7C]">Open hours every day</p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delayMs={80}>
              <div className="border-t border-[#489FB5]/20 pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                <p className="font-display text-4xl font-semibold text-[#1A2530] sm:text-5xl">
                  <CountUp value={HOSPITAL_INFO.ratings.googleScore} decimals={1} />
                  <span className="text-2xl text-[#489FB5]">/5</span>
                </p>
                <p className="mt-2 text-sm text-[#5A6B7C]">
                  Google rating ({HOSPITAL_INFO.ratings.googleReviews} reviews)
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delayMs={160}>
              <div className="border-t border-[#489FB5]/20 pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                <p className="font-display text-4xl font-semibold text-[#1A2530] sm:text-5xl">
                  <CountUp value={HOSPITAL_INFO.ratings.justdialScore} decimals={1} />
                  <span className="text-2xl text-[#489FB5]">/5</span>
                </p>
                <p className="mt-2 text-sm text-[#5A6B7C]">Justdial rating</p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delayMs={240}>
              <div className="border-t border-[#489FB5]/20 pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                <p className="font-display text-4xl font-semibold text-[#1A2530] sm:text-5xl">
                  <CountUp value={DOCTORS.length} />
                </p>
                <p className="mt-2 text-sm text-[#5A6B7C]">Medical team members listed</p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Core Clinical Specialties — White Rounded Cards with Duotone Teal Icons */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <ScrollReveal direction="left">
          <div className="flex flex-col justify-between gap-6 border-b border-[#E1EFF4] pb-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#489FB5]">Clinical specialties</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#1A2530] sm:text-4xl">
                <LiquidText
                  text="Coordinated multi-specialty care built around timely decisions"
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  lastWordTint="#358399"
                  viscosity={0.54}
                  trailLength={6}
                  compact
                  textClassName="font-display font-semibold tracking-tight"
                />
              </h2>
            </div>
            <a
              href="#departments"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('departments');
              }}
              className="whitespace-nowrap border-b-2 border-[#C4E4EC] pb-1 text-sm font-semibold text-[#489FB5] transition-colors hover:border-[#358399] hover:text-[#358399]"
            >
              View all {DEPARTMENTS.length} departments
            </a>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {featuredDepts.map((dept, index) => (
            <ScrollReveal
              key={dept.id}
              direction="up"
              delayMs={index * 70}
            >
              <TiltCard
                maxTilt={4}
                className="h-full rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] p-7 text-center shadow-[0_8px_24px_rgba(26,37,48,0.06)] hover:border-[#82C0CC] hover:shadow-[0_14px_34px_rgba(26,37,48,0.10)]"
              >
                <div className="flex h-full flex-col items-center justify-between">
                  <div className="flex flex-col items-center">
                    <DepartmentIcon id={dept.id} />
                    <p className="mt-4 text-xs font-semibold tabular-nums text-[#82C0CC]">
                      Department {dept.number}
                    </p>
                    <h3 className="mt-2 font-display text-xl font-semibold text-[#1A2530]">
                      <LiquidText
                        text={dept.name}
                        color="#1A2530"
                        highlight="#C4E4EC"
                        accentColor="#489FB5"
                        align="center"
                        viscosity={0.54}
                        trailLength={5}
                        compact
                        textClassName="font-display font-semibold"
                      />
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
                      {dept.summary}
                    </p>
                  </div>

                  <div className="mt-6 w-full border-t border-[#E1EFF4] pt-4">
                    <a
                      href="#appointment"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('appointment', dept.name);
                      }}
                      className="text-xs font-semibold text-[#489FB5] transition-colors hover:text-[#358399]"
                    >
                      Book consultation →
                    </a>
                  </div>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Leadership & Standing — Soft Aqua Tint Band */}
      <section className="border-y border-[#E1EFF4] bg-[#E8F4F8]/75 text-[#1A2530]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
            <ScrollReveal direction="scale" className="lg:col-span-6">
              <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)]">
                <div className="relative flex min-h-[320px] flex-1 items-end justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#E8F4F8_60%,#C4E4EC_100%)] px-4 pt-6 sm:min-h-[400px] lg:min-h-[430px]">
                  <SafeImage
                    src={IMAGES.owner}
                    alt="Dr. Zubair Khan, Managing Director and Owner of Rehnuma Cosmos Hospital"
                    label="Dr. Zubair Khan — Managing Director & Owner"
                    className="h-[320px] w-auto max-w-full object-contain object-bottom [mask-image:linear-gradient(to_right,transparent_0%,black_6%,black_94%,transparent_100%)] sm:h-[405px] lg:h-[445px]"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-[#E1EFF4] bg-[#FFFFFF] px-6 py-4">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-semibold leading-tight tracking-tight text-[#1A2530]">
                      Dr. Zubair Khan
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#489FB5]">
                      Managing Director &amp; Owner · B.U.M.S., M.D.
                    </p>
                  </div>
                  <img
                    src={IMAGES.logo}
                    alt="Rehnuma Cosmos Hospital logo"
                    className="h-11 w-11 shrink-0 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] object-contain p-0.5"
                  />
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-semibold text-[#489FB5]">
                Hospital leadership &amp; community standing
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#1A2530] sm:text-4xl">
                <LiquidText
                  text="Better Care, Better Living"
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  lastWordTint="#358399"
                  viscosity={0.56}
                  compact
                  trailLength={7}
                  textClassName="font-display font-semibold tracking-tight"
                />
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#5A6B7C]">
                Under the direction of Managing Director and Owner Dr. Zubair Khan (B.U.M.S., M.D.), Rehnuma Cosmos Hospital holds a 4.4 out of 5 rating on Google across 26 patient reviews and a 5.0 out of 5 listing on Justdial (under the spelling “{HOSPITAL_INFO.alternateListing}”).
              </p>

              <ul className="mt-8 space-y-4 border-t border-[#C4E4EC] pt-6">
                {HOSPITAL_INFO.ratings.highlights.map((note, idx) => (
                  <li key={note} className="flex items-center gap-4">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#C4E4EC] text-xs font-bold tabular-nums text-[#358399]">
                      0{idx + 1}
                    </span>
                    <span className="text-sm font-medium leading-relaxed text-[#1A2530]">
                      {note}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-wrap gap-3.5">
                <a
                  href="#doctors"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('doctors');
                  }}
                  className="inline-flex min-h-[46px] items-center rounded-full bg-[#489FB5] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#358399]"
                >
                  Meet the doctors
                </a>
                <a
                  href="#facilities"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('facilities');
                  }}
                  className="inline-flex min-h-[46px] items-center rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-6 py-2.5 text-sm font-semibold text-[#1A2530] shadow-[0_4px_12px_rgba(26,37,48,0.04)] transition-colors hover:border-[#82C0CC] hover:text-[#358399]"
                >
                  Facilities and charge guidance
                </a>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Bottom Direct Action Strip */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <ScrollReveal direction="up">
          <div className="medical-card flex flex-col justify-between gap-8 p-8 sm:p-12 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-[#1A2530]">
                <LiquidText
                  text="Speak with reception or schedule a visit"
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  lastWordTint="#358399"
                  viscosity={0.54}
                  trailLength={6}
                  compact
                  textClassName="font-display font-semibold tracking-tight"
                />
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
                Our emergency desk and reception remain open 24 hours a day. Call directly for immediate guidance or treatment estimates before arriving.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3.5">
              <a
                href="#appointment"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('appointment');
                }}
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#489FB5] px-7 py-3 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.25)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#358399]"
              >
                Book Appointment
              </a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('contact');
                }}
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#E1EFF4] bg-[#F0F7FA] px-7 py-3 text-sm font-semibold text-[#1A2530] transition-colors hover:border-[#82C0CC] hover:bg-[#E8F4F8] hover:text-[#358399]"
              >
                Directions & Contact
              </a>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
