import { DoctorRecord } from '../data/hospital';

interface DoctorPortraitProps {
  doctor: DoctorRecord;
}

export function DoctorPortrait({ doctor }: DoctorPortraitProps) {
  const strokeColor =
    doctor.tone === 'teal'
      ? '#489FB5'
      : doctor.tone === 'violet'
        ? '#358399'
        : '#82C0CC';

  const radialTint =
    doctor.tone === 'teal'
      ? 'rgba(196, 228, 236, 0.8)'
      : doctor.tone === 'violet'
        ? 'rgba(130, 192, 204, 0.35)'
        : 'rgba(225, 239, 244, 0.9)';

  return (
    <div
      className="relative flex h-44 w-full items-center justify-center overflow-hidden border-b border-[#E1EFF4] bg-[#E8F4F8]"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 42%, ${radialTint}, transparent 70%)`,
      }}
    >
      <svg
        viewBox="0 0 320 180"
        className="absolute inset-0 h-full w-full opacity-65"
        aria-hidden="true"
      >
        <circle
          cx="160"
          cy="90"
          r="56"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.32"
          strokeWidth="1"
        />
        <circle
          cx="160"
          cy="90"
          r="78"
          fill="none"
          stroke="#82C0CC"
          strokeOpacity="0.35"
          strokeWidth="0.9"
          strokeDasharray="3 5"
        />
        <path
          d="M 0 118 L 112 118 L 126 118 L 136 96 L 146 132 L 158 72 L 170 124 L 182 118 L 210 118 L 320 118"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <span className="inline-flex h-20 w-20 items-center justify-center rounded-full border border-[#FFFFFF] bg-[rgba(255,255,255,0.82)] font-display text-3xl font-semibold tracking-tight text-[#1A2530] shadow-[0_6px_18px_rgba(26,37,48,0.06)] backdrop-blur-sm">
          {doctor.initials}
        </span>
        {doctor.confirmationPending ? (
          <span className="rounded-full bg-[#FFFFFF]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#358399]">
            Pending confirmation
          </span>
        ) : null}
      </div>
    </div>
  );
}
