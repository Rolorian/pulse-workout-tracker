// Pulse Lite: Lite/Classic switching, switch backups and restore, ?classic, fallback to Classic, and the Lite screens.
const { chromium, devices } = require('playwright');
const URL = process.env.PULSE_URL || 'http://localhost:8782';
const GAME = /\/(rpg|loot|rivals|world|galaxy|village|herolife|pets|character|encounters|boot|fx|tower|future)\.js/;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { timezoneId: process.env.PULSE_TZ || undefined }));
  const errs = [], net = [], fails = [], dialogs = []; let dialogsOk = false; // Lite must not pop up dialogs, except where a test allows it
  const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' · ' + JSON.stringify(extra) : '')); if (!cond) fails.push(name); };
  const watch = (p) => {
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/i.test(m.text())) errs.push(m.text()); });
    p.on('request', (r) => { if (!r.url().startsWith(URL)) net.push(r.url()); }); p.on('dialog', (d) => { if (!dialogsOk) errs.push('dialog: ' + d.message()); dialogs.push(d.message()); d.accept(); });
  };
  const page = await ctx.newPage(); watch(page);
  await page.addInitScript(() => { window.__PULSE_TEST = true; window.__PULSE_TEST_NOPOPUP = true; });

  // --- Lite is the default: an existing install opens into Lite once, says so, and offers Classic; a Classic choice is kept
  await page.goto(URL + '/index.html?classic', { waitUntil: 'networkidle' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('pulse-workouts-v2', JSON.stringify([{ id: 1, exercise: 'Squats', amount: 20, sets: 1, unit: 'reps', date: '2025-01-01', time: '08:00' }])); });
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' }); await page.waitForFunction(() => window.__liteUp);
  const first = await page.evaluate(() => ({ url: location.pathname, mode: localStorage.getItem('pulse-mode-v1'), toast: document.getElementById('toastMsg').textContent, btn: document.getElementById('toastBtn').textContent }));
  ok('opening the app goes to Lite by default, with a one-time note and a Classic button', /lite\.html$/.test(first.url) && first.mode === 'lite' && /This is Pulse Lite/.test(first.toast) && first.btn === 'Classic', first);
  await page.reload({ waitUntil: 'networkidle' });
  ok('the note shows once', await page.evaluate(() => !document.getElementById('toast').classList.contains('show')));
  await page.evaluate(() => localStorage.setItem('pulse-mode-v1', 'classic'));
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });
  await page.evaluate((backs) => {
    localStorage.clear(); localStorage.setItem('pulse-mode-v1', 'classic'); const days = backs.map((b) => { const d = new Date(); d.setDate(d.getDate() - b); return dateKey(d); }); // the browser's own time zone
    const W = []; let id = 1;
    days.forEach((d, i) => { W.push({ id: id++, exercise: 'Press-ups', amount: 10 + i, sets: 3, unit: 'reps', date: d, time: '07:30' }); W.push({ id: id++, exercise: 'Squats', amount: 20, sets: 2, unit: 'reps', date: d, time: '07:40' }); });
    localStorage.setItem('pulse-workouts-v2', JSON.stringify(W));
  }, [3, 2, 1, 0]);
  await page.reload({ waitUntil: 'networkidle' });
  ok('a saved Classic choice opens Classic', await page.evaluate(() => location.pathname.endsWith('/index.html') && typeof G.processNewWorkouts === 'function' && G.mode.get() === 'classic'));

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

  // --- logging: smart chips know the weekday and hour, last session is prefilled and nudged up, 2 taps log a set
  await page.goto(URL + '/lite.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear(); const W = []; let id = 1; const now = new Date(); const hhmm = now.toTimeString().slice(0, 5);
    const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return dateKey(d); };
    [7, 14, 21].forEach((back) => W.push({ id: id++, exercise: 'Bench press', amount: 10, sets: 3, unit: 'reps', weight: 40, date: day(back), time: hhmm }));
    [1, 2, 3, 4, 5, 6, 8, 9, 10, 11].forEach((back) => W.push({ id: id++, exercise: 'Rows', amount: 10, sets: 3, unit: 'reps', weight: 50, date: day(back), time: String((now.getHours() + 6) % 24).padStart(2, '0') + ':00' }));
    W.push({ id: id++, exercise: 'Plank', amount: 45, sets: 1, unit: 'seconds', date: day(2), time: '06:00' });
    localStorage.setItem('pulse-workouts-v2', JSON.stringify(W));
  });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => window.__liteUp);
  const chips = await page.evaluate(() => ({ chips: [...document.querySelectorAll('#chips .chip:not(.more)')].map((c) => c.dataset.ex), on: document.querySelector('#chips [aria-pressed="true"]').dataset.ex, hint: document.getElementById('exHint').textContent, btn: document.getElementById('logBtn').textContent }));
  ok('the first chip is what you do on this weekday at this hour', chips.chips[0] === 'Bench press' && chips.on === 'Bench press' && chips.chips.includes('Rows') && chips.chips.includes('Plank'), chips);
  ok('last session is prefilled and reps nudged up by one', /Last: 3 × 10 · 40 kg/.test(chips.hint) && chips.btn === 'Log 3 × 11 · 40 kg', chips);
  await page.tap('[data-ex="Rows"]'); await page.tap('#logBtn'); // two taps
  const two = await page.evaluate(() => { const w = workouts[workouts.length - 1]; return { ex: w.exercise, a: w.amount, s: w.sets, kg: w.weight, via: w.via, date: w.date === todayKey(), saved: JSON.parse(localStorage.getItem('pulse-workouts-v2')).length, row: document.querySelector('#todayList li').textContent, toast: document.getElementById('toastMsg').textContent }; });
  ok('two taps log a set: chip, then Log', two.ex === 'Rows' && two.a === 11 && two.s === 3 && two.kg === 50 && two.via === 'lite' && two.date && two.saved === 15 && /Rows/.test(two.row) && /Logged Rows/.test(two.toast), two);
  ok('after a set, the same set is ready again (no nudge mid-session)', await page.evaluate(() => document.getElementById('logBtn').textContent === 'Log 3 × 11 · 50 kg' && /Same again/.test(document.getElementById('exHint').textContent)));
  const nud = await page.evaluate(() => [G.lite.nudge({ unit: 'reps', amount: 12, sets: 3, weight: 40 }), G.lite.nudge({ unit: 'reps', amount: 25, sets: 1 }), G.lite.nudge({ unit: 'seconds', amount: 45 }), G.lite.nudge({ unit: 'km', amount: 5 })]);
  ok('nudges: 12 reps moves the weight up, bodyweight +2, holds +5 s, distance stays', nud[0].weight === 42.5 && nud[0].amount === 8 && nud[1].amount === 27 && nud[2].amount === 50 && nud[3].amount === 5, nud);
  await page.tap('#toastBtn');
  ok('Undo removes the set just logged', await page.evaluate(() => workouts.length === 14 && JSON.parse(localStorage.getItem('pulse-workouts-v2')).length === 14 && !document.querySelector('#todayList li:not(.empty)')));

  // --- steppers and the bottom numpad: no phone keyboard; impossible numbers are refused
  await page.tap('[data-ex="Bench press"]'); await page.tap('[data-step="amount"][data-d="1"]');
  const st1 = await page.evaluate(() => G.lite.cur.amount);
  await page.tap('[data-pad="amount"]');
  for (const k of ['2', '0']) await page.tap(`#keys button:text-is("${k}")`);
  const padOpen = await page.evaluate(() => ({ shown: !document.getElementById('pad').hidden, val: document.getElementById('padVal').textContent, focus: document.activeElement.tagName, inputs: document.querySelectorAll('#pad input').length, kh: Math.min(...[...document.querySelectorAll('#keys button')].map((k) => k.getBoundingClientRect().height)) }));
  await page.tap('#padDone');
  await page.tap('[data-pad="weight"]'); for (const k of ['9', '9', '9']) await page.tap(`#keys button:text-is("${k}")`);
  const big = await page.evaluate(() => document.getElementById('padVal').textContent); await page.tap('#padDone');
  const st2 = await page.evaluate(() => ({ a: G.lite.cur.amount, kg: G.lite.cur.weight, pad: document.getElementById('pad').hidden }));
  ok('steppers step by one and the numpad types an exact number', st1 === 12 && padOpen.shown && padOpen.val === '20' && padOpen.inputs === 0 && padOpen.focus !== 'INPUT' && st2.a === 20 && st2.pad, { st1, padOpen, st2 });
  ok('the numpad refuses a weight over 500 kg', big === '99' && st2.kg === 99, { big, st2 });
  const stepSize = await page.evaluate(() => { const r = document.querySelector('[data-step="amount"]').getBoundingClientRect(); return { w: r.width, h: r.height }; }); stepSize.kh = padOpen.kh;
  ok('steppers and keys are thumb-sized (44 px or more)', stepSize.w >= 44 && stepSize.h >= 44 && stepSize.kh >= 44, stepSize);

  // --- a new best shows right on the card, not in a popup
  await page.tap('#logBtn');
  const pb = await page.evaluate(() => ({ note: document.getElementById('pbNote').hidden ? '' : document.getElementById('pbNote').textContent, row: document.querySelector('#todayList li').textContent }));
  ok('a personal best is called out inline', /Bench press: new best 20 reps \(was 10\)/.test(pb.note) && /PB/.test(pb.row), pb);

  // --- every exercise is one search away, and a new one can be added there
  await page.tap('#moreChip'); await page.fill('#pickQ', 'Sled push');
  await page.tap('[data-new="seconds"]');
  const cust = await page.evaluate(() => ({ cur: G.lite.cur.ex, unit: G.lite.cur.unit, saved: getCustoms().some((c) => c.name === 'Sled push' && c.unit === 'seconds'), sheet: document.getElementById('picker').hidden, lab: document.querySelector('.step .lab').textContent }));
  ok('a new exercise can be added from the picker', cust.cur === 'Sled push' && cust.unit === 'seconds' && cust.saved && cust.sheet && cust.lab === 'Seconds', cust);
  await page.tap('#moreChip'); await page.fill('#pickQ', 'pull');
  const found = await page.evaluate(() => [...document.querySelectorAll('#pickList [data-ex]')].map((b) => b.dataset.ex));
  await page.keyboard.press('Escape');
  ok('the picker searches every exercise; Escape closes it', found.includes('Pull-ups') && await page.evaluate(() => document.getElementById('picker').hidden), found);

  // --- session mode: each set is its own entry, the rest timer starts by itself, target sets move you to the next exercise
  await page.evaluate(() => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off; });
  const skip = (ms) => page.evaluate((ms) => { window.__off += ms; }, ms).then(() => page.waitForTimeout(350));
  await page.tap('.bar button[data-tab="more"]'); await page.tap('#restSeg [data-s="60"]'); await page.tap('.bar button[data-tab="today"]');
  await page.tap('[data-ex="Bench press"]'); await page.tap('#sessStart');
  const s0 = await page.evaluate(() => ({ live: !document.getElementById('live').hidden, btn: document.getElementById('logBtn').textContent, lab: [...document.querySelectorAll('.step .lab')].map((l) => l.textContent) }));
  await page.tap('#logBtn');
  const s1 = await page.evaluate(() => { const w = workouts[workouts.length - 1]; return { sets: w.sets, rest: document.getElementById('restLeft').textContent, shown: !document.getElementById('rest').hidden, btn: document.getElementById('logBtn').textContent, count: document.getElementById('sessSets').textContent }; });
  ok('a session logs one set at a time and counts toward the target', s0.live && /^Log set 1 of 3/.test(s0.btn) && s0.lab.includes('Target sets') && s1.sets === 1 && /^Log set 2 of 3/.test(s1.btn) && s1.count === '1 set', { s0, s1 });
  ok('the rest timer starts by itself at the chosen length', s1.shown && /Rest 1:00|Rest 0:59/.test(s1.rest), s1);
  await page.tap('#rest [data-rest="15"]'); const plus = await page.evaluate(() => document.getElementById('restLeft').textContent);
  await skip(76000);
  const rung = await page.evaluate(() => ({ text: document.getElementById('restLeft').textContent, done: document.getElementById('rest').classList.contains('done') }));
  await skip(5000);
  const gone = await page.evaluate(() => document.getElementById('rest').hidden);
  ok('+15 adds rest; at zero it says Go!, then clears', /1:1[45]/.test(plus) && rung.text === 'Go!' && rung.done && gone, { plus, rung, gone });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => window.__liteUp);
  ok('a running session survives a reload (or iOS closing the app)', await page.evaluate(() => !!G.lite.session && !document.getElementById('live').hidden && /1 set/.test(document.getElementById('sessSets').textContent)));
  await page.evaluate(() => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off; });
  await page.tap('#logBtn'); await page.tap('#rest [data-rest="skip"]'); await page.tap('#logBtn');
  const nx = await page.evaluate(() => ({ cur: G.lite.cur.ex, hint: document.getElementById('exHint').textContent, bench: workouts.filter((w) => w.exercise === 'Bench press' && w.id >= G.lite.session.start).length }));
  ok('after the target sets, the next exercise is picked for you', nx.bench === 3 && nx.cur !== 'Bench press' && /^Next up/.test(nx.hint), nx);
  await page.tap('#sessEnd');
  const end = await page.evaluate(() => ({ s: G.lite.session, toast: document.getElementById('toastMsg').textContent, btn: document.getElementById('toastBtn').textContent, quick: !document.getElementById('quick').hidden }));
  ok('End shows a summary with Resume, no popup', end.s === null && /Session done: .* · 3 sets/.test(end.toast) && end.btn === 'Resume' && end.quick, end);

  // --- hold timer for timed moves (plank): Start, Stop, the time is the amount
  await page.tap('[data-ex="Plank"]'); await page.tap('#holdBtn'); await skip(47000);
  const running = await page.evaluate(() => document.getElementById('holdBtn').textContent);
  await page.tap('#holdBtn');
  ok('the hold timer fills in the seconds held', /Stop · 0:4[78]/.test(running) && await page.evaluate(() => G.lite.cur.amount >= 47 && G.lite.cur.amount <= 48 && /^Log 4[78] seconds$/.test(document.getElementById('logBtn').textContent)), running);

  // --- circuits: Classic's circuit trainer, loaded only when opened
  const before = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => /circuit\.js/.test(r.name)));
  await page.tap('#circOpen'); await page.waitForSelector('#gSheet');
  const circ = await page.evaluate(() => new Promise((res) => {
    const n0 = workouts.length; Object.assign(G.circuitState().cfg, { rounds: 1, warm: false, cool: false, preset: 'quick' });
    G._circuit.start(); for (let i = 0; i < 40 && G._circuit.get(); i++) G._circuit.next();
    document.getElementById('cpSave').click();
    setTimeout(() => res({ added: workouts.length - n0, saved: JSON.parse(localStorage.getItem('pulse-workouts-v2')).length === workouts.length, rows: document.querySelectorAll('#todayList li').length, player: !!document.querySelector('#circuitPlayer:not([hidden])') && getComputedStyle(document.getElementById('circuitPlayer')).display !== 'none' }), 300);
  }));
  ok('circuit code is not loaded until Circuits is opened', !before);
  ok('a circuit runs and saves its moves into the shared log', circ.added >= 3 && circ.saved && circ.rows >= circ.added, circ);

  // --- history: by day, newest first, 30 days a page; tap to edit (numpad works there too) or delete, both with Undo
  await page.evaluate(() => { const W = []; let id = 1; for (let back = 70; back >= 1; back--) { const d = new Date(); d.setDate(d.getDate() - back); W.push({ id: id++, exercise: 'Squats', amount: 20, sets: 2, unit: 'reps', date: dateKey(d), time: '08:00' }); }
    localStorage.setItem('pulse-workouts-v2', JSON.stringify(W)); localStorage.setItem('pulse-restdays-v1', '[]'); });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => window.__liteUp);
  await page.tap('.bar button[data-tab="history"]');
  const h1 = await page.evaluate(() => ({ days: document.querySelectorAll('#histList .day').length, first: document.querySelector('#histList h3').textContent, more: (document.getElementById('histMore') || {}).textContent }));
  await page.tap('#histMore');
  const h2 = await page.evaluate(() => document.querySelectorAll('#histList .day').length);
  ok('History lists days newest first, 30 at a time, then older', h1.days === 30 && /Yesterday/.test(h1.first) && /40 more days/.test(h1.more) && h2 === 70, { h1, h2 });
  await page.tap('#histList [data-edit]'); await page.tap('#editSteps [data-step="amount"][data-d="1"]');
  await page.tap('#editSteps [data-pad="sets"]'); await page.tap('#keys button:text-is("4")');
  const padOverEdit = await page.evaluate(() => !document.getElementById('pad').hidden && !document.getElementById('edit').hidden);
  await page.tap('#padDone');
  const stillEdit = await page.evaluate(() => !document.getElementById('edit').hidden && /4/.test(document.querySelector('#editSteps [data-pad="sets"]').textContent));
  await page.tap('#editSave');
  const e1 = await page.evaluate(() => { const w = workouts.find((x) => x.id === 70); return { a: w.amount, s: w.sets, saved: JSON.parse(localStorage.getItem('pulse-workouts-v2')).find((x) => x.id === 70).sets, toast: document.getElementById('toastMsg').textContent }; });
  await page.tap('#toastBtn');
  const e2 = await page.evaluate(() => { const w = workouts.find((x) => x.id === 70); return { a: w.amount, s: w.sets }; });
  ok('editing an entry: steppers, numpad on top of the sheet, Save, Undo', padOverEdit && stillEdit && e1.a === 21 && e1.s === 4 && e1.saved === 4 && /Updated Squats/.test(e1.toast) && e2.a === 20 && e2.s === 2, { padOverEdit, stillEdit, e1, e2 });
  await page.tap('#histList [data-edit]'); await page.tap('#editDel');
  const d1 = await page.evaluate(() => workouts.length); await page.tap('#toastBtn'); const d2 = await page.evaluate(() => workouts.length);
  ok('delete from the edit sheet, with Undo', d1 === 69 && d2 === 70, { d1, d2 });

  // --- stats
  await page.tap('.bar button[data-tab="stats"]');
  const st = await page.evaluate(() => ({ text: document.getElementById('statsBody').textContent, bars: document.querySelectorAll('.weeks div').length, best: G.lite.bestStreak() }));
  ok('Stats shows this week, 12 weeks of bars and the streaks', /This week/i.test(st.text) && st.bars === 12 && st.best === 70 && /70days best/.test(st.text) && /70days now/.test(st.text), { best: st.best, bars: st.bars });

  // --- backups: export the full backup, import it back (the one place a confirm is right: it replaces everything)
  await page.tap('.bar button[data-tab="more"]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.tap('#expFull')]);
  const file = await dl.path(); const body = JSON.parse(require('fs').readFileSync(file, 'utf8'));
  ok('Export saves a full backup and notes when', body.kind === 'full-backup' && JSON.parse(body.keys['pulse-workouts-v2']).length === 70 && await page.evaluate(() => /Last export: today/.test(document.getElementById('bakNote').textContent)), dl.suggestedFilename());
  await page.evaluate(() => { workouts.length = 3; storeWorkouts(); });
  dialogsOk = true;
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.tap('#impBtn')]);
  await Promise.all([page.waitForNavigation(), fc.setFiles(file)]); await page.waitForFunction(() => window.__liteUp);
  dialogsOk = false; const importDialogs = dialogs.splice(0);
  ok('Import puts the backup back after asking once', await page.evaluate(() => workouts.length === 70 && /lite\.html/.test(location.pathname)) && importDialogs.some((m) => /Restore full backup/.test(m)), importDialogs);

  // --- the game stays out of Lite: no link unless you turn it on
  const g0 = await page.evaluate(() => document.getElementById('gameLink').hidden);
  await page.tap('.bar button[data-tab="more"]'); await page.tap('#tgGame');
  const g1 = await page.evaluate(() => ({ hidden: document.getElementById('gameLink').hidden, href: document.getElementById('gameLink').getAttribute('href') }));
  await page.tap('#tgGame');
  ok('the game link is off by default and opens Classic when turned on', g0 && !g1.hidden && g1.href === 'index.html?classic', g1);

  // --- a Lite set is paid once when Classic next runs, and never again
  await page.tap('.bar button[data-tab="today"]'); await page.tap('[data-ex="Squats"]'); await page.tap('#logBtn');
  const liteId = await page.evaluate(() => workouts[workouts.length - 1].id);
  await page.goto(URL + '/index.html?classic', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  const paid = await page.evaluate((id) => { let n = 0; G.on('workout', () => n++); const seen = G.state().seen.includes(id); G.processNewWorkouts(); return { seen, again: n, has: workouts.some((w) => w.id === id && w.via === 'lite') }; }, liteId);
  ok('Classic pays the Lite set on its next start, and not twice', paid.seen && paid.again === 0 && paid.has, paid);

  // --- start-up speed with 6,000 workouts, and how much less Lite loads than Classic
  await page.evaluate(() => { const W = []; for (let i = 0; i < 6000; i++) { const d = new Date(); d.setDate(d.getDate() - Math.floor(i * 900 / 6000)); const e = EXERCISES[i % EXERCISES.length]; W.push({ id: i + 1, exercise: e.name, amount: 10, sets: 3, unit: e.unit, date: dateKey(d), time: '18:00' }); } localStorage.setItem('pulse-workouts-v2', JSON.stringify(W)); });
  const ready = [];
  for (let i = 0; i < 3; i++) { await page.goto(URL + '/lite.html', { waitUntil: 'load' }); await page.waitForFunction(() => window.__liteUp); ready.push(await page.evaluate(() => Math.round(performance.now()))); }
  const budget = 2 * (Number(process.env.PULSE_PERF_BUDGET_MS) || 200);
  ok('Lite is ready in under ' + budget + ' ms with 6,000 workouts', Math.min(...ready) < budget, ready);
  const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
  const weight = (f) => { const h = fs.readFileSync(path.join(root, f), 'utf8'); return [...h.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].reduce((a, m) => a + fs.statSync(path.join(root, m[1])).size, h.length); };
  const kb = { lite: Math.round(weight('lite.html') / 1024), classic: Math.round(weight('index.html') / 1024) };
  ok('Lite loads under a tenth of what Classic does', kb.lite * 10 < kb.classic, kb);

  // --- entry is clean: no dialogs, no sheets, no toast, no game; four tabs; nothing wider than the phone; thumb-sized controls
  const clean = await page.evaluate(() => {
    const vis = (el) => !!el && !el.hidden && el.offsetParent !== null;
    return { dialogs: [...document.querySelectorAll('[role="dialog"]')].filter(vis).length, toast: document.getElementById('toast').classList.contains('show'), tabs: document.querySelectorAll('.bar button').length, w: innerWidth };
  });
  ok('Lite opens with no popups, sheets or toasts, and four tabs', clean.dialogs === 0 && !clean.toast && clean.tabs === 4 && dialogs.length === 0, clean);
  const fit = [];
  for (const t of ['today', 'history', 'stats', 'more']) { await page.tap(`.bar button[data-tab="${t}"]`); fit.push(await page.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('main button, .bar button')].filter((b) => !b.hidden && b.offsetParent).map((b) => b.getBoundingClientRect()).filter((r) => r.height < 44).length }))); }
  ok('every tab fits an iPhone screen with 44 px controls', fit.every((f) => !f.wide && f.small === 0) && clean.w === 390, fit);
  await page.tap('.bar button[data-tab="today"]'); await page.screenshot({ path: '/tmp/shots/lite-today.png' });

  // --- offline: Lite starts and logs with no network, through the same service worker
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await ctx.setOffline(true);
  await page.evaluate(() => localStorage.setItem('pulse-mode-v1', 'lite'));
  await page.goto(URL + '/index.html').catch(() => {}); await page.waitForURL(/lite\.html/); await page.waitForFunction(() => window.__liteUp);
  await page.tap('#logBtn'); const offId = await page.evaluate(() => workouts[workouts.length - 1].id);
  await page.reload(); await page.waitForFunction(() => window.__liteUp);
  ok('offline: the app opens into Lite, logs a set, and it survives a reload', await page.evaluate((id) => !navigator.onLine && workouts.some((w) => w.id === id), offId));
  await page.goto(URL + '/index.html?classic'); await page.waitForLoadState('load');
  ok('offline: Classic still opens with ?classic', await page.evaluate(() => typeof G.processNewWorkouts === 'function' && location.search === '?classic'));
  await ctx.setOffline(false);

  ok('no console errors', errs.length === 0, errs.slice(0, 5)); ok('no outside requests', net.length === 0, net.slice(0, 5));
  await b.close(); console.log(fails.length ? '\n' + fails.length + ' FAILED' : '\nALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
