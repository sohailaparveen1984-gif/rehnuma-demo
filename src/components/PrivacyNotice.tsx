import { ShieldCheck } from 'lucide-react';

interface PrivacyNoticeProps {
  compact?: boolean;
}

export function PrivacyNotice({ compact = false }: PrivacyNoticeProps) {
  if (compact) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#E1EFF4] bg-[#F0F7FA] px-4 py-3 text-xs leading-relaxed text-[#5A6B7C]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#489FB5]" />
        <p>
          <span className="font-semibold text-[#1A2530]">Privacy &amp; Data Usage:</span>{' '}
          Details entered here are validated and sanitized strictly for hospital reception follow-up. Sensitive identifiers, emails, and passwords are automatically stripped from any server-side AI request. Avoid entering medical records or ID numbers online.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#5A6B7C]">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#489FB5]" />
      <p>
        Privacy notice: We only collect the minimum details needed for appointment or reception callbacks. Inputs are sanitized against script injection, and personal identifiers are stripped before any server-side AI processing.
      </p>
    </div>
  );
}
