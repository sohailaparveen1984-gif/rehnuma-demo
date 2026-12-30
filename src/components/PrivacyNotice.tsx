import { ShieldCheck } from 'lucide-react';

interface PrivacyNoticeProps {
  compact?: boolean;
}

export function PrivacyNotice({ compact = false }: PrivacyNoticeProps) {
  if (compact) {
    return (
      <div className="flex items-start gap-2.5 border border-[rgba(255,255,255,0.18)] bg-[#141416]/75 px-4 py-3 text-xs leading-relaxed text-[#B0B2B4]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#B7838B]" />
        <p>
          <span className="font-medium text-[#FFFFFF]">Privacy &amp; Data Usage:</span>{' '}
          Details entered here are validated and sanitized strictly for hospital reception follow-up. Sensitive identifiers, emails, and passwords are automatically stripped from any server-side AI request. Avoid entering medical records or ID numbers online.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#B0B2B4]">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#B7838B]" />
      <p>
        Privacy notice: We only collect the minimum details needed for appointment or reception callbacks. Inputs are sanitized against script injection, and personal identifiers are stripped before any server-side AI processing.
      </p>
    </div>
  );
}
