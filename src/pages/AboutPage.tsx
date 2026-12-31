import { LiquidText } from '../components/LiquidText';
import { SafeImage, ScrollReveal } from '../components/MotionPrimitives';
import { DOCTORS, HOSPITAL_INFO, IMAGES, RouteId } from '../data/hospital';

interface AboutPageProps {
  onNavigate: (route: RouteId) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  const leadDoctor = DOCTORS[0];

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-semibold text-[#489FB5]">About the hospital</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
          <LiquidText
            text="Calm, structured healthcare serving Budaun every hour"
            color="#1A2530"
            highlight="#C4E4EC"
            accentColor="#489FB5"
            lastWordTint="#358399"
            viscosity={0.52}
            priority
            textClassName="font-display font-semibold tracking-tight"
          />
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#5A6B7C]">
          {HOSPITAL_INFO.name} (also referenced on {HOSPITAL_INFO.alternateSource} as “{HOSPITAL_INFO.alternateListing}”) operates on Nahar Khan Sarai Road opposite Galla Godam, providing dependable 24x7 emergency, maternity, surgical, medical, diagnostic, and pharmacy services.
        </p>
      </ScrollReveal>

      <div className="mt-14 grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
        <ScrollReveal direction="left" className="lg:col-span-7">
          <div className="medical-card h-full overflow-hidden p-2">
            <SafeImage
              src={IMAGES.corridor}
              alt="Clean modern clinical corridor inside Rehnuma Cosmos Hospital"
              label="Rehnuma Cosmos Clinical Interior"
              className="h-72 w-full rounded-xl object-cover sm:h-96 lg:h-full"
            />
          </div>
        </ScrollReveal>

        <ScrollReveal direction="right" className="lg:col-span-5">
          <div className="medical-card flex h-full flex-col justify-between bg-gradient-to-br from-[#FFFFFF] to-[#E8F4F8] p-8">
            <div>
              <p className="text-sm font-semibold text-[#489FB5]">Leadership</p>
              <h2 className="mt-2 font-display text-2xl font-semibold text-[#1A2530]">
                <LiquidText
                  text={leadDoctor.name}
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  viscosity={0.55}
                  trailLength={5}
                  compact
                  textClassName="font-display font-semibold"
                />
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#358399]">
                {leadDoctor.role}, {leadDoctor.qualifications}
              </p>
              <p className="mt-5 text-sm leading-relaxed text-[#5A6B7C]">
                Guided by the motto “{HOSPITAL_INFO.tagline}”, our clinical team focuses on accessible care, clean sterilised wards, short wait times, and honest communication with families regarding diagnosis and treatment options.
              </p>
            </div>

            <div className="mt-8 border-t border-[#C4E4EC] pt-6">
              <p className="text-xs font-semibold text-[#489FB5]">Location</p>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#1A2530]">
                {HOSPITAL_INFO.address}
              </p>
            </div>
          </div>
        </ScrollReveal>
      </div>

      <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3">
        <ScrollReveal direction="up" delayMs={0}>
          <div className="medical-card h-full p-7">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C4E4EC] text-xs font-bold tabular-nums text-[#358399]">
              01
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-[#1A2530]">
              <LiquidText
                text="Continuous 24x7 readiness"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                viscosity={0.55}
                trailLength={5}
                compact
                textClassName="font-display font-semibold"
              />
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
              Emergency care, oxygen and nebulizer support, ECG evaluation, general wards with IV support, and in-house medicine access remain ready every day without closure hours.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="up" delayMs={90}>
          <div className="medical-card h-full p-7">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C4E4EC] text-xs font-bold tabular-nums text-[#358399]">
              02
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-[#1A2530]">
              <LiquidText
                text="Sterilised spaces and shorter waits"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                viscosity={0.55}
                trailLength={5}
                compact
                textClassName="font-display font-semibold"
              />
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
              Public reviews consistently recognize clean, sterilised facilities, respectful obstetrics and gynaecology care, and streamlined waiting times for consultations.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="up" delayMs={180}>
          <div className="medical-card h-full p-7">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C4E4EC] text-xs font-bold tabular-nums text-[#358399]">
              03
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold text-[#1A2530]">
              <LiquidText
                text="Integrated diagnostics on site"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                viscosity={0.55}
                trailLength={5}
                compact
                textClassName="font-display font-semibold"
              />
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
              An in-house pathology laboratory and pharmacy eliminate unnecessary trips across town during urgent fevers, antenatal visits, and inpatient recovery.
            </p>
          </div>
        </ScrollReveal>
      </div>

      <ScrollReveal direction="up" delayMs={120}>
        <div className="mt-14 flex flex-wrap items-center gap-4 border-t border-[#E1EFF4] pt-10">
          <a
            href="#doctors"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('doctors');
            }}
            className="inline-flex min-h-[46px] items-center rounded-full bg-[#489FB5] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#358399]"
          >
            View Doctors & Qualifications
          </a>
          <a
            href="#registration"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('registration');
            }}
            className="inline-flex min-h-[46px] items-center rounded-full border border-[#E1EFF4] bg-[#FFFFFF] px-6 py-2.5 text-sm font-semibold text-[#1A2530] shadow-[0_4px_12px_rgba(26,37,48,0.04)] transition-colors hover:border-[#82C0CC] hover:text-[#358399]"
          >
            Registration & Accreditations
          </a>
        </div>
      </ScrollReveal>
    </div>
  );
}
