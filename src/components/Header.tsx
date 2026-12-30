import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { LiquidText } from './LiquidText';
import { HOSPITAL_INFO, IMAGES, RouteId, ROUTES } from '../data/hospital';

interface HeaderProps {
  currentRoute: RouteId;
  onNavigate: (route: RouteId) => void;
}

const PRIMARY_NAV: { id: RouteId; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'doctors', label: 'Doctors' },
  { id: 'departments', label: 'Departments' },
  { id: 'facilities', label: 'Facilities' },
  { id: 'contact', label: 'Contact' },
];

const MORE_NAV: { id: RouteId; label: string }[] = [
  { id: 'rights', label: 'Patient Rights' },
  { id: 'registration', label: 'Registration' },
  { id: 'admin', label: 'Admin Desk' },
];

export function Header({ currentRoute, onNavigate }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLinkClick = (route: RouteId, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setMobileOpen(false);
    setMoreOpen(false);
    onNavigate(route);
  };

  const isMoreActive = MORE_NAV.some((item) => item.id === currentRoute);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-colors duration-200 ${
        scrolled
          ? 'border-[rgba(255,255,255,0.3)] bg-[#141416]/94 backdrop-blur-md'
          : 'border-[rgba(255,255,255,0.2)] bg-[#141416]/84 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-5 sm:px-8">
        <a
          href="#home"
          onClick={(e) => handleLinkClick('home', e)}
          className="font-display inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 text-lg font-medium tracking-tight text-[#FFFFFF] transition-colors hover:text-[#B7838B] sm:text-xl"
        >
          <img
            src={IMAGES.logo}
            alt="Rehnuma Cosmos Hospital logo"
            className="h-9 w-9 shrink-0 border border-[rgba(255,255,255,0.22)] bg-[#FFFFFF] object-contain p-0.5"
          />
          <LiquidText
            text={HOSPITAL_INFO.shortName}
            color="#FFFFFF"
            highlight="#F5E6E8"
            accentColor="#B7838B"
            lastWordTint="#B7838B"
            viscosity={0.5}
            blobRadius={3.2}
            trailLength={5}
            singleLine
            compact
            inline
            priority
            textClassName="font-display font-medium tracking-tight"
          />
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 lg:flex"
        >
          {PRIMARY_NAV.map((item) => {
            const active = currentRoute === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleLinkClick(item.id, e)}
                className={`relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#B7838B]'
                    : 'text-[#B0B2B4] hover:text-[#FFFFFF]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-px bg-[#B7838B] transition-transform duration-200 origin-left ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </a>
            );
          })}

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              onClick={() => setMoreOpen((prev) => !prev)}
              className={`flex items-center gap-1 whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                isMoreActive || moreOpen
                  ? 'text-[#B7838B]'
                  : 'text-[#B0B2B4] hover:text-[#FFFFFF]'
              }`}
            >
              More
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  moreOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {moreOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-full mt-3 w-48 border border-[rgba(255,255,255,0.3)] bg-[#141416] py-1.5"
              >
                {MORE_NAV.map((item) => {
                  const active = currentRoute === item.id;
                  return (
                    <a
                      key={item.id}
                      role="menuitem"
                      href={`#${item.id}`}
                      onClick={(e) => handleLinkClick(item.id, e)}
                      className={`block whitespace-nowrap px-4 py-2.5 text-sm transition-colors ${
                        active
                          ? 'bg-[#222226] text-[#B7838B]'
                          : 'text-[#FFFFFF] hover:bg-[#222226] hover:text-[#B7838B]'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#appointment"
            onClick={(e) => handleLinkClick('appointment', e)}
            className="hidden whitespace-nowrap shrink-0 border border-[#B7838B] bg-[#B7838B] px-4 py-2 text-sm font-semibold text-[#141416] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0] lg:inline-flex"
          >
            Book Appointment
          </a>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center border border-[rgba(255,255,255,0.3)] text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[rgba(255,255,255,0.3)] bg-[#141416] px-5 py-4 lg:hidden"
        >
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {ROUTES.map((route) => {
              const active = currentRoute === route.id;
              return (
                <a
                  key={route.id}
                  href={`#${route.id}`}
                  onClick={(e) => handleLinkClick(route.id, e)}
                  className={`flex min-h-[44px] items-center justify-between border-b border-[rgba(255,255,255,0.18)] px-2 py-2.5 text-sm font-medium transition-colors ${
                    active ? 'text-[#B7838B]' : 'text-[#FFFFFF] hover:text-[#B7838B]'
                  }`}
                >
                  <span>{route.label}</span>
                  {active ? (
                    <span className="h-px w-4 bg-[#B7838B]" aria-hidden="true" />
                  ) : null}
                </a>
              );
            })}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
