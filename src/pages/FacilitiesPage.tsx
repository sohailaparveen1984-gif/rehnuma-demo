import { Phone } from 'lucide-react';
import { LiquidText } from '../components/LiquidText';
import { ScrollReveal, TiltCard } from '../components/MotionPrimitives';
import { FACILITIES, HOSPITAL_INFO, RouteId } from '../data/hospital';

interface FacilitiesPageProps {
  onNavigate: (route: RouteId) => void;
}

export function FacilitiesPage({ onNavigate }: FacilitiesPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <p className="text-sm font-medium text-[#B7838B]">Infrastructure and estimates</p>
        <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
          <LiquidText
            text="Charges & Facilities"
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
          Review the clinical facilities available on site and how fee estimates are shared with patients prior to consultation or admission.
        </p>
      </ScrollReveal>

      <ScrollReveal direction="left" delayMs={60}>
        <section
          aria-labelledby="charges-heading"
          className="mt-12 grid grid-cols-1 gap-8 border border-[rgba(20,20,22,0.2)] bg-[#B0B2B4] p-7 text-[#141416] sm:p-10 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-7">
            <p className="text-sm font-semibold text-[#141416]/75">Fee schedule guidance</p>
            <h2
              id="charges-heading"
              className="mt-2 font-display text-3xl font-medium text-[#141416]"
            >
              <LiquidText
                text="Charges are not published online"
                color="#141416"
                highlight="#FFFFFF"
                accentColor="#B7838B"
                viscosity={0.56}
                trailLength={6}
                compact
                textClassName="font-display font-medium"
              />
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#141416]/85 sm:text-base">
              Consultation, diagnostic, maternity, ward, and treatment charges vary based on clinical requirements and attending physician assessment. We do not publish fixed placeholder prices here. Please call hospital reception directly for an accurate estimate before your visit.
            </p>
            <p className="mt-3 text-sm font-medium text-[#141416]">
              Credit card and contactless NFC payments are accepted at the billing desk.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-5">
            {HOSPITAL_INFO.phones.map((phone) => (
              <a
                key={phone.display}
                href={phone.href}
                className="flex items-center justify-between border border-[#141416] bg-[#141416] px-5 py-4 text-sm font-medium tabular-nums text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
              >
                <span>Call {phone.display}</span>
                <Phone className="h-4 w-4 text-[#B7838B]" />
              </a>
            ))}
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('contact');
              }}
              className="block pt-2 text-sm font-medium text-[#141416]/85 transition-colors hover:text-[#141416]"
            >
              Or send a billing estimate enquiry through Contact
            </a>
          </div>
        </section>
      </ScrollReveal>

      <section className="mt-16" aria-labelledby="facilities-list-heading">
        <ScrollReveal direction="up">
          <div className="border-b border-[rgba(255,255,255,0.3)] pb-6">
            <h2
              id="facilities-list-heading"
              className="font-display text-3xl font-medium text-[#FFFFFF]"
            >
              <LiquidText
                text="On-campus facilities"
                color="#FFFFFF"
                highlight="#F5E6E8"
                accentColor="#B7838B"
                lastWordTint="#B7838B"
                viscosity={0.54}
                trailLength={6}
                compact
                textClassName="font-display font-medium"
              />
            </h2>
            <p className="mt-2 text-sm text-[#B0B2B4]">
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
                maxTilt={5}
                className="h-full border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-6 hover:border-[#B7838B] hover:bg-[#222226]"
              >
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          idx % 2 === 0 ? 'text-[#B7838B]' : 'text-[#B7838B]'
                        }`}
                      >
                        {item.number}
                      </span>
                      <span className="text-xs text-[#B0B2B4]">{item.category}</span>
                    </div>
                    <h3 className="mt-4 font-display text-xl font-medium text-[#FFFFFF]">
                      <LiquidText
                        text={item.title}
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
                      {item.detail}
                    </p>
                  </div>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  );
}
