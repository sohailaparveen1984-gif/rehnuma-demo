import { FileText } from 'lucide-react';
import { LiquidText } from '../components/LiquidText';
import { ScrollReveal } from '../components/MotionPrimitives';
import { HOSPITAL_INFO, REGISTRATION_SLOTS, RouteId } from '../data/hospital';

interface RegistrationPageProps {
  onNavigate: (route: RouteId) => void;
}

export function RegistrationPage({ onNavigate }: RegistrationPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-semibold text-[#489FB5]">Verification records</p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
          <LiquidText
            text="Registration & Accreditations"
            color="#1A2530"
            highlight="#C4E4EC"
            accentColor="#489FB5"
            lastWordTint="#358399"
            viscosity={0.52}
            priority
            textClassName="font-display font-semibold tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5A6B7C]">
          Official registration numbers and accreditation certificates for {HOSPITAL_INFO.name} have not been supplied yet. Each record below is intentionally left as a clearly labelled placeholder so no unverified numbers are displayed.
        </p>
      </ScrollReveal>

      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {REGISTRATION_SLOTS.map((slot, index) => (
          <ScrollReveal
            key={slot.id}
            direction={index === 0 ? 'left' : index === 1 ? 'up' : 'right'}
            delayMs={index * 70}
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border border-dashed border-[#82C0CC] bg-[#FFFFFF] p-7 shadow-[0_8px_24px_rgba(26,37,48,0.05)]">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#E8F4F8] px-3 py-1 text-xs font-semibold tabular-nums text-[#358399]">
                    Record 0{index + 1}
                  </span>
                  <FileText className="h-4 w-4 text-[#489FB5]" />
                </div>

                <h2 className="mt-4 font-display text-2xl font-semibold text-[#1A2530]">
                  <LiquidText
                    text={slot.title}
                    color="#1A2530"
                    highlight="#C4E4EC"
                    accentColor="#489FB5"
                    viscosity={0.55}
                    trailLength={5}
                    compact
                    textClassName="font-display font-semibold"
                  />
                </h2>
                <p className="mt-2 text-xs font-semibold text-[#489FB5]">
                  {slot.statusLabel}
                </p>

                <div className="mt-6 rounded-xl border border-[#E1EFF4] bg-[#F0F7FA] p-4">
                  <p className="text-xs font-medium text-[#5A6B7C]">{slot.fieldLabel}</p>
                  <p className="mt-2 font-mono text-sm font-medium text-[#1A2530]">
                    [To be provided by hospital]
                  </p>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-[#5A6B7C]">
                  {slot.placeholderNote}
                </p>
              </div>
            </article>
          </ScrollReveal>
        ))}
      </div>

      <ScrollReveal direction="up" delayMs={100}>
        <section className="mt-12 rounded-2xl border border-[#C4E4EC] bg-gradient-to-br from-[#E8F4F8] to-[#FFFFFF] p-7 shadow-[0_8px_24px_rgba(26,37,48,0.06)] sm:p-9">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-8">
              <h2 className="font-display text-2xl font-semibold text-[#1A2530]">
                <LiquidText
                  text="Note on public listings"
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  viscosity={0.56}
                  trailLength={5}
                  compact
                  textClassName="font-display font-semibold"
                />
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5A6B7C]">
                Rehnuma Cosmos Hospital appears under the alternate spelling “{HOSPITAL_INFO.alternateListing}” on {HOSPITAL_INFO.alternateSource} (5.0/5) and as “{HOSPITAL_INFO.name}” on Google (4.4/5 across 26 reviews). Updating official registration numbers and matching legal entity names across directories is recommended prior to public launch.
              </p>
            </div>
            <div className="md:col-span-4 md:text-right">
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('contact');
                }}
                className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#489FB5] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.25)] transition-colors hover:bg-[#358399]"
              >
                Contact administration
              </a>
            </div>
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
}
