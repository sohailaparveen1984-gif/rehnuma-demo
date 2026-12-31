import {
  Accessibility,
  Activity,
  Ambulance,
  Baby,
  BedDouble,
  CreditCard,
  Droplets,
  FlaskConical,
  HeartPulse,
  Microscope,
  Pill,
  Scissors,
  Stethoscope,
  Wind,
} from 'lucide-react';

/**
 * Teal medical cross / plus mark used inside the floating navbar logo pill.
 */
export function MedicalCrossLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#489FB5] text-[#FFFFFF] shadow-[0_4px_12px_rgba(72,159,181,0.28)] ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[54%] w-[54%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="9.5" y="3.5" width="5" height="17" rx="2" fill="#FFFFFF" />
        <rect x="3.5" y="9.5" width="17" height="5" rx="2" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

/**
 * Duotone medical-teal (#489FB5 & #82C0CC) icon badge for department cards.
 */
export function DepartmentIcon({
  id,
  size = 'md',
}: {
  id: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const boxClass =
    size === 'lg'
      ? 'h-16 w-16 rounded-2xl'
      : size === 'sm'
        ? 'h-11 w-11 rounded-xl'
        : 'h-14 w-14 rounded-2xl';
  const iconClass =
    size === 'lg' ? 'h-8 w-8' : size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';

  const renderIcon = () => {
    switch (id) {
      case 'emergency-critical-care':
        return <Ambulance className={`${iconClass} text-[#489FB5]`} fill="#C4E4EC" strokeWidth={1.8} />;
      case 'maternity-gynaecology':
        return <Baby className={`${iconClass} text-[#489FB5]`} fill="#C4E4EC" strokeWidth={1.8} />;
      case 'general-medicine':
        return <Stethoscope className={`${iconClass} text-[#489FB5]`} strokeWidth={1.9} />;
      case 'surgery':
        return <Scissors className={`${iconClass} text-[#489FB5]`} strokeWidth={1.9} />;
      case 'diabetes-thyroid':
        return <Droplets className={`${iconClass} text-[#489FB5]`} fill="#C4E4EC" strokeWidth={1.8} />;
      case 'pathology-diagnostics':
        return <Microscope className={`${iconClass} text-[#489FB5]`} fill="#C4E4EC" strokeWidth={1.8} />;
      case 'pharmacy':
        return <Pill className={`${iconClass} text-[#489FB5]`} fill="#C4E4EC" strokeWidth={1.8} />;
      case 'respiratory-infectious':
        return <Wind className={`${iconClass} text-[#489FB5]`} strokeWidth={1.9} />;
      default:
        return <HeartPulse className={`${iconClass} text-[#489FB5]`} fill="#C4E4EC" strokeWidth={1.8} />;
    }
  };

  return (
    <div
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border border-[#C4E4EC] bg-[#E8F4F8] ${boxClass}`}
    >
      <div className="rounded-xl bg-[#C4E4EC]/55 p-1.5 ring-1 ring-[#82C0CC]/30">
        {renderIcon()}
      </div>
    </div>
  );
}

/**
 * Duotone medical-teal (#489FB5 & #82C0CC) icon badge for facility / service cards.
 */
export function FacilityIcon({ id }: { id: string }) {
  const renderIcon = () => {
    switch (id) {
      case 'emergency-24x7':
        return <HeartPulse className="h-6 w-6 text-[#489FB5]" fill="#C4E4EC" strokeWidth={1.8} />;
      case 'general-wards':
        return <BedDouble className="h-6 w-6 text-[#489FB5]" fill="#C4E4EC" strokeWidth={1.8} />;
      case 'pathology-lab':
        return <FlaskConical className="h-6 w-6 text-[#489FB5]" fill="#C4E4EC" strokeWidth={1.8} />;
      case 'pharmacy':
        return <Pill className="h-6 w-6 text-[#489FB5]" fill="#C4E4EC" strokeWidth={1.8} />;
      case 'ecg':
        return <Activity className="h-6 w-6 text-[#489FB5]" strokeWidth={2} />;
      case 'respiratory-support':
        return <Wind className="h-6 w-6 text-[#489FB5]" strokeWidth={1.9} />;
      case 'accessibility':
        return <Accessibility className="h-6 w-6 text-[#489FB5]" strokeWidth={1.9} />;
      case 'payments':
        return <CreditCard className="h-6 w-6 text-[#489FB5]" fill="#C4E4EC" strokeWidth={1.8} />;
      default:
        return <HeartPulse className="h-6 w-6 text-[#489FB5]" fill="#C4E4EC" strokeWidth={1.8} />;
    }
  };

  return (
    <div
      aria-hidden="true"
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C4E4EC] bg-[#E8F4F8] ring-1 ring-[#82C0CC]/25"
    >
      {renderIcon()}
    </div>
  );
}
