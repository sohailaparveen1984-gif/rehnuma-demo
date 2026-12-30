import { DoctorRecord } from '../data/hospital';

interface DoctorPortraitProps {
  doctor: DoctorRecord;
}

export function DoctorPortrait({ doctor }: DoctorPortraitProps) {
  const strokeColor =
    doctor.tone === 'teal'
      ? '#B7838B'
      : doctor.tone === 'violet'
        ? '#B7838B'
        : '#B0B2B4';

  const radialTint =
    doctor.tone === 'teal'
      ? 'rgba(183, 131, 139, 0.14)'
      : doctor.tone === 'violet'
        ? 'rgba(183, 131, 139, 0.24)'
        : 'rgba(176, 178, 180, 0.14)';

  return (
    <div
      className="relative flex h-44 w-full items-center justify-center overflow-hidden border-b border-[rgba(255,255,255,0.2)] bg-[#141416]"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 42%, ${radialTint}, transparent 68%)`,
      }}
    >
      <svg
        viewBox="0 0 320 180"
        className="absolute inset-0 h-full w-full opacity-50"
        aria-hidden="true"
      >
        <circle
          cx="160"
          cy="90"
          r="56"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.32"
          strokeWidth="0.9"
        />
        <circle
          cx="160"
          cy="90"
          r="78"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="0.8"
          strokeDasharray="3 5"
        />
        <path
          d="M 0 118 L 112 118 L 126 118 L 136 96 L 146 132 L 158 72 L 170 124 L 182 118 L 210 118 L 320 118"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.38"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <span className="font-display text-4xl font-medium tracking-tight text-[#FFFFFF]">
          {doctor.initials}
        </span>
        {doctor.confirmationPending ? (
          <span className="text-[11px] text-[#B7838B]">Pending confirmation</span>
        ) : null}
      </div>
    </div>
  );
}
