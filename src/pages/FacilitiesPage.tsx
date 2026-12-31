import { Phone } from 'lucide-react';
import { LiquidText } from '../components/LiquidText';
import { FacilityIcon } from '../components/MedicalIcons';
import { ScrollReveal, TiltCard } from '../components/MotionPrimitives';
import { FACILITIES, HOSPITAL_INFO, RouteId } from '../data/hospital';

interface FacilitiesPageProps {
  onNavigate: (route: RouteId) => void;
}

export function FacilitiesPage({ onNavigate }: FacilitiesPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-semibold text-[#489FB5]">Infrastructure and estimates</p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
          <LiquidText
            text="Charges & Facilities"
            color="#1A2530"
            highlight="#C4E4EC"
            accentColor="#489FB5"
            lastWordTint="#358399"
            viscosity={0.5}
            priority
            textClassName="font-display font-semibold tracking-tight"
          />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5A6B7C]">
          Review the clinical facilities available on site and how fee estimates are shared with patients prior to consultation or admission.
        </p>
      </ScrollReveal>

      <ScrollReveal direction="left" delayMs={60}>
        <section
          aria-labelledby="charges-heading"
          className="mt-12 grid grid-cols-1 gap-8 rounded-2xl border border-[#C4E4EC] bg-gradient-to-br from-[#E8F4F8] to-[#FFFFFF] p-7 text-[#1A2530] shadow-[0_8px_24px_rgba(26,37,48,0.06)] sm:p-10 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-7">
            <p className="text-sm font-semibold text-[#489FB5]">Fee schedule guidance</p>
            <h2
              id="charges-heading"
              className="mt-2 font-display text-3xl font-semibold text-[#1A2530]"
            >
              <LiquidText
                text="Charges are not published online"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                viscosity={0.56}
                trailLength={6}
                compact
                textClassName="font-display font-semibold"
              />
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5A6B7C] sm:text-base">
              Consultation, diagnostic, maternity, ward, and treatment charges vary based on clinical requirements and attending physician assessment. We do not publish fixed placeholder prices here. Please call hospital reception directly for an accurate estimate before your visit.
            </p>
            <p className="mt-3 text-sm font-semibold text-[#1A2530]">
              Credit card and contactless NFC payments are accepted at the billing desk.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-5">
            {HOSPITAL_INFO.phones.map((phone) => (
              <a
                key={phone.display}
                href={phone.href}
                className="flex items-center justify-between rounded-full bg-[#489FB5] px-6 py-4 text-sm font-semibold tabular-nums text-[#FFFFFF] shadow-[0_6px_16px_rgba(72,159,181,0.25)] transition-colors hover:bg-[#358399]"
              >
                <span>Call {phone.display}</span>
                <Phone className="h-4 w-4 text-[#FFFFFF]" />
              </a>
            ))}
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('contact');
              }}
              className="block pt-2 text-center text-sm font-semibold text-[#489FB5] transition-colors hover:text-[#358399] lg:text-left"
            >
              Or send a billing estimate enquiry through Contact
            </a>
          </div>
        </section>
      </ScrollReveal>

      <section className="mt-16" aria-labelledby="facilities-list-heading">
        <ScrollReveal direction="up">
          <div className="border-b border-[#E1EFF4] pb-6">
            <h2
              id="facilities-list-heading"
              className="font-display text-3xl font-semibold text-[#1A2530]"
            >
              <LiquidText
                text="On-campus facilities"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                lastWordTint="#358399"
                viscosity={0.54}
                trailLength={6}
                compact
                textClassName="font-display font-semibold"
              />
            </h2>
            <p className="mt-2 text-sm text-[#5A6B7C]">
              Eight core clinical, diagnostic, access, and payment capabilities available at {HOSPITAL_INFO.name}.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {FACILITIES.map((item, idx) => (
            <ScrollReveal
              key={item.id}
              direction={idx % 2 === 0 ? 'up' : 'scale'}
              delayMs={(idx % 4) * 60}
            >
              <TiltCard
                maxTilt={4}
                className="h-full rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] p-6 text-center shadow-[0_8px_24px_rgba(26,37,48,0.06)] hover:border-[#82C0CC] hover:shadow-[0_14px_34px_rgba(26,37,48,0.10)]"
              >
                <div className="flex h-full flex-col items-center">
                  <FacilityIcon id={item.id} />
                  <p className="mt-3 text-xs font-semibold text-[#82C0CC]">
                    {item.category} · {item.number}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#1A2530]">
                    <LiquidText
                      text={item.title}
                      color="#1A2530"
                      highlight="#C4E4EC"
                      accentColor="#489FB5"
                      align="center"
                      viscosity={0.55}
                      trailLength={5}
                      compact
                      textClassName="font-display font-semibold"
                    />
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
                    {item.detail}
                  </p>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  );
}
