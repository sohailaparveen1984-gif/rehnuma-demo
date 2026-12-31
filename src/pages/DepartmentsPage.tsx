import { useState } from 'react';
import { LiquidText } from '../components/LiquidText';
import { DepartmentIcon } from '../components/MedicalIcons';
import { SafeImage, ScrollReveal, TiltCard } from '../components/MotionPrimitives';
import { DEPARTMENTS, DepartmentRecord, RouteId } from '../data/hospital';

interface DepartmentsPageProps {
  onNavigate: (route: RouteId, department?: string) => void;
}

const GROUPS: { id: 'all' | DepartmentRecord['group']; label: string }[] = [
  { id: 'all', label: 'All Departments' },
  { id: 'urgent', label: 'Emergency & Respiratory' },
  { id: 'specialty', label: 'Specialty Clinics' },
  { id: 'support', label: 'Diagnostics & Pharmacy' },
];

export function DepartmentsPage({ onNavigate }: DepartmentsPageProps) {
  const [selectedGroup, setSelectedGroup] = useState<'all' | DepartmentRecord['group']>('all');

  const filtered =
    selectedGroup === 'all'
      ? DEPARTMENTS
      : DEPARTMENTS.filter((d) => d.group === selectedGroup);

  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <ScrollReveal direction="up">
        <div className="flex flex-col justify-between gap-6 border-b border-[#E1EFF4] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#489FB5]">Clinical services</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#1A2530] sm:text-5xl">
              <LiquidText
                text="Departments & Treatments"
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
              Eight coordinated departments covering emergency stabilization, maternity and women’s health, medicine, surgery, metabolic care, seasonal infections, and in-house diagnostics.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter departments"
            className="flex flex-wrap gap-2"
          >
            {GROUPS.map((group) => {
              const active = selectedGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedGroup(group.id)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#489FB5] text-[#FFFFFF] shadow-[0_4px_12px_rgba(72,159,181,0.25)]'
                      : 'border border-[#E1EFF4] bg-[#FFFFFF] text-[#5A6B7C] hover:border-[#82C0CC] hover:text-[#358399]'
                  }`}
                >
                  {group.label}
                </button>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
        {filtered.map((dept, index) => {
          const isFeatured = Boolean(dept.image && selectedGroup === 'all' && index === 0);
          return (
            <ScrollReveal
              key={dept.id}
              direction={index % 2 === 0 ? 'left' : 'right'}
              delayMs={(index % 4) * 60}
              className={isFeatured ? 'md:col-span-2' : ''}
            >
              <TiltCard
                maxTilt={4}
                className="h-full rounded-2xl border border-[#E1EFF4] bg-[#FFFFFF] shadow-[0_8px_24px_rgba(26,37,48,0.06)] hover:border-[#82C0CC] hover:shadow-[0_14px_34px_rgba(26,37,48,0.10)]"
              >
                <div
                  className={`flex h-full flex-col ${
                    isFeatured ? 'lg:grid lg:grid-cols-12' : ''
                  }`}
                >
                  {dept.image ? (
                    <div
                      className={`overflow-hidden border-b border-[#E1EFF4] bg-[#E8F4F8] ${
                        isFeatured ? 'lg:col-span-6 lg:border-b-0 lg:border-r' : ''
                      }`}
                    >
                      <SafeImage
                        src={dept.image}
                        alt={`${dept.name} clinical suite at Rehnuma Cosmos Hospital`}
                        label={dept.name}
                        className={`w-full object-cover ${
                          isFeatured ? 'h-64 lg:h-full' : 'h-52'
                        }`}
                      />
                    </div>
                  ) : null}

                  <div
                    className={`flex flex-1 flex-col justify-between p-7 ${
                      isFeatured ? 'lg:col-span-6 lg:p-9' : 'text-center'
                    }`}
                  >
                    <div className={isFeatured ? '' : 'flex flex-col items-center'}>
                      <div className={`flex items-center gap-3 ${isFeatured ? '' : 'flex-col'}`}>
                        <DepartmentIcon id={dept.id} size={isFeatured ? 'md' : 'md'} />
                        <p className="text-xs font-semibold tabular-nums text-[#82C0CC]">
                          Department {dept.number}
                        </p>
                      </div>
                      <h2 className="mt-3 font-display text-2xl font-semibold text-[#1A2530] sm:text-[1.7rem]">
                        <LiquidText
                          text={dept.name}
                          color="#1A2530"
                          highlight="#C4E4EC"
                          accentColor="#489FB5"
                          align={isFeatured ? 'left' : 'center'}
                          viscosity={0.54}
                          trailLength={5}
                          compact
                          textClassName="font-display font-semibold"
                        />
                      </h2>
                      <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
                        {dept.summary}
                      </p>

                      <ul
                        className={`mt-6 grid w-full grid-cols-1 gap-2 border-t border-[#E1EFF4] pt-5 text-left text-sm text-[#5A6B7C] sm:grid-cols-2`}
                      >
                        {dept.scope.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <span
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#489FB5]"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className={`mt-7 pt-2 ${isFeatured ? '' : 'flex justify-center'}`}>
                      <a
                        href="#appointment"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate('appointment', dept.name);
                        }}
                        className="inline-flex items-center justify-center rounded-full bg-[#489FB5] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#358399]"
                      >
                        Book for {dept.name}
                      </a>
                    </div>
                  </div>
                </div>
              </TiltCard>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
  );
}
