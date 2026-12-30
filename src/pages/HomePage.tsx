import { HeartbeatShader } from '../components/HeartbeatShader';
import { LiquidText } from '../components/LiquidText';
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
  onNavigate: (route: RouteId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const featuredDepts = DEPARTMENTS.slice(0, 4);

  return (
    <div>
      {/* Clean Obsidian Hero with Right-Side Framed Hospital Campus Card + WebGL Heartbeat Shader */}
      <section className="relative overflow-hidden border-b border-[rgba(255,255,255,0.3)] bg-[#141416]">
        <HeartbeatShader />

        <div className="relative z-10 mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pb-24 lg:pb-24 lg:pt-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column — Hero Typography & Actions */}
            <div className="lg:col-span-7">
              <p className="text-sm font-semibold text-[#D9A7AF]">
                Budaun, Uttar Pradesh — {HOSPITAL_INFO.tagline}
              </p>

              <h1 className="mt-4 font-display text-[clamp(2.5rem,5vw,4.35rem)] font-medium leading-[1.08] tracking-tight text-[#FFFFFF]">
                <LiquidText
                  text="Rehnuma Cosmos Hospital"
                  color="#FFFFFF"
                  highlight="#F5E6E8"
                  accentColor="#B7838B"
                  lastWordTint="#B7838B"
                  viscosity={0.48}
                  trailLength={9}
                  priority
                  alwaysActive
                  dropShadow
                  textClassName="font-display font-medium tracking-tight"
                />
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E4E5E8] sm:text-lg">
                A 24x7 multi-specialty hospital on Nahar Khan Sarai Road delivering emergency stabilization, maternity care, general medicine, surgery, in-house pathology, and pharmacy under one disciplined roof.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#appointment"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('appointment');
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center border border-[#B7838B] bg-[#B7838B] px-6 py-3 text-sm font-semibold text-[#141416] shadow-none transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0]"
                >
                  Book Appointment
                </a>
                <a
                  href="#departments"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('departments');
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center border border-[rgba(255,255,255,0.42)] bg-[#1b1b1e] px-6 py-3 text-sm font-medium text-[#FFFFFF] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B7838B] hover:text-[#D9A7AF]"
                >
                  Explore Departments
                </a>
              </div>

              <div className="mt-8 flex flex-col gap-2 border-t border-[rgba(255,255,255,0.28)] pt-4 text-sm text-[#ECECEF]">
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-8">
                  <span className="font-semibold text-[#FFFFFF]">{HOSPITAL_INFO.hours}</span>
                  <a
                    href={HOSPITAL_INFO.phones[0].href}
                    className="tabular-nums transition-colors hover:text-[#D9A7AF]"
                  >
                    {HOSPITAL_INFO.phones[0].display}
                  </a>
                  <a
                    href={HOSPITAL_INFO.phones[1].href}
                    className="tabular-nums transition-colors hover:text-[#D9A7AF]"
                  >
                    {HOSPITAL_INFO.phones[1].display}
                  </a>
                </div>
                <p className="text-xs leading-relaxed text-[#C8CACD]">
                  Samrat Ashok Nagar, opposite Galla Godam, Sheikhupur Road, Budaun, Uttar Pradesh 243601
                </p>
              </div>
            </div>

            {/* Right Column — Customized Hospital Campus Photo Card */}
            <div className="lg:col-span-5">
              <ScrollReveal direction="right" delayMs={80}>
                <figure className="mx-auto max-w-md overflow-hidden border border-[rgba(255,255,255,0.28)] border-t-2 border-t-[#B7838B] bg-[#1b1b1e] lg:ml-auto lg:mr-0">
                  <div className="relative overflow-hidden bg-[#141416]">
                    <SafeImage
                      src={IMAGES.campus}
                      alt="Rehnuma Cosmos Hospital exterior building on Nahar Khan Sarai Road, Budaun"
                      label="Rehnuma Cosmos Hospital"
                      className="aspect-[3/4] max-h-[430px] w-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                    />
                  </div>
                  <figcaption className="flex items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.18)] bg-[#141416] px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="font-display text-base font-medium leading-tight tracking-tight text-[#FFFFFF]">
                        Nahar Khan Sarai Road
                      </p>
                      <p className="mt-0.5 text-xs text-[#B7838B]">
                        Budaun · Open 24×7 Multi-Specialty Campus
                      </p>
                    </div>
                    <img
                      src={IMAGES.logo}
                      alt="Rehnuma Cosmos Hospital logo"
                      className="h-10 w-10 shrink-0 border border-[rgba(255,255,255,0.2)] bg-[#FFFFFF] object-contain p-0.5"
                    />
                  </figcaption>
                </figure>
              </ScrollReveal>
            </div>
          </div>

          <div
            className="relative mt-11 h-px w-full overflow-hidden bg-[rgba(255,255,255,0.24)]"
            aria-hidden="true"
          >
            <div className="ecg-sweep absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#B7838B]/90 to-transparent" />
          </div>

          {/* Key Stats as Large Serif Numerals in a Row */}
          <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-7 md:grid-cols-4">
            <ScrollReveal direction="up" delayMs={0}>
              <div className="border-t border-[rgba(255,255,255,0.2)] pt-5 md:border-t-0 md:pt-0">
                <p className="font-display text-4xl font-medium text-[#FFFFFF] sm:text-5xl">
                  <CountUp value={24} suffix="x7" />
                </p>
                <p className="mt-2 text-sm text-[#D0D2D5]">Open hours every day</p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delayMs={80}>
              <div className="border-t border-[rgba(255,255,255,0.2)] pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                <p className="font-display text-4xl font-medium text-[#D9A7AF] sm:text-5xl">
                  <CountUp value={HOSPITAL_INFO.ratings.googleScore} decimals={1} />
                  <span className="text-2xl text-[#C8CACD]">/5</span>
                </p>
                <p className="mt-2 text-sm text-[#D0D2D5]">
                  Google rating ({HOSPITAL_INFO.ratings.googleReviews} reviews)
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delayMs={160}>
              <div className="border-t border-[rgba(255,255,255,0.2)] pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                <p className="font-display text-4xl font-medium text-[#D9A7AF] sm:text-5xl">
                  <CountUp value={HOSPITAL_INFO.ratings.justdialScore} decimals={1} />
                  <span className="text-2xl text-[#C8CACD]">/5</span>
                </p>
                <p className="mt-2 text-sm text-[#D0D2D5]">Justdial rating</p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="up" delayMs={240}>
              <div className="border-t border-[rgba(255,255,255,0.2)] pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                <p className="font-display text-4xl font-medium text-[#FFFFFF] sm:text-5xl">
                  <CountUp value={DOCTORS.length} />
                </p>
                <p className="mt-2 text-sm text-[#D0D2D5]">Medical team members listed</p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Core Clinical Specialties Preview on Obsidian */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <ScrollReveal direction="left">
          <div className="flex flex-col justify-between gap-6 border-b border-[rgba(255,255,255,0.3)] pb-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#B7838B]">Clinical specialties</p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#FFFFFF] sm:text-4xl">
                <LiquidText
                  text="Coordinated multi-specialty care built around timely decisions"
                  color="#FFFFFF"
                  highlight="#F5E6E8"
                  accentColor="#B7838B"
                  lastWordTint="#B7838B"
                  viscosity={0.54}
                  trailLength={6}
                  compact
                  textClassName="font-display font-medium tracking-tight"
                />
              </h2>
            </div>
            <a
              href="#departments"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('departments');
              }}
              className="whitespace-nowrap border-b border-[rgba(255,255,255,0.3)] pb-1 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
            >
              View all {DEPARTMENTS.length} departments
            </a>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {featuredDepts.map((dept, index) => (
            <ScrollReveal
              key={dept.id}
              direction={index % 2 === 0 ? 'left' : 'right'}
              delayMs={index * 70}
            >
              <TiltCard className="h-full border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-7 hover:border-[#B7838B] hover:bg-[#222226]">
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <p
                      className={`text-xs font-medium tabular-nums ${
                        index % 2 === 0 ? 'text-[#B7838B]' : 'text-[#B7838B]'
                      }`}
                    >
                      Department {dept.number}
                    </p>
                    <h3 className="mt-3 font-display text-2xl font-medium text-[#FFFFFF]">
                      <LiquidText
                        text={dept.name}
                        color="#FFFFFF"
                        highlight="#F5E6E8"
                        accentColor="#B7838B"
                        viscosity={0.54}
                        trailLength={5}
                        compact
                        textClassName="font-display font-medium"
                      />
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
                      {dept.summary}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[rgba(255,255,255,0.2)] pt-4 text-xs text-[#FFFFFF]/85">
                    {dept.scope.slice(0, 3).map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Cool Silver Grey (#B0B2B4) Architectural Contrast Band with Dark-Ink LiquidText */}
      <section className="border-y border-[rgba(20,20,22,0.2)] bg-[#B0B2B4] text-[#141416]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
            <ScrollReveal direction="scale" className="lg:col-span-6">
              <div className="flex h-full flex-col overflow-hidden border border-[rgba(20,20,22,0.24)] border-t-2 border-t-[#B7838B] bg-[#FFFFFF]">
                <div className="relative flex min-h-[320px] flex-1 items-end justify-center overflow-hidden bg-[#FFFFFF] px-4 pt-6 sm:min-h-[400px] lg:min-h-[430px]">
                  <SafeImage
                    src={IMAGES.owner}
                    alt="Dr. Zubair Khan, Managing Director and Owner of Rehnuma Cosmos Hospital"
                    label="Dr. Zubair Khan — Managing Director & Owner"
                    className="h-[320px] w-auto max-w-full object-contain object-bottom [mask-image:linear-gradient(to_right,transparent_0%,black_6%,black_94%,transparent_100%)] sm:h-[405px] lg:h-[445px]"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-[rgba(20,20,22,0.2)] bg-[#141416] px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-medium leading-tight tracking-tight text-[#FFFFFF]">
                      Dr. Zubair Khan
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#B7838B]">
                      Managing Director &amp; Owner · B.U.M.S., M.D.
                    </p>
                  </div>
                  <img
                    src={IMAGES.logo}
                    alt="Rehnuma Cosmos Hospital logo"
                    className="h-11 w-11 shrink-0 border border-[rgba(255,255,255,0.22)] bg-[#FFFFFF] object-contain p-0.5"
                  />
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-semibold text-[#141416]/75">
                Hospital leadership &amp; community standing
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#141416] sm:text-4xl">
                <LiquidText
                  text="Better Care, Better Living"
                  color="#141416"
                  highlight="#FFFFFF"
                  accentColor="#B7838B"
                  viscosity={0.56}
                  compact
                  trailLength={7}
                  textClassName="font-display font-medium tracking-tight"
                />
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#141416]/85">
                Under the direction of Managing Director and Owner Dr. Zubair Khan (B.U.M.S., M.D.), Rehnuma Cosmos Hospital holds a 4.4 out of 5 rating on Google across 26 patient reviews and a 5.0 out of 5 listing on Justdial (under the spelling “{HOSPITAL_INFO.alternateListing}”).
              </p>

              <ul className="mt-8 space-y-4 border-t border-[rgba(20,20,22,0.2)] pt-6">
                {HOSPITAL_INFO.ratings.highlights.map((note, idx) => (
                  <li key={note} className="flex items-baseline gap-4">
                    <span className="text-xs font-semibold tabular-nums text-[#141416]">
                      0{idx + 1}
                    </span>
                    <span className="text-sm font-medium leading-relaxed text-[#141416]">
                      {note}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-wrap gap-4">
                <a
                  href="#doctors"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('doctors');
                  }}
                  className="inline-flex min-h-[44px] items-center border border-[#141416] bg-[#141416] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#222226]"
                >
                  Meet the doctors
                </a>
                <a
                  href="#facilities"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('facilities');
                  }}
                  className="inline-flex min-h-[44px] items-center border-b border-[rgba(20,20,22,0.4)] px-2 py-2.5 text-sm font-semibold text-[#141416] transition-colors hover:border-[#141416]"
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
          <div className="flex flex-col justify-between gap-8 border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-8 sm:p-12 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-medium tracking-tight text-[#FFFFFF]">
                <LiquidText
                  text="Speak with reception or schedule a visit"
                  color="#FFFFFF"
                  highlight="#F5E6E8"
                  accentColor="#B7838B"
                  lastWordTint="#B7838B"
                  viscosity={0.54}
                  trailLength={6}
                  compact
                  textClassName="font-display font-medium tracking-tight"
                />
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
                Our emergency desk and reception remain open 24 hours a day. Call directly for immediate guidance or treatment estimates before arriving.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <a
                href="#appointment"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('appointment');
                }}
                className="inline-flex min-h-[46px] items-center justify-center border border-[#B7838B] bg-[#B7838B] px-6 py-3 text-sm font-semibold text-[#141416] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0]"
              >
                Book Appointment
              </a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('contact');
                }}
                className="inline-flex min-h-[46px] items-center justify-center border border-[rgba(255,255,255,0.3)] px-6 py-3 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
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
