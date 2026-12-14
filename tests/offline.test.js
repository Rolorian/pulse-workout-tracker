// Offline checks: after one visit the service worker serves the whole app with no network,
// saves made offline survive a reload, and a missing file is never answered with the HTML page.
const { chromium } = require('playwright');
const URL = process.env.PULSE_URL || 'http://localhost:8782';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }); const page = await ctx.newPage();
  const errs = [], fails = []; const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' · ' + JSON.stringify(extra) : '')); if (!cond) fails.push(name); };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/i.test(m.text())) errs.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => { window.__PULSE_TEST = true; try { localStorage.setItem('pulse-mode-v1', 'classic'); } catch (e) { /* about:blank */ } /* these suites test Classic */ window.__PULSE_TEST_NOPOPUP = true; });
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });
  const sw = await page.evaluate(async () => { if (!navigator.serviceWorker) return 'none'; const r = await navigator.serviceWorker.ready; const w = r.active; if (w && w.state !== 'activated') await new Promise((res) => { w.addEventListener('statechange', () => w.state === 'activated' && res()); setTimeout(res, 5000); }); return w ? w.state : 'no-active'; });
  ok('service worker installs and activates', sw === 'activated', sw);
  // wait for the precache to finish (install resolves only after addAll)
  const cached = await page.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys.find((k) => /^pulse-v/.test(k))); return { key: keys.join(','), n: (await c.keys()).length }; });
  ok('the app shell is precached', cached.n > 40, cached);

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
  const off = await page.evaluate(() => ({ app: typeof render === 'function' && typeof G === 'object', nav: !!document.getElementById('navbar'), online: navigator.onLine }));
  ok('the app boots with no network', off.app && off.nav && off.online === false, off);

  // log a workout offline through the real form, reload offline, it is still there
  await page.evaluate(() => { openAdd(); selectEx('Squats', 'reps'); document.getElementById('amount').value = '21'; saveWorkout(); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1000);
  const kept = await page.evaluate(() => workouts.some((w) => w.exercise === 'Squats' && w.amount === 21 && w.date === todayKey()));
  ok('a workout logged offline survives a reload', kept);

  // a script that is not cached must fail cleanly, not come back as index.html
  const miss = await page.evaluate(async () => { try { const r = await fetch('./no-such-file.js?x=' + Date.now()); const t = await r.text(); return { status: r.status, html: /<!DOCTYPE html>/i.test(t) }; } catch (e) { return { failed: true }; } });
  ok('an uncached script offline is not answered with the HTML page', miss.failed || !miss.html, miss);
  // but opening any page path offline still shows the app
  const nav = await ctx.newPage(); await nav.goto(URL + '/?from=homescreen', { waitUntil: 'load' }).catch(() => {}); await nav.waitForTimeout(800);
  ok('opening the app offline from a home-screen link works', await nav.evaluate(() => typeof render === 'function').catch(() => false));
  await ctx.setOffline(false);

  ok('no console errors', errs.length === 0, errs.slice(0, 5));
  await b.close(); console.log(fails.length ? '\n' + fails.length + ' FAILED' : '\nALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
