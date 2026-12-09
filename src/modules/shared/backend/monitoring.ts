/*
 * Error monitoring. Every error is logged as one JSON line (visible in Vercel → Logs).
 * Set ERROR_WEBHOOK_URL (Slack or Discord incoming webhook) to also get a message per error.
 * Never include cookies, headers or form data: reports may contain personal data otherwise.
 */

export interface ErrorReport {
  source: 'server' | 'client';
  message: string;
  digest?: string;
  path?: string;
  stack?: string;
  extra?: Record<string, string | number | undefined>;
}

const recent = new Map<string, number>();

export async function reportError(report: ErrorReport) {
  const entry = { level: 'error', time: new Date().toISOString(), ...report, message: report.message.slice(0, 500), stack: report.stack?.slice(0, 2000) };
  console.error(JSON.stringify(entry));

  const webhook = process.env.ERROR_WEBHOOK_URL;
  const sentry = parseSentryDsn(process.env.SENTRY_DSN);
  if (!webhook && !sentry) return;

  // One notification per distinct error per 10 minutes, so a broken page doesn't flood the channel
  const key = `${report.source}:${report.message}:${report.path}`;
  const last = recent.get(key) ?? 0;
  if (Date.now() - last < 10 * 60_000) return;
  recent.set(key, Date.now());
  if (recent.size > 500) recent.delete(recent.keys().next().value!);

  if (sentry) await sendToSentry(sentry, entry);
  if (webhook) await sendToWebhook(webhook, report, entry.message);
}

interface SentryTarget {
  url: string;
}

// DSN looks like https://<key>@<host>/<projectId>; only https is accepted
function parseSentryDsn(dsn: string | undefined): SentryTarget | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, '');
    if (u.protocol !== 'https:' || !u.username || !/^\d+$/.test(projectId)) return null;
    return { url: `https://${u.host}/api/${projectId}/store/?sentry_key=${encodeURIComponent(u.username)}&sentry_version=7` };
  } catch {
    return null;
  }
}

async function sendToSentry(target: SentryTarget, entry: { source: string; message: string; stack?: string; path?: string; digest?: string; time: string }) {
  // Query strings can hold tokens, so only the path is sent
  const path = entry.path?.split('?')[0];
  const body = {
    message: entry.message,
    level: 'error',
    platform: 'javascript',
    timestamp: entry.time,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    tags: { source: entry.source, ...(path ? { path } : {}), ...(entry.digest ? { digest: entry.digest } : {}) },
    ...(entry.stack ? { extra: { stack: entry.stack.split('?')[0] } } : {}),
  };
  try {
    await fetch(target.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(3000) });
  } catch {
    // monitoring must never break the request
  }
}

async function sendToWebhook(webhook: string, report: ErrorReport, message: string) {
  // Only send to an https:// endpoint to prevent SSRF via a misconfigured env var.
  try {
    if (new URL(webhook).protocol !== 'https:') return;
  } catch {
    return;
  }
  // Client reports are unauthenticated, so the text must not be able to ping a channel (@everyone, <!channel>, <@user>)
  const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/@/g, '@\u200b');
  const text = ` OYUN ${report.source} error${report.path ? ` on ${safe(report.path)}` : ''}: ${safe(message)}${report.digest ? ` (digest ${safe(report.digest)})` : ''}`;
  try {
    await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, content: text, allowed_mentions: { parse: [] } }), // Slack uses text, Discord uses content
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // monitoring must never break the request
  }
}
