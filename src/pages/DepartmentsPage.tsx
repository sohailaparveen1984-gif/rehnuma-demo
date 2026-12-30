import { useState } from 'react';
import { LiquidText } from '../components/LiquidText';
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
        <div className="flex flex-col justify-between gap-6 border-b border-[rgba(255,255,255,0.3)] pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#B7838B]">Clinical services</p>
            <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-[#FFFFFF] sm:text-5xl">
              <LiquidText
                text="Departments & Treatments"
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
                  className={`whitespace-nowrap border px-3.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#B7838B] bg-[#B7838B] text-[#141416]'
                      : 'border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] text-[#B0B2B4] hover:border-[#B7838B] hover:text-[#FFFFFF]'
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
        {filtered.map((dept, index) => (
          <ScrollReveal
            key={dept.id}
            direction={index % 2 === 0 ? 'left' : 'right'}
            delayMs={(index % 4) * 60}
            className={dept.image && selectedGroup === 'all' && index === 0 ? 'md:col-span-2' : ''}
          >
            <TiltCard
              maxTilt={5}
              className="h-full border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] hover:border-[#B7838B] hover:bg-[#222226]"
            >
              <div
                className={`flex h-full flex-col ${
                  dept.image && selectedGroup === 'all' && index === 0
                    ? 'lg:grid lg:grid-cols-12'
                    : ''
                }`}
              >
                {dept.image ? (
                  <div
                    className={`overflow-hidden border-b border-[rgba(255,255,255,0.25)] bg-[#141416] ${
                      selectedGroup === 'all' && index === 0
                        ? 'lg:col-span-6 lg:border-b-0 lg:border-r'
                        : ''
                    }`}
                  >
                    <SafeImage
                      src={dept.image}
                      alt={`${dept.name} clinical suite at Rehnuma Cosmos Hospital`}
                      label={dept.name}
                      className={`w-full object-cover ${
                        selectedGroup === 'all' && index === 0
                          ? 'h-64 lg:h-full'
                          : 'h-52'
                      }`}
                    />
                  </div>
                ) : null}

                <div
                  className={`flex flex-1 flex-col justify-between p-7 ${
                    dept.image && selectedGroup === 'all' && index === 0
                      ? 'lg:col-span-6 lg:p-9'
                      : ''
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-medium tabular-nums ${
                        index % 2 === 0 ? 'text-[#B7838B]' : 'text-[#B7838B]'
                      }`}
                    >
                      Department {dept.number}
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-medium text-[#FFFFFF] sm:text-[1.7rem]">
                      <LiquidText
                        text={dept.name}
                        color="#FFFFFF"
                        highlight="#F5E6E8"
                        accentColor="#B7838B"
                        viscosity={0.54}
                        trailLength={5}
                        compact
                        textClassName="font-display font-medium"
                      />
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
                      {dept.summary}
                    </p>

                    <ul className="mt-6 grid grid-cols-1 gap-2 border-t border-[rgba(255,255,255,0.2)] pt-5 text-sm text-[#FFFFFF]/88 sm:grid-cols-2">
                      {dept.scope.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 h-1 w-1 shrink-0 bg-[#B7838B]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 pt-2">
                    <a
                      href="#appointment"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('appointment', dept.name);
                      }}
                      className="inline-block border-b border-[rgba(255,255,255,0.3)] pb-0.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#B7838B] hover:text-[#B7838B]"
                    >
                      Book for {dept.name}
                    </a>
                  </div>
                </div>
              </div>
            </TiltCard>
          </ScrollReveal>
        ))}
      </div>
    </div>
  );
}
