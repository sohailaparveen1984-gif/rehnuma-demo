import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { LiquidText } from './LiquidText';
import { MedicalCrossLogo } from './MedicalIcons';
import { HOSPITAL_INFO, RouteId, ROUTES } from '../data/hospital';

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
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={`mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 rounded-full border border-[rgba(255,255,255,0.9)] px-4 transition-all duration-200 sm:gap-6 sm:px-6 ${
          scrolled
            ? 'bg-[rgba(255,255,255,0.92)] shadow-[0_12px_32px_rgba(26,37,48,0.09)] backdrop-blur-[12px]'
            : 'bg-[rgba(255,255,255,0.82)] shadow-[0_8px_24px_rgba(26,37,48,0.06)] backdrop-blur-[12px]'
        }`}
      >
        <a
          href="#home"
          onClick={(e) => handleLinkClick('home', e)}
          className="font-display inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-lg font-semibold tracking-tight text-[#1A2530] transition-colors hover:text-[#358399] sm:text-xl"
        >
          <MedicalCrossLogo className="h-9 w-9" />
          <LiquidText
            text={HOSPITAL_INFO.shortName}
            color="#1A2530"
            highlight="#C4E4EC"
            accentColor="#489FB5"
            lastWordTint="#489FB5"
            viscosity={0.5}
            blobRadius={3.0}
            trailLength={5}
            singleLine
            compact
            inline
            priority
            textClassName="font-display font-semibold tracking-tight"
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
                className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                  active
                    ? 'font-semibold text-[#489FB5]'
                    : 'text-[#1A2530] hover:text-[#489FB5]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-0.5 origin-left rounded-full bg-[#489FB5] transition-transform duration-200 ${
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
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap py-1 text-sm font-medium transition-colors ${
                isMoreActive || moreOpen
                  ? 'font-semibold text-[#489FB5]'
                  : 'text-[#1A2530] hover:text-[#489FB5]'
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
                className="absolute right-0 top-full mt-4 w-52 overflow-hidden rounded-2xl border border-[#E1EFF4] bg-[rgba(255,255,255,0.96)] py-1.5 shadow-[0_12px_32px_rgba(26,37,48,0.10)] backdrop-blur-[12px]"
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
                          ? 'bg-[#E8F4F8] font-semibold text-[#358399]'
                          : 'text-[#1A2530] hover:bg-[#F0F7FA] hover:text-[#489FB5]'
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

        <div className="flex shrink-0 items-center gap-2.5">
          <a
            href="#appointment"
            onClick={(e) => handleLinkClick('appointment', e)}
            className="hidden shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#489FB5] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-[0_4px_14px_rgba(72,159,181,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#358399] lg:inline-flex"
          >
            Book Appointment
          </a>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E1EFF4] bg-[#FFFFFF] text-[#1A2530] transition-colors hover:border-[#489FB5] hover:text-[#489FB5] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="mx-auto mt-2.5 max-w-7xl rounded-2xl border border-[#E1EFF4] bg-[rgba(255,255,255,0.96)] px-5 py-4 shadow-[0_12px_32px_rgba(26,37,48,0.10)] backdrop-blur-[12px] lg:hidden"
        >
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {ROUTES.map((route) => {
              const active = currentRoute === route.id;
              return (
                <a
                  key={route.id}
                  href={`#${route.id}`}
                  onClick={(e) => handleLinkClick(route.id, e)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#E8F4F8] font-semibold text-[#358399]'
                      : 'text-[#1A2530] hover:bg-[#F0F7FA] hover:text-[#489FB5]'
                  }`}
                >
                  <span>{route.label}</span>
                  {active ? (
                    <span className="h-2 w-2 rounded-full bg-[#489FB5]" aria-hidden="true" />
                  ) : null}
                </a>
              );
            })}
          </div>
          <a
            href="#appointment"
            onClick={(e) => handleLinkClick('appointment', e)}
            className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#489FB5] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#358399]"
          >
            Book Appointment
          </a>
        </nav>
      ) : null}
    </header>
  );
}
