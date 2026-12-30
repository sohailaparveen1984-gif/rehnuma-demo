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
        <p className="text-sm font-medium text-[#B7838B]">About the hospital</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
          <LiquidText
            text="Calm, structured healthcare serving Budaun every hour"
            color="#FFFFFF"
            highlight="#F5E6E8"
            accentColor="#B7838B"
            lastWordTint="#B7838B"
            viscosity={0.52}
            priority
            textClassName="font-display font-medium tracking-tight"
          />
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#B0B2B4]">
          {HOSPITAL_INFO.name} (also referenced on {HOSPITAL_INFO.alternateSource} as “{HOSPITAL_INFO.alternateListing}”) operates on Nahar Khan Sarai Road opposite Galla Godam, providing dependable 24x7 emergency, maternity, surgical, medical, diagnostic, and pharmacy services.
        </p>
      </ScrollReveal>

      <div className="mt-14 grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
        <ScrollReveal direction="left" className="lg:col-span-7">
          <div className="h-full overflow-hidden border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e]">
            <SafeImage
              src={IMAGES.corridor}
              alt="Clean modern clinical corridor inside Rehnuma Cosmos Hospital"
              label="Rehnuma Cosmos Clinical Interior"
              className="h-72 w-full object-cover sm:h-96 lg:h-full"
            />
          </div>
        </ScrollReveal>

        <ScrollReveal direction="right" className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between border border-[rgba(20,20,22,0.2)] bg-[#B0B2B4] p-8 text-[#141416]">
            <div>
              <p className="text-sm font-semibold text-[#141416]/75">Leadership</p>
              <h2 className="mt-2 font-display text-2xl font-medium text-[#141416]">
                <LiquidText
                  text={leadDoctor.name}
                  color="#141416"
                  highlight="#FFFFFF"
                  accentColor="#B7838B"
                  viscosity={0.55}
                  trailLength={5}
                  compact
                  textClassName="font-display font-medium"
                />
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#141416]">
                {leadDoctor.role}, {leadDoctor.qualifications}
              </p>
              <p className="mt-5 text-sm leading-relaxed text-[#141416]/85">
                Guided by the motto “{HOSPITAL_INFO.tagline}”, our clinical team focuses on accessible care, clean sterilised wards, short wait times, and honest communication with families regarding diagnosis and treatment options.
              </p>
            </div>

            <div className="mt-8 border-t border-[rgba(20,20,22,0.2)] pt-6">
              <p className="text-xs font-medium text-[#141416]/70">Location</p>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#141416]">
                {HOSPITAL_INFO.address}
              </p>
            </div>
          </div>
        </ScrollReveal>
      </div>

      <div className="mt-20 grid grid-cols-1 gap-10 border-t border-[rgba(255,255,255,0.3)] pt-12 md:grid-cols-3">
        <ScrollReveal direction="up" delayMs={0}>
          <p className="text-xs font-medium tabular-nums text-[#B7838B]">01</p>
          <h3 className="mt-3 font-display text-xl font-medium text-[#FFFFFF]">
            <LiquidText
              text="Continuous 24x7 readiness"
              color="#FFFFFF"
              highlight="#F5E6E8"
              accentColor="#B7838B"
              viscosity={0.55}
              trailLength={5}
              compact
              textClassName="font-display font-medium"
            />
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
            Emergency care, oxygen and nebulizer support, ECG evaluation, general wards with IV support, and in-house medicine access remain ready every day without closure hours.
          </p>
        </ScrollReveal>

        <ScrollReveal direction="up" delayMs={90}>
          <p className="text-xs font-medium tabular-nums text-[#B7838B]">02</p>
          <h3 className="mt-3 font-display text-xl font-medium text-[#FFFFFF]">
            <LiquidText
              text="Sterilised spaces and shorter waits"
              color="#FFFFFF"
              highlight="#F5E6E8"
              accentColor="#B7838B"
              viscosity={0.55}
              trailLength={5}
              compact
              textClassName="font-display font-medium"
            />
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
            Public reviews consistently recognize clean, sterilised facilities, respectful obstetrics and gynaecology care, and streamlined waiting times for consultations.
          </p>
        </ScrollReveal>

        <ScrollReveal direction="up" delayMs={180}>
          <p className="text-xs font-medium tabular-nums text-[#B7838B]">03</p>
          <h3 className="mt-3 font-display text-xl font-medium text-[#FFFFFF]">
            <LiquidText
              text="Integrated diagnostics on site"
              color="#FFFFFF"
              highlight="#F5E6E8"
              accentColor="#B7838B"
              viscosity={0.55}
              trailLength={5}
              compact
              textClassName="font-display font-medium"
            />
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
            An in-house pathology laboratory and pharmacy eliminate unnecessary trips across town during urgent fevers, antenatal visits, and inpatient recovery.
          </p>
        </ScrollReveal>
      </div>

      <ScrollReveal direction="up" delayMs={120}>
        <div className="mt-16 flex flex-wrap items-center gap-4 border-t border-[rgba(255,255,255,0.2)] pt-10">
          <a
            href="#doctors"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('doctors');
            }}
            className="inline-flex min-h-[44px] items-center border border-[#B7838B] bg-[#B7838B] px-5 py-2.5 text-sm font-semibold text-[#141416] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0]"
          >
            View Doctors & Qualifications
          </a>
          <a
            href="#registration"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('registration');
            }}
            className="inline-flex min-h-[44px] items-center border border-[rgba(255,255,255,0.3)] px-5 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
          >
            Registration & Accreditations
          </a>
        </div>
      </ScrollReveal>
    </div>
  );
}
