import { LiquidText } from './LiquidText';
import { MedicalCrossLogo } from './MedicalIcons';
import { PrivacyNotice } from './PrivacyNotice';
import { HOSPITAL_INFO, RouteId, ROUTES } from '../data/hospital';
import { isSafeUrl } from '../utils/security';

interface FooterProps {
  onNavigate: (route: RouteId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const handleNav = (id: RouteId, e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(id);
  };

  return (
    <footer className="border-t border-[#E1EFF4] bg-[#FFFFFF]">
      <div className="mx-auto max-w-7xl px-5 pb-28 pt-16 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <a
              href="#home"
              onClick={(e) => handleNav('home', e)}
              className="flex w-full items-center gap-3.5 font-display text-2xl font-semibold leading-tight tracking-tight text-[#1A2530] transition-colors hover:text-[#358399]"
            >
              <MedicalCrossLogo className="h-11 w-11" />
              <span className="min-w-0 flex-1">
                <LiquidText
                  text={HOSPITAL_INFO.name}
                  color="#1A2530"
                  highlight="#C4E4EC"
                  accentColor="#489FB5"
                  lastWordTint="#489FB5"
                  viscosity={0.52}
                  trailLength={6}
                  compact
                  textClassName="font-display font-semibold tracking-tight"
                />
              </span>
            </a>
            <p className="mt-3 text-sm font-medium text-[#489FB5]">{HOSPITAL_INFO.tagline}</p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#5A6B7C]">
              {HOSPITAL_INFO.address}
            </p>
            <p className="mt-3 text-sm text-[#5A6B7C]">
              Also listed as <span className="font-medium text-[#1A2530]">{HOSPITAL_INFO.alternateListing}</span> on {HOSPITAL_INFO.alternateSource}.
            </p>
          </div>

          <div className="lg:col-span-4">
            <h2 className="text-sm font-semibold text-[#1A2530]">
              <LiquidText
                text="Directory"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                blobRadius={2.4}
                trailLength={4}
                compact
                inline
                singleLine
                textClassName="text-sm font-semibold"
              />
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5">
              {ROUTES.map((route) => (
                <li key={route.id}>
                  <a
                    href={`#${route.id}`}
                    onClick={(e) => handleNav(route.id, e)}
                    className="text-sm text-[#5A6B7C] transition-colors hover:text-[#489FB5]"
                  >
                    {route.shortLabel}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-sm font-semibold text-[#1A2530]">
              <LiquidText
                text="Direct desk"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                blobRadius={2.4}
                trailLength={4}
                compact
                inline
                singleLine
                textClassName="text-sm font-semibold"
              />
            </h2>
            <p className="mt-4 text-sm font-medium text-[#1A2530]">{HOSPITAL_INFO.hours}</p>
            <div className="mt-3 flex flex-col gap-2">
              {HOSPITAL_INFO.phones.map((phone) => (
                <a
                  key={phone.display}
                  href={phone.href}
                  className="text-sm font-medium tabular-nums text-[#489FB5] transition-colors hover:text-[#358399]"
                >
                  {phone.display}
                </a>
              ))}
            </div>
            <a
              href={isSafeUrl(HOSPITAL_INFO.mapsUrl) ? HOSPITAL_INFO.mapsUrl : '#contact'}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-block border-b border-[#82C0CC] pb-0.5 text-sm font-medium text-[#1A2530] transition-colors hover:border-[#489FB5] hover:text-[#489FB5]"
            >
              Get directions on Google Maps
            </a>
          </div>
        </div>

        <div className="mt-10 border-t border-[#E1EFF4] pt-6">
          <PrivacyNotice />
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-[#E1EFF4] pt-5 text-xs text-[#5A6B7C] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {HOSPITAL_INFO.name}, Budaun.</p>
          <p>Registration details, charges, and patient charter include clearly marked placeholders for hospital verification.</p>
        </div>
      </div>
    </footer>
  );
}
