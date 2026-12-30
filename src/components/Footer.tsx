import { LiquidText } from './LiquidText';
import { PrivacyNotice } from './PrivacyNotice';
import { HOSPITAL_INFO, IMAGES, RouteId, ROUTES } from '../data/hospital';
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
    <footer className="border-t border-[rgba(255,255,255,0.3)] bg-[#141416]">
      <div className="mx-auto max-w-7xl px-5 pb-28 pt-16 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <a
              href="#home"
              onClick={(e) => handleNav('home', e)}
              className="flex w-full items-center gap-3.5 font-display text-2xl font-medium leading-tight tracking-tight text-[#FFFFFF] transition-colors hover:text-[#B7838B]"
            >
              <img
                src={IMAGES.logo}
                alt="Rehnuma Cosmos Hospital logo"
                className="h-12 w-12 shrink-0 border border-[rgba(255,255,255,0.22)] bg-[#FFFFFF] object-contain p-0.5"
              />
              <span className="min-w-0 flex-1">
                <LiquidText
                  text={HOSPITAL_INFO.name}
                  color="#FFFFFF"
                  highlight="#F5E6E8"
                  accentColor="#B7838B"
                  lastWordTint="#B7838B"
                  viscosity={0.52}
                  trailLength={6}
                  compact
                  textClassName="font-display font-medium tracking-tight"
                />
              </span>
            </a>
            <p className="mt-3 text-sm text-[#B7838B]">{HOSPITAL_INFO.tagline}</p>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[#B0B2B4]">
              {HOSPITAL_INFO.address}
            </p>
            <p className="mt-3 text-sm text-[#B7838B]">
              Also listed as {HOSPITAL_INFO.alternateListing} on {HOSPITAL_INFO.alternateSource}.
            </p>
          </div>

          <div className="lg:col-span-4">
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              <LiquidText
                text="Directory"
                color="#FFFFFF"
                highlight="#F5E6E8"
                accentColor="#B7838B"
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
                    className="text-sm text-[#B0B2B4] transition-colors hover:text-[#B7838B]"
                  >
                    {route.shortLabel}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-sm font-semibold text-[#FFFFFF]">
              <LiquidText
                text="Direct desk"
                color="#FFFFFF"
                highlight="#F5E6E8"
                accentColor="#B7838B"
                blobRadius={2.4}
                trailLength={4}
                compact
                inline
                singleLine
                textClassName="text-sm font-semibold"
              />
            </h2>
            <p className="mt-4 text-sm text-[#FFFFFF]">{HOSPITAL_INFO.hours}</p>
            <div className="mt-3 flex flex-col gap-2">
              {HOSPITAL_INFO.phones.map((phone) => (
                <a
                  key={phone.display}
                  href={phone.href}
                  className="text-sm tabular-nums text-[#B0B2B4] transition-colors hover:text-[#B7838B]"
                >
                  {phone.display}
                </a>
              ))}
            </div>
            <a
              href={isSafeUrl(HOSPITAL_INFO.mapsUrl) ? HOSPITAL_INFO.mapsUrl : '#contact'}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-block border-b border-[rgba(255,255,255,0.3)] pb-0.5 text-sm text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
            >
              Get directions on Google Maps
            </a>
          </div>
        </div>

        <div className="mt-10 border-t border-[rgba(255,255,255,0.2)] pt-6">
          <PrivacyNotice />
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-[rgba(255,255,255,0.12)] pt-5 text-xs text-[#B0B2B4] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {HOSPITAL_INFO.name}, Budaun.</p>
          <p>Registration details, charges, and patient charter include clearly marked placeholders for hospital verification.</p>
        </div>
      </div>
    </footer>
  );
}
