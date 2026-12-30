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
      className={`border border-[rgba(255,255,255,0.3)] bg-[#1b1b1e] ${
        compact ? 'mt-6 p-6 sm:p-7' : 'mt-12 p-6 sm:p-8'
      }`}
    >
      <div
        className={`flex flex-col justify-between gap-6 ${
          compact ? '' : 'md:flex-row md:items-start'
        }`}
      >
        <div className={compact ? '' : 'max-w-xl'}>
          <div className="flex items-center gap-2.5 text-[#B7838B]">
            {bundle.status === 'unavailable' ? (
              <Globe className="h-4 w-4 shrink-0" />
            ) : (
              <PackageCheck className="h-4 w-4 shrink-0" />
            )}
            <span className="text-xs font-medium tracking-wide uppercase">
              Netlify Deployment Bundle
            </span>
          </div>

          <h2 className="mt-2.5 font-display text-2xl font-medium text-[#FFFFFF]">
            {bundle.status === 'unavailable'
              ? 'Static bundle active'
              : 'Download ready-to-upload ZIP'}
          </h2>

          {bundle.status === 'unavailable' ? (
            <p className="mt-2 text-sm leading-relaxed text-[#B0B2B4]">
              This website is already running as a live static build. Download archives are excluded from deployed builds to keep patient loading fast.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-[#B0B2B4]">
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
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2.5 whitespace-nowrap border border-[#B7838B] bg-[#B7838B] px-6 py-3 text-sm font-semibold text-[#141416] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#C998A0]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>Download Netlify ZIP</span>
            </a>
            <p className="text-xs tabular-nums text-[#B0B2B4]">
              {DOWNLOAD_FILENAME}
              {bundle.sizeLabel ? ` — ${bundle.sizeLabel}` : ''}
            </p>
          </div>
        ) : bundle.status === 'checking' ? (
          <p className="text-xs text-[#B0B2B4]">Checking archive...</p>
        ) : null}
      </div>

      {downloaded ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 border border-[#B7838B]/45 bg-[#141416] px-4 py-3 text-xs leading-relaxed text-[#F5E6E8]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B7838B]" />
          <p>
            Download started. Keep the file zipped—do not extract it—and select it directly inside Netlify Drop from your phone browser.
          </p>
        </div>
      ) : null}

      {bundle.status === 'ready' ? (
        <ol
          className={`mt-6 grid gap-4 border-t border-[rgba(255,255,255,0.2)] pt-5 text-xs leading-relaxed text-[#D0D2D5] ${
            compact ? '' : 'sm:grid-cols-3'
          }`}
        >
          <li className="flex gap-3">
            <span className="font-mono text-[#B7838B]">01</span>
            <span>Tap Download Netlify ZIP above to save the archive to your phone Files or Downloads.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-[#B7838B]">02</span>
            <span>Open app.netlify.com/drop in your phone browser and sign in to your Netlify account.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-[#B7838B]">03</span>
            <span>Choose the saved ZIP file (without unzipping) to publish your free live website link.</span>
          </li>
        </ol>
      ) : null}
    </section>
  );
}
