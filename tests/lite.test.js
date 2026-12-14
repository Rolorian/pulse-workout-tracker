// Pulse Lite: Lite/Classic switching, switch backups and restore, ?classic, fallback to Classic, and the Lite screens.
const { chromium, devices } = require('playwright');
const URL = process.env.PULSE_URL || 'http://localhost:8782';
const GAME = /\/(rpg|loot|rivals|world|galaxy|village|herolife|pets|character|encounters|boot|fx|tower|future)\.js/;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { timezoneId: process.env.PULSE_TZ || undefined }));
  const errs = [], net = [], fails = [];
  const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' · ' + JSON.stringify(extra) : '')); if (!cond) fails.push(name); };
  const watch = (p) => {
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/i.test(m.text())) errs.push(m.text()); });
    p.on('request', (r) => { if (!r.url().startsWith(URL)) net.push(r.url()); }); p.on('dialog', (d) => { errs.push('dialog: ' + d.message()); d.accept(); });
  };
  const page = await ctx.newPage(); watch(page);
  await page.addInitScript(() => { window.__PULSE_TEST = true; window.__PULSE_TEST_NOPOPUP = true; });
  const at = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // --- Classic stays the default
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });
  await page.evaluate((days) => {
    localStorage.clear();
    const W = []; let id = 1;
    days.forEach((d, i) => { W.push({ id: id++, exercise: 'Press-ups', amount: 10 + i, sets: 3, unit: 'reps', date: d, time: '07:30' }); W.push({ id: id++, exercise: 'Squats', amount: 20, sets: 2, unit: 'reps', date: d, time: '07:40' }); });
    localStorage.setItem('pulse-workouts-v2', JSON.stringify(W));
  }, [at(3), at(2), at(1), at(0)]);
  await page.reload({ waitUntil: 'networkidle' });
  ok('Classic is the default', await page.evaluate(() => location.pathname.endsWith('/index.html') && typeof G.processNewWorkouts === 'function' && G.mode.get() === 'classic'));

  // --- switch Classic -> Lite from Settings: a dated backup is kept, Lite opens with the same workouts and no game code
  await Promise.all([page.waitForURL(/lite\.html/), page.evaluate(() => document.getElementById('toLiteBtn').click())]);
  await page.waitForFunction(() => window.__liteUp);
  const lite1 = await page.evaluate(() => ({ n: workouts.length, rows: document.querySelectorAll('#todayList li:not(.empty)').length, bak: G.mode.list().map((x) => x.why), toast: document.getElementById('toastMsg').textContent, streak: document.getElementById('streak').textContent, game: performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\.js$/.test(n)) }));
  ok('switching to Lite keeps a dated backup and says so', lite1.bak.length === 1 && lite1.bak[0] === 'classic → lite' && /backup saved/.test(lite1.toast), lite1);
  ok('Lite shows the same workouts (today and streak)', lite1.n === 8 && lite1.rows === 2 && /4/.test(lite1.streak), lite1);
  ok('Lite loads no game code', !lite1.game.some((n) => GAME.test(n)), lite1.game);

  // --- Lite is now what opens; ?classic forces Classic on either page
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });
  ok('opening the app goes to Lite once it is chosen', /lite\.html$/.test(page.url()), page.url());
  await page.goto(URL + '/index.html?classic', { waitUntil: 'networkidle' });
  ok('?classic opens Classic', await page.evaluate(() => location.pathname.endsWith('/index.html') && typeof G.processNewWorkouts === 'function'), page.url());
  await page.goto(URL + '/lite.html?classic', { waitUntil: 'networkidle' });
  ok('lite.html?classic opens Classic too', /index\.html\?classic$/.test(page.url()), page.url());
  ok('?classic does not change the saved choice', await page.evaluate(() => G.mode.get() === 'lite'));

  // --- delete with a 5-second Undo, no confirm popup
  await page.goto(URL + '/lite.html', { waitUntil: 'networkidle' }); await page.waitForFunction(() => window.__liteUp);
  await page.tap('#todayList .del');
  const del = await page.evaluate(() => ({ n: workouts.length, saved: JSON.parse(localStorage.getItem('pulse-workouts-v2')).length, toast: document.getElementById('toastMsg').textContent, undo: !document.getElementById('toastBtn').hidden }));
  await page.tap('#toastBtn');
  const undone = await page.evaluate(() => ({ n: workouts.length, saved: JSON.parse(localStorage.getItem('pulse-workouts-v2')).length }));
  ok('delete is instant with an Undo, and Undo puts it back', del.n === 7 && del.saved === 7 && del.undo && /Deleted/.test(del.toast) && undone.n === 8 && undone.saved === 8, { del, undone });

  // --- switch Lite -> Classic: a second backup; then restore it in one tap, and the same tap undoes the restore
  await page.tap('.bar button[data-tab="more"]');
  ok('More shows the newest switch backup', await page.evaluate(() => /classic → lite/.test(document.getElementById('bakSub').textContent) && !document.getElementById('bakRestore').disabled));
  await Promise.all([page.waitForURL(/index\.html/), page.tap('#toClassic')]);
  await page.waitForLoadState('networkidle');
  const cl = await page.evaluate(() => ({ mode: G.mode.get(), bak: G.mode.list().map((x) => x.why), sub: document.getElementById('switchBakSub').textContent, note: (document.getElementById('modeNote') || {}).textContent || '' }));
  ok('switching back to Classic keeps a second backup and says so', cl.mode === 'classic' && cl.bak.join() === 'lite → classic,classic → lite' && /lite → classic/.test(cl.sub) && /Classic/.test(cl.note), cl);
  await page.evaluate(() => { addWorkout({ exercise: 'Lunges', amount: 12, unit: 'reps' }); storeWorkouts(); });
  await Promise.all([page.waitForNavigation(), page.evaluate(() => document.getElementById('switchBakBtn').click())]);
  await page.waitForLoadState('networkidle');
  const r1 = await page.evaluate(() => ({ n: workouts.length, lunges: workouts.some((w) => w.exercise === 'Lunges'), mode: G.mode.get(), bak: G.mode.list().map((x) => x.why) }));
  ok('one tap restores the newest switch backup and keeps the current mode', r1.n === 8 && !r1.lunges && r1.mode === 'classic' && r1.bak[0] === 'before restore', r1);
  await Promise.all([page.waitForNavigation(), page.evaluate(() => document.getElementById('switchBakBtn').click())]);
  await page.waitForLoadState('networkidle');
  ok('tapping Restore again undoes the restore', await page.evaluate(() => workouts.length === 9 && workouts.some((w) => w.exercise === 'Lunges')));
  ok('switch backups are never exported in a full backup', await page.evaluate(() => !('pulse-switchbak-v1' in G.backup.snapshot().keys)));

  // --- Lite fails on start: Classic opens with a clear message and Lite is not retried in a loop
  const p2 = await ctx.newPage(); const errs2 = [];
  p2.on('pageerror', (e) => errs2.push(e.message));
  await p2.addInitScript(() => { window.__PULSE_TEST = true; window.__PULSE_TEST_NOPOPUP = true; if (location.pathname.endsWith('lite.html')) window.__PULSE_LITE_BREAK = true; });
  await p2.evaluate(() => 0); await page.evaluate(() => localStorage.setItem('pulse-mode-v1', 'lite'));
  await p2.goto(URL + '/index.html'); await p2.waitForURL(/index\.html\?classic/); await p2.waitForLoadState('networkidle'); await p2.waitForSelector('#modeNote');
  const fb = await p2.evaluate(() => ({ note: document.getElementById('modeNote').textContent, mode: G.mode.get(), classic: typeof G.processNewWorkouts === 'function', n: workouts.length }));
  ok('if Lite throws on start, Classic opens and says why', fb.classic && /couldn't start/.test(fb.note) && /told to fail/.test(fb.note) && fb.mode === 'classic' && fb.n === 9, fb);
  ok('the start-up error was the only error', errs2.length === 1 && /told to fail/.test(errs2[0]), errs2);
  await p2.close();
  const ctx3 = await b.newContext(Object.assign({}, devices['iPhone 13'], { serviceWorkers: 'block' })); const p3 = await ctx3.newPage(); // page.route can't see requests the service worker makes
  await p3.addInitScript(() => { window.__PULSE_TEST = true; window.__PULSE_TEST_NOPOPUP = true; });
  await p3.route('**/lite.js', (r) => r.fulfill({ status: 404, body: '' }));
  await p3.goto(URL + '/lite.html'); await p3.waitForURL(/index\.html\?classic/); await p3.waitForSelector('#modeNote');
  ok('if a Lite file is missing, Classic opens and names it', /lite\.js did not load/.test(await p3.textContent('#modeNote')));
  await ctx3.close();

  ok('no console errors', errs.length === 0, errs.slice(0, 5)); ok('no outside requests', net.length === 0, net.slice(0, 5));
  await b.close(); console.log(fails.length ? '\n' + fails.length + ' FAILED' : '\nALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
