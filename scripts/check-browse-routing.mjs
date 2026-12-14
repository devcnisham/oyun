// Run against an isolated next start build. The browser uses a reserved test
// domain, with the production host forwarded to the loopback server only.
import { lookup } from 'node:dns/promises';
import assert from 'node:assert/strict';
import { chromium, devices, expect } from '@playwright/test';

const port = Number(process.argv[2] || 3000);
// Use a disposable key shared only with this local next start process.
const key = process.env.LAUNCH_PREVIEW_KEY;
assert.ok(key, 'Set a throwaway LAUNCH_PREVIEW_KEY on the local server and test');
const preview = await fetch(`http://localhost:${port}/?preview=${encodeURIComponent(key)}`, {
  headers: { 'x-forwarded-host': 'www.oyun.co.in' }, redirect: 'manual',
});
const token = preview.headers.get('set-cookie')?.match(/oyun_preview=([^;]+)/)?.[1];
assert.ok(token, 'Expected a team preview cookie');

const { family } = await lookup('localhost');
const loopback = family === 6 ? '[::1]' : '127.0.0.1';
const browser = await chromium.launch({
  args: [`--host-resolver-rules=MAP oyun.test ${loopback}`, '--no-proxy-server'],
});
try {
  for (const device of ['Desktop Chrome', 'Pixel 7']) {
    for (const [host, target] of [['oyun.test', '/arenas'], ['localhost', '/booking']]) {
      const baseURL = `http://${host}:${port}`;
      const context = await browser.newContext({ ...devices[device], baseURL });
      await context.route('**/*', route => {
        const request = route.request();
        if (new URL(request.url()).origin !== baseURL) return route.abort();
        return host === 'localhost' ? route.continue() : route.continue({
          headers: { ...request.headers(), 'x-forwarded-host': 'www.oyun.co.in' },
        });
      });
      // Scope the issued cookie to the HTTP test origin instead of the live domain.
      if (host === 'oyun.test') {
        await context.addCookies([{ name: 'oyun_preview', value: token, url: baseURL }]);
      }
      await context.addCookies([{ name: 'oyun_consent', value: 'essential', url: baseURL }]);
      for (const section of ['nav[aria-label="Landing navigation"]', '[aria-labelledby="landing-title"]']) {
        const page = await context.newPage();
        await page.goto('/');
        const link = page.locator(section).getByRole('link', { name: 'Browse', exact: true });
        await expect(link).toHaveAttribute('href', target);
        await link.click();
        await expect(page).toHaveURL(baseURL + target);
        if (target === '/arenas') {
          await expect(page.locator('a[href^="/arenas/"]').first()).toBeVisible();
        } else {
          await expect(page.locator('[aria-labelledby="featured-title"]')).toBeVisible();
        }
        assert.equal((await page.reload()).status(), 200);
        console.log(device, host, section, target, 'OK');
        await page.close();
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
