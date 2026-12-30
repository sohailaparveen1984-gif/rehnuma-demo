import { type ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { AlertTriangle, RotateCcw } from 'lucide-react';

function SectionFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <div
      role="alert"
      className="mx-auto my-10 max-w-2xl border border-[#B7838B]/50 bg-[#1b1b1e] p-7 text-center"
    >
      <AlertTriangle className="mx-auto h-6 w-6 text-[#B7838B]" />
      <h2 className="mt-3 font-display text-2xl font-medium text-[#FFFFFF]">
        This section encountered an issue
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#B0B2B4]">
        The rest of the website is still available. Try reloading this section below or call our 24x7 desk for immediate assistance.
      </p>
      <button
        type="button"
        onClick={resetErrorBoundary}
        className="mt-5 inline-flex min-h-[42px] items-center gap-2 border border-[#B7838B] bg-[#B7838B] px-5 py-2 text-sm font-semibold text-[#141416] transition-colors hover:bg-[#C998A0]"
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
      className="flex min-h-screen items-center justify-center bg-[#141416] px-5 text-[#FFFFFF]"
    >
      <div className="max-w-md border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] p-8 text-center">
        <AlertTriangle className="mx-auto h-7 w-7 text-[#B7838B]" />
        <h1 className="mt-4 font-display text-3xl font-medium">
          Rehnuma Cosmos Hospital
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#B0B2B4]">
          Something interrupted the page display. Your device is safe—tap below to reload cleanly, or call +91 94576 05483 for 24x7 care.
        </p>
        <button
          type="button"
          onClick={resetErrorBoundary}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 border border-[#B7838B] bg-[#B7838B] px-6 py-2.5 text-sm font-semibold text-[#141416] transition-colors hover:bg-[#C998A0]"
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
