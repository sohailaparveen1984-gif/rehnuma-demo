import { type ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { AlertTriangle, RotateCcw } from 'lucide-react';

function SectionFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <div
      role="alert"
      className="medical-card mx-auto my-10 max-w-2xl p-7 text-center"
    >
      <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#E8F4F8] text-[#489FB5]">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="mt-4 font-display text-2xl font-semibold text-[#1A2530]">
        This section encountered an issue
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#5A6B7C]">
        The rest of the website is still available. Try reloading this section below or call our 24x7 desk for immediate assistance.
      </p>
      <button
        type="button"
        onClick={resetErrorBoundary}
        className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#489FB5] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#358399]"
      >
        <RotateCcw className="h-4 w-4" />
        Try again
      </button>
    </div>
  );
}

function AppFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <div
      role="alert"
      className="flex min-h-screen items-center justify-center bg-[#F0F7FA] px-5 text-[#1A2530]"
    >
      <div className="medical-card max-w-md p-8 text-center">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F4F8] text-[#489FB5]">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-semibold text-[#1A2530]">
          Rehnuma Cosmos Hospital
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5A6B7C]">
          Something interrupted the page display. Your device is safe—tap below to reload cleanly, or call +91 94576 05483 for 24x7 care.
        </p>
        <button
          type="button"
          onClick={resetErrorBoundary}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#489FB5] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#358399]"
        >
          <RotateCcw className="h-4 w-4" />
          Reload view
        </button>
      </div>
    </div>
  );
}

export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary FallbackComponent={AppFallback} onReset={() => window.location.reload()}>
      {children}
    </ErrorBoundary>
  );
}

export function SectionErrorBoundary({
  children,
  resetKey,
}: {
  children: ReactNode;
  resetKey?: string;
}) {
  return (
    <ErrorBoundary
      FallbackComponent={SectionFallback}
      resetKeys={resetKey ? [resetKey] : undefined}
    >
      {children}
    </ErrorBoundary>
  );
}
