// Lighthouse gate (launch checklist: score >= 90 on home, arenas list and a turf page).
// Usage: node scripts/lighthouse-check.mjs [baseUrl]   (default http://localhost:3000, run against `next start`)
// Env: LH_MIN (default 0.9) minimum score for every category; LH_MIN_PERFORMANCE, LH_MIN_ACCESSIBILITY,
// LH_MIN_BEST_PRACTICES, LH_MIN_SEO override it per category; LH_VERSION pins the Lighthouse CLI;
// LH_OUT_DIR keeps the full JSON report of every page in that folder.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const defaultMin = Number(process.env.LH_MIN ?? 0.9);
const version = process.env.LH_VERSION ?? '12.8.2';
const PAGES = ['/', '/arenas', '/arenas/perfect-pass-kodialbail'];
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const minFor = (c, path) => path === '/' && c === 'performance' ? Number(process.env.LH_MIN_HOME_PERFORMANCE ?? 0.9) : Number(process.env[`LH_MIN_${c.replace(/-/g, '_').toUpperCase()}`] ?? defaultMin);

// LH_OUT_DIR keeps the full Lighthouse JSON per page (CI uploads it as an artifact); otherwise a throwaway folder
const keepDir = process.env.LH_OUT_DIR;
if (keepDir) mkdirSync(keepDir, { recursive: true });
const dir = keepDir ?? mkdtempSync(join(tmpdir(), 'lh-'));
let failed = false;
try {
  // Warm every page first so the first Lighthouse run does not measure a cold server
  // Also warm the /_next/image variants a phone requests: in production they come from a warm CDN cache,
  // but a cold `next start` fetches and encodes (AVIF is slow) each one while Lighthouse is measuring.
  const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0 Mobile Safari/537.36';
  const images = new Set();
  for (const path of PAGES) {
    const html = await fetch(`${base}${path}`, { headers: { 'user-agent': MOBILE_UA } }).then((r) => r.text()).catch(() => '');
    // srcset candidates are separated by ", " and a URL itself has no space; pull every /_next/image URL out
    for (const m of html.matchAll(/\/_next\/image\?[^"'\s,]+/g)) images.add(m[0].replace(/&amp;/g, '&'));
    if (!html) console.warn(`  warm-up: no HTML from ${base}${path}`);
  }
  const queue = [...images];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let u; (u = queue.pop()); )
        await fetch(`${base}${u}`, { headers: { accept: 'image/avif,image/webp,*/*', 'user-agent': MOBILE_UA } }).then((r) => r.arrayBuffer()).catch(() => {});
    })
  );
  for (const path of PAGES) {
    const out = join(dir, `${path.replace(/\W+/g, '_') || 'home'}.json`);
    // Chrome occasionally fails to start on a busy runner ("waiting for dynamic debugging port"): retry, a score is never retried
    for (let attempt = 1; ; attempt++) {
      try {
        execFileSync(
          'npx',
          [
            '--yes', `lighthouse@${version}`, `${base}${path}`,
            '--output=json', `--output-path=${out}`,
            `--only-categories=${CATEGORIES.join(',')}`,
            '--chrome-flags=--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage',
            '--quiet',
          ],
          { stdio: ['ignore', 'inherit', 'inherit'] }
        );
        break;
      } catch (err) {
        if (attempt >= 3) throw err;
        console.warn(`  Lighthouse run failed (attempt ${attempt}), retrying`);
      }
    }
    const { categories, audits } = JSON.parse(readFileSync(out, 'utf8'));
    // What to fix: metrics, the LCP element and every performance audit that did not pass
    const metric = (id) => audits[id]?.displayValue ?? 'n/a';
    console.log(`  LCP ${metric('largest-contentful-paint')} FCP ${metric('first-contentful-paint')} TBT ${metric('total-blocking-time')} CLS ${metric('cumulative-layout-shift')} SI ${metric('speed-index')}`);
    const lcpEl = audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet;
    if (lcpEl) console.log(`  LCP element: ${lcpEl.slice(0, 160)}`);
    const boot = audits['bootup-time']?.details?.items ?? [];
    // What is inside the heaviest script chunk (a name hash tells nothing)
    const top = boot.find((b) => /\.js(\?|$)/.test(String(b.url)) && b.scripting > 300);
    if (top) {
      const text = await fetch(top.url).then((r) => r.text()).catch(() => '');
      const marks = ['framer-motion', 'clerk', 'supabase', 'react-dom', 'qrcode', 'googletagmanager', 'vercel'].filter((m) => text.toLowerCase().includes(m));
      console.log(`  heaviest chunk ${String(top.url).split('/').pop()}: ${Math.round(text.length / 1024)} KiB, mentions: ${marks.join(', ') || 'none of the usual suspects'}`);
    }
    for (const b of boot.slice(0, 5)) console.log(`  script ${Math.round(b.total)} ms (scripting ${Math.round(b.scripting)} ms): ${String(b.url).slice(0, 100)}`);
    for (const ref of categories.performance?.auditRefs ?? []) {
      const a = audits[ref.id];
      if (!a || a.score === null || a.score >= 0.9 || ref.group === 'metrics') continue;
      const saved = a.details?.overallSavingsMs ? ` (saves ~${Math.round(a.details.overallSavingsMs)} ms)` : '';
      console.log(`  - ${a.title}${a.displayValue ? `: ${a.displayValue}` : ''}${saved}`);
      for (const item of (a.details?.items ?? []).slice(0, 4)) console.log(`      ${String(item.url ?? item.node?.snippet ?? item.label ?? '').slice(0, 140)}`);
    }
    const line = CATEGORIES.map((c) => `${c}=${Math.round((categories[c]?.score ?? 0) * 100)}`).join(' ');
    const bad = CATEGORIES.filter((c) => (categories[c]?.score ?? 0) < minFor(c, path));
    console.log(`${bad.length ? 'FAIL' : 'ok  '} ${path}  ${line}`);
    if (bad.length) failed = true;
  }
} finally {
  if (!keepDir) rmSync(dir, { recursive: true, force: true });
}
if (failed) {
  console.error(`Lighthouse: a score is below its minimum (${CATEGORIES.map((c) => `${c} ${Math.round(minFor(c) * 100)}`).join(', ')})`);
  process.exit(1);
}
