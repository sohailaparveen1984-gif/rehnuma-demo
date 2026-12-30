import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outZip = path.join(rootDir, 'public', 'rehnuma-cosmos-netlify.zip');

// 1. Build fresh production output
execFileSync('npm', ['run', 'build'], {
  cwd: rootDir,
  stdio: 'inherit',
});

// 2. Ensure no .zip archive ever remains inside dist/ (prevents recursive bundling & bloated live deploys)
const stripZips = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      stripZips(full);
    } else if (entry.name.toLowerCase().endsWith('.zip')) {
      fs.unlinkSync(full);
    }
  }
};
stripZips(distDir);

// 3. Ensure Netlify Drop SPA fallback & headers sit directly at the root of the static bundle
fs.writeFileSync(path.join(distDir, '_redirects'), '/* /index.html 200\n', 'utf8');

const dropToml = `[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/src/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
    Strict-Transport-Security = "max-age=63072000; includeSubDomains; preload"
    Content-Security-Policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
`;
fs.writeFileSync(path.join(distDir, 'netlify.toml'), dropToml, 'utf8');

// 4. Zip flat contents of dist/ (index.html at ZIP root) using python3 zipfile
fs.mkdirSync(path.dirname(outZip), { recursive: true });
if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

const pyScript = `
import os, sys, zipfile
dist_dir, out_zip = sys.argv[1], sys.argv[2]
count = 0
with zipfile.ZipFile(out_zip, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    for root, dirs, files in os.walk(dist_dir):
        dirs.sort()
        for name in sorted(files):
            if name.lower().endswith('.zip'):
                continue
            full = os.path.join(root, name)
            rel = os.path.relpath(full, dist_dir)
            zf.write(full, rel)
            count += 1
with zipfile.ZipFile(out_zip, 'r') as zf:
    bad = zf.testzip()
    if bad is not None:
        raise RuntimeError(f"Corrupt ZIP entry: {bad}")
    names = zf.namelist()
    assert 'index.html' in names, 'Missing root index.html in ZIP'
    assert '_redirects' in names, 'Missing root _redirects in ZIP'
    assert 'netlify.toml' in names, 'Missing root netlify.toml in ZIP'
    assert not any(n.lower().endswith('.zip') for n in names), 'Nested ZIP detected'
size_bytes = os.path.getsize(out_zip)
print(f"OK: Packaged {count} files ({size_bytes / 1024:.1f} KB) -> {out_zip}")
`;

execFileSync('python3', ['-c', pyScript, distDir, outZip], {
  cwd: rootDir,
  stdio: 'inherit',
});
