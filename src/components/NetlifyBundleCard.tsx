import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Globe, PackageCheck } from 'lucide-react';

const BUNDLE_URL = '/rehnuma-cosmos-netlify.zip';
const DOWNLOAD_FILENAME = 'rehnuma-cosmos-hospital-netlify.zip';

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

type BundleState =
  | { status: 'checking' }
  | { status: 'ready'; sizeLabel: string | null }
  | { status: 'unavailable' };

interface NetlifyBundleCardProps {
  compact?: boolean;
}

export function NetlifyBundleCard({ compact = false }: NetlifyBundleCardProps) {
  const [bundle, setBundle] = useState<BundleState>({ status: 'checking' });
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    let active = true;
    const checkBundle = async () => {
      try {
        const res = await fetch(BUNDLE_URL, { method: 'HEAD', cache: 'no-store' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const rawLength = res.headers.get('content-length');
        const bytes = rawLength ? Number(rawLength) : NaN;
        const looksLikeZip =
          contentType.includes('zip') || contentType.includes('octet-stream');
        const validSize = Number.isNaN(bytes) || bytes > 1000;

        if (!active) return;
        if (res.ok && looksLikeZip && validSize) {
          setBundle({
            status: 'ready',
            sizeLabel: Number.isFinite(bytes) && bytes > 0 ? formatBytes(bytes) : null,
          });
        } else {
          setBundle({ status: 'unavailable' });
        }
      } catch {
        if (active) setBundle({ status: 'unavailable' });
      }
    };

    checkBundle();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label="Website deployment bundle"
      className={`medical-card ${
        compact ? 'mt-6 p-6 sm:p-7' : 'mt-12 p-6 sm:p-8'
      }`}
    >
      <div
        className={`flex flex-col justify-between gap-6 ${
          compact ? '' : 'md:flex-row md:items-start'
        }`}
      >
        <div className={compact ? '' : 'max-w-xl'}>
          <div className="flex items-center gap-2.5 text-[#489FB5]">
            {bundle.status === 'unavailable' ? (
              <Globe className="h-4 w-4 shrink-0" />
            ) : (
              <PackageCheck className="h-4 w-4 shrink-0" />
            )}
            <span className="text-xs font-semibold tracking-wide uppercase">
              Netlify Deployment Bundle
            </span>
          </div>

          <h2 className="mt-2.5 font-display text-2xl font-semibold text-[#1A2530]">
            {bundle.status === 'unavailable'
              ? 'Static bundle active'
              : 'Download ready-to-upload ZIP'}
          </h2>

          {bundle.status === 'unavailable' ? (
            <p className="mt-2 text-sm leading-relaxed text-[#5A6B7C]">
              This website is already running as a live static build. Download archives are excluded from deployed builds to keep patient loading fast.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-[#5A6B7C]">
              Pre-built with all pages, shaders, routing rules, and hospital images at the archive root so you can upload it directly to Netlify Drop from your phone without GitHub or a computer.
            </p>
          )}
        </div>

        {bundle.status === 'ready' ? (
          <div
            className={`flex flex-col items-stretch gap-2 ${
              compact ? '' : 'shrink-0 md:items-end'
            }`}
          >
            <a
              href={BUNDLE_URL}
              download={DOWNLOAD_FILENAME}
              onClick={() => setDownloaded(true)}
              data-testid="download-netlify-zip"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#489FB5] px-6 py-3 text-sm font-semibold text-[#FFFFFF] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#358399]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>Download Netlify ZIP</span>
            </a>
            <p className="text-xs tabular-nums text-[#5A6B7C]">
              {DOWNLOAD_FILENAME}
              {bundle.sizeLabel ? ` — ${bundle.sizeLabel}` : ''}
            </p>
          </div>
        ) : bundle.status === 'checking' ? (
          <p className="text-xs text-[#5A6B7C]">Checking archive...</p>
        ) : null}
      </div>

      {downloaded ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#C4E4EC] bg-[#E8F4F8] px-4 py-3 text-xs leading-relaxed text-[#1A2530]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#489FB5]" />
          <p>
            Download started. Keep the file zipped—do not extract it—and select it directly inside Netlify Drop from your phone browser.
          </p>
        </div>
      ) : null}

      {bundle.status === 'ready' ? (
        <ol
          className={`mt-6 grid gap-4 border-t border-[#E1EFF4] pt-5 text-xs leading-relaxed text-[#5A6B7C] ${
            compact ? '' : 'sm:grid-cols-3'
          }`}
        >
          <li className="flex gap-3">
            <span className="font-mono font-semibold text-[#489FB5]">01</span>
            <span>Tap Download Netlify ZIP above to save the archive to your phone Files or Downloads.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono font-semibold text-[#489FB5]">02</span>
            <span>Open app.netlify.com/drop in your phone browser and sign in to your Netlify account.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono font-semibold text-[#489FB5]">03</span>
            <span>Choose the saved ZIP file (without unzipping) to publish your free live website link.</span>
          </li>
        </ol>
      ) : null}
    </section>
  );
}
