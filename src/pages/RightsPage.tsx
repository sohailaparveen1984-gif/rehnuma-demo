import { LiquidText } from '../components/LiquidText';
import { ScrollReveal } from '../components/MotionPrimitives';
import { PATIENT_RIGHTS, RouteId } from '../data/hospital';

interface RightsPageProps {
  onNavigate: (route: RouteId) => void;
}

export function RightsPage({ onNavigate }: RightsPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-medium text-[#B7838B]">Placeholder patient charter</p>
        <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
          <LiquidText
            text="Patient Rights & Policies"
            color="#FFFFFF"
            highlight="#F5E6E8"
            accentColor="#B7838B"
            lastWordTint="#B7838B"
            viscosity={0.54}
            priority
            textClassName="font-display font-medium tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#B0B2B4]">
          The points below serve as a standard placeholder outline for Rehnuma Cosmos Hospital. The hospital administration should review, customize, and replace this section with its official adopted patient charter and published policies.
        </p>
      </ScrollReveal>

      <div className="mt-10 border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] px-6 py-4 text-sm text-[#FFFFFF]/90">
        Notice: Placeholder draft text pending review and approval by hospital management.
      </div>

      <div className="mt-10 divide-y divide-[rgba(255,255,255,0.2)] border-y border-[rgba(255,255,255,0.3)]">
        {PATIENT_RIGHTS.map((right, index) => (
          <ScrollReveal
            key={right.number}
            direction={index % 2 === 0 ? 'left' : 'right'}
            delayMs={index * 45}
          >
            <div className="grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:items-baseline">
              <div className="md:col-span-1">
                <span
                  className={`text-sm font-medium tabular-nums ${
                    index % 2 === 0 ? 'text-[#B7838B]' : 'text-[#B7838B]'
                  }`}
                >
                  {right.number}
                </span>
              </div>
              <div className="md:col-span-4">
                <h2 className="font-display text-2xl font-medium text-[#FFFFFF]">
                  <LiquidText
                    text={right.title}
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
              <div className="md:col-span-7">
                <p className="text-sm leading-relaxed text-[#B0B2B4] sm:text-base">
                  {right.description}
                </p>
              </div>
            </div>
          </ScrollReveal>
        ))}
      </div>

      <ScrollReveal direction="up" delayMs={80}>
        <div className="mt-12 flex flex-col justify-between gap-6 border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-8 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-medium text-[#FFFFFF]">
              <LiquidText
                text="Raising a concern or policy question"
                color="#FFFFFF"
                highlight="#F5E6E8"
                accentColor="#B7838B"
                viscosity={0.55}
                trailLength={5}
                compact
                textClassName="font-display font-medium"
              />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#B0B2B4]">
              Patients and family members wishing to share feedback or lodge a complaint may speak directly with reception or submit a written message online.
            </p>
          </div>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('contact');
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center border border-[#B7838B] bg-[#B7838B] px-5 py-2.5 text-sm font-semibold text-[#141416] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0]"
          >
            Go to Complaints & Contact
          </a>
        </div>
      </ScrollReveal>
    </div>
  );
}
