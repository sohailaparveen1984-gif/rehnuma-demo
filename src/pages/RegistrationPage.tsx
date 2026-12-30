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
        <p className="text-sm font-medium text-[#B7838B]">Verification records</p>
        <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
          <LiquidText
            text="Registration & Accreditations"
            color="#FFFFFF"
            highlight="#F5E6E8"
            accentColor="#B7838B"
            lastWordTint="#B7838B"
            viscosity={0.52}
            priority
            textClassName="font-display font-medium tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#B0B2B4]">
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
            <article className="flex h-full flex-col justify-between border border-dashed border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-7">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium tabular-nums text-[#B7838B]">
                    Record 0{index + 1}
                  </span>
                  <FileText className="h-4 w-4 text-[#B0B2B4]" />
                </div>

                <h2 className="mt-4 font-display text-2xl font-medium text-[#FFFFFF]">
                  <LiquidText
                    text={slot.title}
                    color="#FFFFFF"
                    highlight="#F5E6E8"
                    accentColor="#B7838B"
                    viscosity={0.55}
                    trailLength={5}
                    compact
                    textClassName="font-display font-medium"
                  />
                </h2>
                <p className="mt-2 text-xs font-medium text-[#B7838B]">
                  {slot.statusLabel}
                </p>

                <div className="mt-6 border border-[rgba(255,255,255,0.2)] bg-[#141416] p-4">
                  <p className="text-xs text-[#B0B2B4]">{slot.fieldLabel}</p>
                  <p className="mt-2 font-mono text-sm text-[#FFFFFF]/70">
                    [To be provided by hospital]
                  </p>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-[#B0B2B4]">
                  {slot.placeholderNote}
                </p>
              </div>
            </article>
          </ScrollReveal>
        ))}
      </div>

      <ScrollReveal direction="up" delayMs={100}>
        <section className="mt-14 border border-[rgba(20,20,22,0.2)] bg-[#B0B2B4] p-7 text-[#141416] sm:p-9">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-8">
              <h2 className="font-display text-2xl font-medium text-[#141416]">
                <LiquidText
                  text="Note on public listings"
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
                className="inline-flex min-h-[44px] items-center justify-center border border-[#141416] bg-[#141416] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#222226]"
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
