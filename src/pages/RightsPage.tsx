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
        <p className="text-sm font-semibold text-[#489FB5]">Placeholder patient charter</p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
          <LiquidText
            text="Patient Rights & Policies"
            color="#1A2530"
            highlight="#C4E4EC"
            accentColor="#489FB5"
            lastWordTint="#358399"
            viscosity={0.54}
            priority
            textClassName="font-display font-semibold tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5A6B7C]">
          The points below serve as a standard placeholder outline for Rehnuma Cosmos Hospital. The hospital administration should review, customize, and replace this section with its official adopted patient charter and published policies.
        </p>
      </ScrollReveal>

      <div className="mt-10 rounded-2xl border border-[#C4E4EC] bg-[#E8F4F8] px-6 py-4 text-sm font-medium text-[#1A2530]">
        Notice: Placeholder draft text pending review and approval by hospital management.
      </div>

      <div className="medical-card mt-8 divide-y divide-[#E1EFF4] overflow-hidden">
        {PATIENT_RIGHTS.map((right, index) => (
          <ScrollReveal
            key={right.number}
            direction={index % 2 === 0 ? 'left' : 'right'}
            delayMs={index * 45}
          >
            <div className="grid grid-cols-1 gap-4 px-6 py-7 sm:px-8 md:grid-cols-12 md:items-baseline">
              <div className="md:col-span-1">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C4E4EC] text-xs font-bold tabular-nums text-[#358399]">
                  {right.number}
                </span>
              </div>
              <div className="md:col-span-4">
                <h2 className="font-display text-2xl font-semibold text-[#1A2530]">
                  <LiquidText
                    text={right.title}
                    color="#1A2530"
                    highlight="#C4E4EC"
                    accentColor="#489FB5"
                    viscosity={0.55}
                    trailLength={5}
                    compact
                    textClassName="font-display font-semibold"
                  />
                </h2>
              </div>
              <div className="md:col-span-7">
                <p className="text-sm leading-relaxed text-[#5A6B7C] sm:text-base">
                  {right.description}
                </p>
              </div>
            </div>
          </ScrollReveal>
        ))}
      </div>

      <ScrollReveal direction="up" delayMs={80}>
        <div className="medical-card mt-10 flex flex-col justify-between gap-6 p-8 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-semibold text-[#1A2530]">
              <LiquidText
                text="Raising a concern or policy question"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                viscosity={0.55}
                trailLength={5}
                compact
                textClassName="font-display font-semibold"
              />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5A6B7C]">
              Patients and family members wishing to share feedback or lodge a complaint may speak directly with reception or submit a written message online.
            </p>
          </div>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('contact');
            }}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center rounded-full bg-[#489FB5] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#358399]"
          >
            Go to Complaints & Contact
          </a>
        </div>
      </ScrollReveal>
    </div>
  );
}
