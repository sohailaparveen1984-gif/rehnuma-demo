import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DoctorPortrait } from '../components/DoctorPortrait';
import { LiquidText } from '../components/LiquidText';
import { ScrollReveal, TiltCard } from '../components/MotionPrimitives';
import { DOCTORS, DoctorRecord, RouteId } from '../data/hospital';

interface DoctorsPageProps {
  onNavigate: (route: RouteId) => void;
}

const FILTER_OPTIONS: { id: 'all' | DoctorRecord['category']; label: string }[] = [
  { id: 'all', label: 'All Team' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'maternity', label: 'Maternity & OB/GYN' },
  { id: 'medicine', label: 'General Medicine' },
  { id: 'surgery', label: 'Surgery' },
  { id: 'team', label: 'Confirmation Pending' },
];

export function DoctorsPage({ onNavigate }: DoctorsPageProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef({ active: false, startX: 0, scrollLeft: 0 });
  const [dragging, setDragging] = useState(false);
  const [filter, setFilter] = useState<'all' | DoctorRecord['category']>('all');
  const [activeIndex, setActiveIndex] = useState(0);

  const visibleDoctors =
    filter === 'all' ? DOCTORS : DOCTORS.filter((doc) => doc.category === filter);

  const scrollByCard = (dir: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const cardWidth = 344;
    track.scrollTo({ left: track.scrollLeft + dir * cardWidth, behavior: 'smooth' });
    setActiveIndex((prev) => Math.max(0, Math.min(DOCTORS.length - 1, prev + dir)));
  };

  const handleScrollSync = () => {
    const track = trackRef.current;
    if (!track) return;
    const idx = Math.round(track.scrollLeft / 344);
    setActiveIndex(Math.max(0, Math.min(DOCTORS.length - 1, idx)));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || e.pointerType !== 'mouse') return;
    dragState.current = { active: true, startX: e.clientX, scrollLeft: track.scrollLeft };
    setDragging(true);
    track.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !trackRef.current) return;
    const dx = e.clientX - dragState.current.startX;
    trackRef.current.scrollLeft = dragState.current.scrollLeft - dx * 1.25;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    setDragging(false);
    if (trackRef.current?.hasPointerCapture(e.pointerId)) {
      trackRef.current.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <div className="flex flex-col justify-between gap-6 border-b border-[rgba(255,255,255,0.3)] pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#B7838B]">Medical leadership and faculty</p>
            <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
              <LiquidText
                text="Doctors & Qualifications"
                color="#FFFFFF"
                highlight="#F5E6E8"
                accentColor="#B7838B"
                lastWordTint="#B7838B"
                viscosity={0.5}
                priority
                textClassName="font-display font-medium tracking-tight"
              />
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#B0B2B4]">
              Drag horizontally or use the controls below to browse our listed physicians and clinical leadership. Records without published titles are marked explicitly for hospital confirmation prior to final release.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="mr-3 text-sm tabular-nums text-[#B0B2B4]">
              {String(activeIndex + 1).padStart(2, '0')} / {String(DOCTORS.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              aria-label="Scroll doctors carousel left"
              onClick={() => scrollByCard(-1)}
              className="inline-flex h-11 w-11 items-center justify-center border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Scroll doctors carousel right"
              onClick={() => scrollByCard(1)}
              className="inline-flex h-11 w-11 items-center justify-center border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </ScrollReveal>

      <section aria-label="Doctors carousel" className="relative mt-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 hidden w-16 bg-gradient-to-l from-[#141416] to-transparent md:block"
        />
        <div
          ref={trackRef}
          onScroll={handleScrollSync}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`no-scrollbar flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 pr-8 select-none ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {DOCTORS.map((doc) => (
            <article
              key={doc.id}
              className="w-[82vw] max-w-[330px] shrink-0 snap-start sm:w-[320px]"
            >
              <TiltCard className="h-full border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] hover:border-[#B7838B] hover:bg-[#222226]">
                <div className="flex h-full flex-col">
                  <DoctorPortrait doctor={doc} />
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <h2 className="font-display text-2xl font-medium text-[#FFFFFF]">
                        <LiquidText
                          text={doc.name}
                          color="#FFFFFF"
                          highlight="#F5E6E8"
                          accentColor="#B7838B"
                          viscosity={0.55}
                          trailLength={5}
                          compact
                          textClassName="font-display font-medium"
                        />
                      </h2>
                      <p
                        className={`mt-1.5 text-sm font-medium ${
                          doc.tone === 'violet'
                            ? 'text-[#B7838B]'
                            : doc.tone === 'slate'
                              ? 'text-[#B0B2B4]'
                              : 'text-[#B7838B]'
                        }`}
                      >
                        {doc.role}
                      </p>
                      <p className="mt-2 text-xs text-[#FFFFFF]/80">
                        {doc.qualifications}
                      </p>
                      <p className="mt-4 text-sm leading-relaxed text-[#B0B2B4]">
                        {doc.focus}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-[rgba(255,255,255,0.2)] pt-4">
                      {doc.confirmationPending ? (
                        <span className="text-xs text-[#B7838B]">
                          Confirm title & qualification before publishing
                        </span>
                      ) : (
                        <a
                          href="#appointment"
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate('appointment');
                          }}
                          className="text-sm font-medium text-[#FFFFFF] transition-colors hover:text-[#B7838B]"
                        >
                          Request consultation
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </TiltCard>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-20 border-t border-[rgba(255,255,255,0.3)] pt-14">
        <ScrollReveal direction="left">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-3xl font-medium text-[#FFFFFF]">
                <LiquidText
                  text="Full medical directory"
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
                Filter by clinical area to review published qualifications at a glance.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter doctors by specialty"
              className="flex flex-wrap gap-2"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = filter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(opt.id)}
                    className={`whitespace-nowrap border px-3.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#B7838B] bg-[#B7838B] text-[#141416]'
                        : 'border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] text-[#B0B2B4] hover:border-[#B7838B] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        <div className="mt-8 divide-y divide-[rgba(255,255,255,0.2)] border-y border-[rgba(255,255,255,0.3)]">
          {visibleDoctors.map((doc) => (
            <div
              key={doc.id}
              className="grid grid-cols-1 gap-3 py-5 transition-colors hover:bg-[#1b1b1e] md:grid-cols-12 md:items-center md:px-4"
            >
              <div className="md:col-span-4">
                <p className="font-display text-xl font-medium text-[#FFFFFF]">
                  {doc.name}
                </p>
              </div>
              <div className="md:col-span-3">
                <p
                  className={`text-sm ${
                    doc.tone === 'violet'
                      ? 'text-[#B7838B]'
                      : doc.tone === 'slate'
                        ? 'text-[#B0B2B4]'
                        : 'text-[#B7838B]'
                  }`}
                >
                  {doc.role}
                </p>
              </div>
              <div className="md:col-span-3">
                <p className="text-sm text-[#FFFFFF]/85">{doc.qualifications}</p>
              </div>
              <div className="md:col-span-2 md:text-right">
                {doc.confirmationPending ? (
                  <span className="text-xs text-[#B7838B]">Pending review</span>
                ) : (
                  <a
                    href="#appointment"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('appointment');
                    }}
                    className="text-sm font-medium text-[#FFFFFF] transition-colors hover:text-[#B7838B]"
                  >
                    Book visit
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
