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
        <div className="flex flex-col justify-between gap-6 border-b border-[#E1EFF4] pb-8 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#489FB5]">Medical leadership and faculty</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
              <LiquidText
                text="Doctors & Qualifications"
                color="#1A2530"
                highlight="#C4E4EC"
                accentColor="#489FB5"
                lastWordTint="#358399"
                viscosity={0.5}
                priority
                textClassName="font-display font-semibold tracking-tight"
              />
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#5A6B7C]">
              Drag horizontally or use the controls below to browse our listed physicians and clinical leadership. Records without published titles are marked explicitly for hospital confirmation prior to final release.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="mr-3 text-sm font-medium tabular-nums text-[#5A6B7C]">
              {String(activeIndex + 1).padStart(2, '0')} / {String(DOCTORS.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              aria-label="Scroll doctors carousel left"
              onClick={() => scrollByCard(-1)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E1EFF4] bg-[#FFFFFF] text-[#1A2530] shadow-[0_4px_12px_rgba(26,37,48,0.05)] transition-colors hover:border-[#489FB5] hover:text-[#489FB5]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Scroll doctors carousel right"
              onClick={() => scrollByCard(1)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E1EFF4] bg-[#FFFFFF] text-[#1A2530] shadow-[0_4px_12px_rgba(26,37,48,0.05)] transition-colors hover:border-[#489FB5] hover:text-[#489FB5]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </ScrollReveal>

      <section aria-label="Doctors carousel" className="relative mt-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 hidden w-16 bg-gradient-to-l from-[#F0F7FA] to-transparent md:block"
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
              <TiltCard className="h-full rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] hover:border-[#82C0CC] hover:shadow-[0_14px_34px_rgba(26,37,48,0.10)]">
                <div className="flex h-full flex-col">
                  <DoctorPortrait doctor={doc} />
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#1A2530]">
                        <LiquidText
                          text={doc.name}
                          color="#1A2530"
                          highlight="#C4E4EC"
                          accentColor="#489FB5"
                          viscosity={0.55}
                          trailLength={5}
                          compact
                          textClassName="font-display font-semibold"
                        />
                      </h2>
                      <p className="mt-1.5 text-sm font-semibold text-[#489FB5]">
                        {doc.role}
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-[#1A2530]/80">
                        {doc.qualifications}
                      </p>
                      <p className="mt-4 text-sm leading-relaxed text-[#5A6B7C]">
                        {doc.focus}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-[#E1EFF4] pt-4">
                      {doc.confirmationPending ? (
                        <span className="text-xs font-medium text-[#82C0CC]">
                          Confirm title & qualification before publishing
                        </span>
                      ) : (
                        <a
                          href="#appointment"
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate('appointment');
                          }}
                          className="text-sm font-semibold text-[#489FB5] transition-colors hover:text-[#358399]"
                        >
                          Request consultation →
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

      <section className="mt-20 border-t border-[#E1EFF4] pt-14">
        <ScrollReveal direction="left">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#1A2530]">
                <LiquidText
                  text="Full medical directory"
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
                    className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#489FB5] text-[#FFFFFF] shadow-[0_4px_12px_rgba(72,159,181,0.25)]'
                        : 'border border-[#E1EFF4] bg-[#FFFFFF] text-[#5A6B7C] hover:border-[#82C0CC] hover:text-[#358399]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        <div className="medical-card mt-8 divide-y divide-[#E1EFF4] overflow-hidden">
          {visibleDoctors.map((doc) => (
            <div
              key={doc.id}
              className="grid grid-cols-1 gap-3 px-6 py-5 transition-colors hover:bg-[#F0F7FA] md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-4">
                <p className="font-display text-xl font-semibold text-[#1A2530]">
                  {doc.name}
                </p>
              </div>
              <div className="md:col-span-3">
                <p className="text-sm font-medium text-[#489FB5]">
                  {doc.role}
                </p>
              </div>
              <div className="md:col-span-3">
                <p className="text-sm text-[#5A6B7C]">{doc.qualifications}</p>
              </div>
              <div className="md:col-span-2 md:text-right">
                {doc.confirmationPending ? (
                  <span className="text-xs font-medium text-[#82C0CC]">Pending review</span>
                ) : (
                  <a
                    href="#appointment"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('appointment');
                    }}
                    className="text-sm font-semibold text-[#489FB5] transition-colors hover:text-[#358399]"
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
