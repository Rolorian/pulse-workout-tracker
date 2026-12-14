// Core tracker checks: streaks, exercise lookups, history paging, timers and render speed on a big history.
const { chromium } = require('playwright');
const URL = process.env.PULSE_URL || 'http://localhost:8782';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, timezoneId: process.env.PULSE_TZ || undefined }); const page = await ctx.newPage();
  const errs = [], net = [], fails = []; const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' · ' + JSON.stringify(extra) : '')); if (!cond) fails.push(name); };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/i.test(m.text())) errs.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(URL)) net.push(r.url()); }); page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => { window.__PULSE_TEST = true; try { localStorage.setItem('pulse-mode-v1', 'classic'); } catch (e) { /* about:blank */ } /* these suites test Classic */ window.__PULSE_TEST_NOPOPUP = true; });
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });

  // --- streaks: rest days bridge a gap, a missed day ends it, an unlogged today does not reset it
  const streak = await page.evaluate(() => {
    const at = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return dateKey(d); };
    const W = [1, 2, 4, 5, 8].map((back, i) => ({ id: i + 1, exercise: 'Squats', amount: 10, sets: 1, unit: 'reps', date: at(back), time: '10:00' }));
    workouts = W; localStorage.setItem('pulse-restdays-v1', JSON.stringify([at(3)]));
    const a = getStreak(); // 1,2,(3 rest),4,5 = 4; 6 is missing
    localStorage.setItem('pulse-restdays-v1', '[]'); const c = getStreak(); // 1,2 then a gap
    workouts.push({ id: 9, exercise: 'Squats', amount: 10, sets: 1, unit: 'reps', date: at(0), time: '10:00' }); const d = getStreak();
    return { a, c, d };
  });
  ok('streak counts rest days as bridges and stops at a missed day', streak.a === 4 && streak.c === 2 && streak.d === 3, streak);

  // --- customs: a newly saved custom exercise is found straight away (lookups are cached)
  const cust = await page.evaluate(() => {
    localStorage.setItem('pulse-customs-v1', '[]'); const before = exMeta('Kettlebell swings');
    addCustom('Kettlebell swings', 'reps', 'legs'); const after = exMeta('Kettlebell swings');
    const viaOther = (saveCustoms([{ icon: '⭐', name: 'Farmer carry', unit: 'seconds', cat: 'arms' }]), exMeta('Farmer carry'));
    saveCustoms({ not: 'a list' }); const bad = getCustoms();
    const copy = getCustoms(); copy.push({ name: 'Ghost' }); const ghost = exMeta('Ghost');
    saveCustoms([]);
    return { before, after: after && after.cat, other: viaOther && viaOther.unit, bad: Array.isArray(bad) && bad.length === 0, ghost, core: exMeta('Squats').cat };
  });
  // a write by anything else is picked up from the next task on
  await page.evaluate(() => { localStorage.setItem('pulse-customs-v1', JSON.stringify([{ icon: '⭐', name: 'Sled push', unit: 'reps', cat: 'legs' }])); });
  cust.nextTask = await page.evaluate(() => { const m = exMeta('Sled push'); saveCustoms([]); return m && m.cat; });
  ok('custom exercise lookups stay correct when the save changes', cust.nextTask === 'legs' && cust.before === null && cust.after === 'legs' && cust.other === 'seconds' && cust.bad && cust.ghost === null && cust.core === 'legs', cust);

  // --- save compatibility: odd saves load without crashing, nothing is silently lost
  await page.evaluate(() => { localStorage.setItem('pulse-workouts-v2', JSON.stringify([
    { id: 1, exercise: 'Squats', amount: '15', sets: '3', unit: 'reps', date: '2026-01-02', time: '10:00', weight: '20', myField: 'kept' },
    { id: 2, exercise: 'Press-ups', amount: 10, unit: 'reps', date: '2026-01-02' },
    { id: 3, exercise: '', amount: 5, unit: 'reps', date: '2026-01-02' }, 'junk', null,
    { id: 4, exercise: 'Plank', amount: 'lots', unit: 'minutes', date: '2026-01-03' }])); localStorage.removeItem('pulse-corrupt-workout-entries'); });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(600);
  const odd = await page.evaluate(() => { const sq = workouts.find((w) => w.id === 1); return { n: workouts.length, amt: sq.amount, sets: sq.sets, kg: sq.weight, kept: sq.myField, pu: workouts.find((w) => w.id === 2).sets,
    aside: JSON.parse(localStorage.getItem('pulse-corrupt-workout-entries') || '[]').length, stored: JSON.parse(localStorage.getItem('pulse-workouts-v2')).length, reps: document.getElementById('totalWorkoutsLabel').textContent }; });
  ok('numbers saved as text load as numbers; unknown fields are kept', odd.n === 2 && odd.amt === 15 && odd.sets === 3 && odd.kg === 20 && odd.kept === 'kept' && odd.pu === 1, odd);
  ok('unusable entries are set aside, not deleted', odd.aside === 4 && odd.stored === 2, odd);
  await page.evaluate(() => { localStorage.setItem('pulse-workouts-v2', '{"oops":true}'); localStorage.removeItem('pulse-corrupt-pulse-workouts-v2'); });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(600);
  const notList = await page.evaluate(() => ({ n: workouts.length, aside: localStorage.getItem('pulse-corrupt-pulse-workouts-v2') }));
  ok('a save that is not a list boots empty and keeps the original aside', notList.n === 0 && notList.aside === '{"oops":true}', notList);
  ok('no errors from odd saves', errs.length === 0, errs.slice(0, 3));

  // --- an older workouts-only backup keeps sets and every other field on import
  const imp = await page.evaluate(() => new Promise((res) => {
    const data = [{ id: 7, exercise: 'Squats', amount: 12, sets: 4, unit: 'reps', date: '2026-02-01', time: '08:00', bonus: 1.5 }, { id: 7, exercise: 'Lunges', amount: 8, sets: 2, unit: 'reps', date: '2026-02-01' }];
    const file = new File([JSON.stringify(data)], 'old.json', { type: 'application/json' });
    const ev = { target: { files: [file], value: 'x' } }; importData(ev);
    setTimeout(() => { const sq = workouts.find((w) => w.exercise === 'Squats'); const lu = workouts.find((w) => w.exercise === 'Lunges');
      res({ n: workouts.length, sets: sq && sq.sets, bonus: sq && sq.bonus, lsets: lu && lu.sets, uniq: new Set(workouts.map((w) => w.id)).size }); }, 500);
  }));
  ok('legacy import keeps sets and extra fields, and ids stay unique', imp.n === 2 && imp.sets === 4 && imp.bonus === 1.5 && imp.lsets === 2 && imp.uniq === 2, imp);
  ok('new workout ids never repeat', await page.evaluate(() => { const a = newWorkoutId(); workouts.push({ id: a, exercise: 'Squats', amount: 1, sets: 1, unit: 'reps', date: todayKey() }); const b = newWorkoutId(); workouts.pop(); return a !== b; }));

  // --- logging form: clear feedback, typo guard, re-log copies sets and weight
  const form = await page.evaluate(() => {
    const realConfirm = window.confirm; const n0 = workouts.length; const out = {};
    openAdd(); selectEx('Squats', 'reps'); document.getElementById('amount').value = ''; saveWorkout();
    out.blank = { saved: workouts.length !== n0, bad: document.getElementById('amount').classList.contains('field-bad'), toast: document.getElementById('toastMsg').textContent, open: document.getElementById('modal').classList.contains('open') };
    window.confirm = () => false; document.getElementById('amount').value = '2000'; saveWorkout();
    out.typoCancel = workouts.length !== n0;
    window.confirm = () => true; document.getElementById('amount').value = '2000'; saveWorkout();
    out.typoOk = workouts.length === n0 + 1 && workouts[workouts.length - 1].amount === 2000;
    workouts.pop(); persist();
    openAdd(); selectEx('Bench press', 'reps'); document.getElementById('amount').value = '8'; document.getElementById('sets').value = '4'; document.getElementById('weight').value = '60'; document.getElementById('entryDate').value = ''; saveWorkout();
    const last = workouts[workouts.length - 1]; out.dateFallback = last.date === todayKey();
    openAdd(); quickReLog(true); out.relog = { ex: selected, amt: document.getElementById('amount').value, sets: document.getElementById('sets').value, kg: document.getElementById('weight').value };
    closeModal(); window.confirm = realConfirm;
    openAdd(); selectNewCustom(); document.getElementById('amount').value = '5'; saveWorkout(); out.noName = document.getElementById('customNameInput').classList.contains('field-bad'); closeModal();
    return out;
  });
  ok('saving with no amount explains why and keeps the form open', !form.blank.saved && form.blank.bad && /amount|how much/i.test(form.blank.toast) && form.blank.open, form.blank);
  ok('an implausible amount asks first; Cancel saves nothing', form.typoCancel === false && form.typoOk === true, form);
  ok('an empty date saves as today', form.dateFallback);
  ok('+1 More copies sets and weight and adds one', form.relog.ex === 'Bench press' && form.relog.amt === '9' && form.relog.sets === '4' && form.relog.kg === '60', form.relog);
  ok('a custom exercise with no name is flagged', form.noName);

  // --- a shared or crafted save can't inject markup or script anywhere
  await page.evaluate(() => {
    const X = '<img src=x onerror="window.__pwned=1">';
    const d = dateKey(new Date());
    localStorage.setItem('pulse-workouts-v2', JSON.stringify([
      { id: 1, exercise: 'Squats' + X, amount: 10, sets: 2, unit: 'reps', date: d, time: '10:00', notes: X, feeling: X },
      { id: '2);window.__pwned=2;//', exercise: 'Press-ups', amount: 10, unit: 'reps' + X, date: d, time: X },
      { id: 3, exercise: 'Lunges', amount: 5, unit: 'reps', date: d + X }]));
    localStorage.setItem('pulse-customs-v1', JSON.stringify([{ name: 'Evil' + X, unit: "reps');window.__pwned=3;('", cat: 'legs', icon: X }]));
  });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(600);
  const xss = await page.evaluate(async () => {
    const tabs = [['today'], ['stats', 'progress'], ['stats', 'history'], ['hero', 'hero'], ['goals']];
    for (const t of tabs) { G.nav(t[0], t[1]); render(); await new Promise((r) => setTimeout(r, 150)); }
    openAdd(); renderExercises(); document.getElementById('exSearch').value = 'evil'; renderExercises(); closeModal();
    await new Promise((r) => setTimeout(r, 300));
    const ids = workouts.map((w) => w.id);
    return { pwned: window.__pwned || 0, imgs: document.querySelectorAll('img[src="x"]').length, n: workouts.length, idsNumeric: ids.every((i) => typeof i === 'number' && isFinite(i)),
      unit: workouts.find((w) => w.exercise === 'Press-ups').unit, cu: getCustoms()[0].unit, ci: getCustoms()[0].icon };
  });
  ok('crafted names, units, ids and icons never run or inject markup', xss.pwned === 0 && xss.imgs === 0, xss);
  ok('crafted fields are cleaned on load (bad date set aside, ids numeric)', xss.n === 2 && xss.idsNumeric && xss.unit === 'reps' && xss.cu === 'reps' && xss.ci === '⭐', xss);
  await page.evaluate(() => { localStorage.setItem('pulse-customs-v1', '[]'); });

  // --- PRs: a heavier set with fewer reps counts; old PRs are never taken away
  const pr = await page.evaluate(() => {
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return dateKey(x); };
    workouts = [
      { id: 1, exercise: 'Bench press', amount: 10, sets: 3, unit: 'reps', weight: 20, date: d(5), time: '10:00' },
      { id: 2, exercise: 'Bench press', amount: 6, sets: 3, unit: 'reps', weight: 80, date: d(4), time: '10:00' },
      { id: 3, exercise: 'Bench press', amount: 6, sets: 3, unit: 'reps', weight: 70, date: d(3), time: '10:00' },
      { id: 4, exercise: 'Bench press', amount: 12, sets: 1, unit: 'reps', weight: 10, date: d(2), time: '10:00' },
      { id: 5, exercise: 'Squats', amount: 20, sets: 1, unit: 'reps', date: d(2), time: '10:00' },
      { id: 6, exercise: 'Squats', amount: 15, sets: 1, unit: 'reps', date: d(1), time: '10:00' }];
    recomputePRs(); const flags = workouts.map((w) => w.isPR);
    openAdd(); selectEx('Bench press', 'reps'); document.getElementById('amount').value = '5'; document.getElementById('weight').value = '100'; saveWorkout();
    const last = workouts[workouts.length - 1]; const toast = document.getElementById('toastMsg').textContent;
    return { flags, last: last.isPR, toast };
  });
  ok('weighted PRs: best amount or best estimated 1RM', JSON.stringify(pr.flags) === JSON.stringify([true, true, false, true, true, false]) && pr.last === true, pr);

  // --- editing an entry keeps its own category unless the exercise changes
  const cat = await page.evaluate(() => {
    saveCustoms([{ icon: '⭐', name: 'Sled push', unit: 'reps', cat: 'legs' }]);
    workouts = [{ id: 1, exercise: 'Sled push', amount: 10, sets: 1, unit: 'reps', date: todayKey(), time: '10:00', category: 'cardio' }];
    editWorkout(1); document.getElementById('amount').value = '12'; saveWorkout(); const kept = workouts[0].category;
    editWorkout(1); selectEx('Squats', 'reps'); saveWorkout(); const moved = workouts[0].category;
    saveCustoms([]); return { kept, moved, amt: workouts[0].amount };
  });
  ok('editing keeps an entry\'s category; switching exercise drops it', cat.kept === 'cardio' && cat.moved === null && cat.amt === 12, cat);

  // --- every set counts in totals; the Daily Minimum converts seconds to minutes
  const tot = await page.evaluate(() => {
    const t = todayKey();
    workouts = [{ id: 1, exercise: 'Press-ups', amount: 30, sets: 3, unit: 'reps', date: t, time: '10:00' },
      { id: 2, exercise: 'Plank', amount: 90, sets: 2, unit: 'seconds', date: t, time: '10:05' },
      { id: 3, exercise: 'Jogging', amount: 2.5, sets: 2, unit: 'km', date: t, time: '10:10' }];
    persist(); renderMinimumTab();
    const rows = [...document.querySelectorAll('#minimumProgress > *')].map((r) => r.textContent.replace(/\s+/g, ' ').trim());
    return { reps: getTotalReps(), today: document.getElementById('repTotal').textContent, km: document.getElementById('todayDistance').textContent, rows: rows.filter((r) => /Press|Plank|Jog/.test(r)) };
  });
  ok('totals count every set (3 × 30 = 90 reps, 2 × 2.5 km = 5 km)', tot.reps === 90 && tot.today === '90' && tot.km === '5 km', tot);
  ok('Daily Minimum: 3 × 30 press-ups is 90/100, 2 × 90 s plank is 3/5 min, 2 × 2.5 km jog done', tot.rows.some((r) => /Press.*90%/.test(r)) && tot.rows.some((r) => /Plank.*60%/.test(r)) && tot.rows.some((r) => /Jogging.*✅/.test(r)), tot.rows);

  // --- keyboard: Escape closes the log sheet, settings and game sheets
  await page.evaluate(() => { G.nav('today'); G.closeSheet && G.closeSheet(true); openAdd(); }); // no game popup sheet on top
  await page.keyboard.press('Escape');
  const esc1 = await page.evaluate(() => document.getElementById('modal').classList.contains('open'));
  await page.evaluate(() => showSettings()); await page.keyboard.press('Escape');
  const esc2 = await page.evaluate(() => document.getElementById('settingsModal').classList.contains('open'));
  await page.evaluate(() => G.sheet('<p>hello</p>')); await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  const esc3 = await page.evaluate(() => !!document.getElementById('gSheet'));
  await page.evaluate(() => G.sheet('<p>locked</p>', { noClose: true, lock: true })); await page.keyboard.press('Escape');
  const esc4 = await page.evaluate(() => { const on = !!document.getElementById('gSheet'); G.closeSheet(true); return on; });
  ok('Escape closes the log sheet, settings and game sheets (not locked ones)', !esc1 && !esc2 && !esc3 && esc4, { esc1, esc2, esc3, esc4 });

  // --- a workout from an earlier day can be deleted from its edit sheet, with Undo
  const del = await page.evaluate(() => {
    const y = new Date(); y.setDate(y.getDate() - 3);
    workouts = [{ id: 11, exercise: 'Squats', amount: 10, sets: 1, unit: 'reps', date: dateKey(y), time: '10:00' }, { id: 12, exercise: 'Lunges', amount: 8, sets: 1, unit: 'reps', date: dateKey(y), time: '11:00' }]; persist();
    openAdd(); const hiddenOnNew = getComputedStyle(document.getElementById('deleteEntryBtn')).display === 'none'; closeModal();
    editWorkout(11); const shown = getComputedStyle(document.getElementById('deleteEntryBtn')).display !== 'none';
    document.getElementById('deleteEntryBtn').click();
    const gone = !workouts.some((w) => w.id === 11) && !document.getElementById('modal').classList.contains('open');
    toastAction(); const back = workouts.some((w) => w.id === 11);
    return { hiddenOnNew, shown, gone, back, stored: JSON.parse(localStorage.getItem('pulse-workouts-v2')).length };
  });
  ok('edit sheet can delete an older workout, and Undo brings it back', del.hiddenOnNew && del.shown && del.gone && del.back && del.stored === 2, del);

  // --- routines keep sets and weight; old routines without sets still log one set
  const rt = await page.evaluate(() => {
    const realPrompt = window.prompt, realConfirm = window.confirm; window.prompt = () => 'Push day'; window.confirm = () => true;
    localStorage.setItem('pulse-routines-v1', JSON.stringify([{ name: 'Old', items: [{ exercise: 'Squats', amount: 20, unit: 'reps' }] }]));
    workouts = [{ id: 21, exercise: 'Bench press', amount: 8, sets: 4, unit: 'reps', weight: 60, date: todayKey(), time: '10:00' }]; persist();
    saveTodayAsRoutine(); const saved = getRoutines().find((r) => r.name === 'Push day');
    workouts = []; persist(); logRoutine(getRoutines().findIndex((r) => r.name === 'Push day')); logRoutine(0);
    window.prompt = realPrompt; window.confirm = realConfirm; localStorage.setItem('pulse-routines-v1', '[]');
    const bp = workouts.find((w) => w.exercise === 'Bench press'), sq = workouts.find((w) => w.exercise === 'Squats');
    return { savedSets: saved && saved.items[0].sets, bp: bp && [bp.sets, bp.weight], sq: sq && sq.sets };
  });
  ok('routines keep sets and weight when saved and re-logged', rt.savedSets === 4 && rt.bp && rt.bp[0] === 4 && rt.bp[1] === 60 && rt.sq === 1, rt);

  // --- big history: paged History, achievements agree, render stays fast
  await page.evaluate(() => { const W = []; let id = 1; const ex = EXERCISES;
    for (let i = 0; i < 6000; i++) { const d = new Date(); d.setDate(d.getDate() - Math.floor(i * 900 / 6000)); const e = ex[i % ex.length]; W.push({ id: id++, exercise: e.name, amount: 5 + (i % 30), sets: 3, unit: e.unit, date: dateKey(d), time: '18:00' }); }
    localStorage.setItem('pulse-workouts-v2', JSON.stringify(W)); localStorage.setItem('pulse-restdays-v1', '[]'); });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
  const big = await page.evaluate(() => {
    const t = []; for (let i = 0; i < 3; i++) { const s = performance.now(); render(); t.push(performance.now() - s); }
    const rows = () => document.querySelectorAll('#historyList .historyRow').length;
    const r1 = rows(); const more = document.querySelector('#historyList .history-more');
    if (more) more.click(); const r2 = rows();
    const s = document.getElementById('historySearch'); s.value = 'plank'; renderHistory(); const r3 = rows(); const onlyPlank = [...document.querySelectorAll('#historyList .pill')].every((p) => /plank/i.test(p.textContent));
    s.value = ''; renderHistory(); const r4 = rows();
    const unl = unlockedAchievementIds().size; const shown = document.querySelectorAll('#achievementList .achievement-card.unlocked').length;
    return { ms: Math.round(Math.min(...t)), r1, r2, r3, onlyPlank, r4, more: !!more, unl, shown, label: document.getElementById('achievementCount').textContent, all: ACHIEVEMENTS.length };
  });
  ok('History shows 30 days with a Show older button, then more', big.r1 === 30 && big.more && big.r2 === 90, big);
  ok('History search still searches everything and resets paging', big.r3 > 0 && big.onlyPlank && big.r4 === 30, big);
  ok('achievement count matches the unlocked cards', big.unl === big.shown && big.label === big.unl + '/' + big.all, big);
  const budget = Number(process.env.PULSE_PERF_BUDGET_MS) || 200;
  ok('render() on 6,000 logs is under ' + budget + ' ms', big.ms < budget, big.ms);

  // --- payouts past 6,000 workouts: each workout pays once, a Lite entry is paid when Classic next runs, delete + Undo pays nothing
  const pay = await page.evaluate(() => {
    let n = 0; G.on('workout', () => n++);
    for (let i = 0; i < 600; i++) addWorkout({ exercise: 'Squats', amount: 10, unit: 'reps', date: workouts[i].date, time: '07:00' });
    const S = G.state(); S.seen = workouts.map((w) => w.id); S.fresh = false;
    addWorkout({ exercise: 'Squats', amount: 11, unit: 'reps', via: 'lite' }); storeWorkouts(); reloadWorkouts(); // as Lite saves it, as Classic reads it
    G.processNewWorkouts(); const first = n;
    G.processNewWorkouts(); G.processNewWorkouts();
    const last = workouts.pop(); G.processNewWorkouts(); workouts.push(last); G.processNewWorkouts();
    return { total: workouts.length, first, again: n - first, seen: S.seen.length };
  });
  ok('payouts past 6,000 workouts: Lite entry paid once, no repeats, delete + Undo pays nothing', pay.total > 6500 && pay.first === 1 && pay.again === 0, pay);

  // --- timers. Time is moved by shifting Date.now (the timers are deadline based); ticks are run by hand.
  await page.evaluate(() => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off; G.nav && G.nav('goals'); });
  const skip = (ms) => page.evaluate((ms) => { window.__off += ms; if (restInterval) restTick(); updateWorkoutTimerDisplay(); }, ms);
  await page.evaluate(() => { setRestTime(60); startRestTimer(); });
  await skip(10000);
  const r1 = await page.evaluate(() => ({ left: restTimer, shown: document.getElementById('timerDisplay').textContent }));
  ok('rest timer counts down by real time, however late the tick', r1.left === 50 && r1.shown === '50', r1);
  await page.evaluate(() => pauseRestTimer()); await skip(20000);
  const r2 = await page.evaluate(() => restTimer); await page.evaluate(() => pauseRestTimer()); await skip(5000);
  const r3 = await page.evaluate(() => restTimer);
  ok('pausing holds the time left', r2 === 50 && r3 === 45, { r2, r3 });
  await skip(46000);
  const r4 = await page.evaluate(() => ({ shown: document.getElementById('timerDisplay').textContent, running: !!restInterval }));
  ok('rest timer finishes', /DONE/.test(r4.shown) && !r4.running, r4);
  await page.evaluate(() => startRestTimer()); await skip(3000);
  const r5 = await page.evaluate(() => ({ left: restTimer, running: !!restInterval }));
  ok('starting again right after a finished rest runs a full rest', r5.running && r5.left === 57, r5);
  await page.waitForTimeout(2300); await skip(0); const r6 = await page.evaluate(() => document.getElementById('timerDisplay').textContent);
  ok('the old finish screen does not overwrite the new rest', /^5[4-7]$/.test(r6), r6);
  await page.evaluate(() => resetRestTimer());

  // --- workout timer keeps counting while the app is in the background
  await page.evaluate(() => startWorkoutTimer()); await skip(5000);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.evaluate(() => { window.__off += 60000; Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  const wt = await page.evaluate(() => document.getElementById('workoutTimerDisplay').textContent);
  ok('workout timer includes time spent with the phone locked', wt === '00:01:05', wt);
  await page.evaluate(() => resetWorkoutTimer());

  // --- log form shortcuts: favourites, recent moves, last time + "same again", repeat last session
  const qol = await page.evaluate(() => {
    const at = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return dateKey(d); };
    workouts = [
      { id: 1, exercise: 'Squats', amount: 12, sets: 3, unit: 'reps', date: at(5), time: '08:00', weight: 20 },
      { id: 2, exercise: 'Press-ups', amount: 15, sets: 2, unit: 'reps', date: at(1), time: '07:00' },
      { id: 3, exercise: 'Plank', amount: 1.5, sets: 1, unit: 'minutes', date: at(1), time: '07:10' },
      { id: 4, exercise: 'Press-ups', amount: 20, sets: 1, unit: 'reps', date: at(1), time: '07:20' },
      { id: 5, exercise: 'Lunges', amount: 10, sets: 1, unit: 'reps', date: at(0), time: '06:00' }];
    persist(); localStorage.removeItem('pulse-favs-v1');
    openAdd();
    const heads = () => [...document.querySelectorAll('#exerciseGrid .exgrid-head')].map((h) => h.textContent);
    const recentBtns = () => { const out = []; let on = false; document.querySelectorAll('#exerciseGrid > *').forEach((el) => { if (el.classList.contains('exgrid-head')) on = /Recent/.test(el.textContent); else if (on) out.push(el.textContent); }); return out; };
    const r1 = { heads: heads().slice(0, 2), recent: recentBtns() };
    const chips = [...document.querySelectorAll('#lastSession .ls-chip')].map((c) => c.textContent.trim());
    const lsHead = document.querySelector('#lastSession .ls-head').textContent;
    document.querySelectorAll('#lastSession .ls-chip')[0].click(); // Press-ups, the last one of that day (1×20)
    const filled = [selected, document.getElementById('sets').value, document.getElementById('amount').value];
    selectEx('Squats', 'reps'); const lt = document.querySelector('.last-time').textContent.replace(/\s+/g, ' ');
    const coachG = G.coachNudge; G.coachNudge = null; renderExercises(); const ltPlain = document.querySelector('.last-time').textContent.replace(/\s+/g, ' '); G.coachNudge = coachG; renderExercises();
    document.querySelector('.last-time button').click(); // Same again
    const same = [document.getElementById('sets').value, document.getElementById('amount').value, document.getElementById('weight').value];
    [...document.querySelectorAll('.last-time button')].find((b) => /Favourite/.test(b.textContent)).click();
    const r2 = heads().slice(0, 1); const favs = JSON.parse(localStorage.getItem('pulse-favs-v1'));
    selectEx('Burpees', 'reps'); const first = document.querySelector('.last-time').textContent;
    closeModal(); editWorkout(2); const editLs = document.getElementById('lastSession').innerHTML; const editSame = /Same again/.test(document.querySelector('.last-time') ? document.querySelector('.last-time').textContent : '');
    closeModal(); localStorage.removeItem('pulse-favs-v1');
    return { r1, chips, lsHead, filled, lt, ltPlain, same, r2, favs, first, editLs, editSame };
  });
  ok('picker shows recent moves first, newest first', qol.r1.heads[0] === '🕘 Recent' && qol.r1.recent.slice(0, 4).map((t) => t.replace(/^\W+/, '')).join() === 'Lunges,Press-ups,Plank,Squats', qol.r1);
  ok('repeat yesterday lists one chip per exercise', /yesterday/.test(qol.lsHead) && qol.chips.length === 2 && /Press-ups 20/.test(qol.chips[0]) && /Plank 1\.5/.test(qol.chips[1]), qol.chips);
  ok('tapping a repeat chip fills the form', qol.filled.join() === 'Press-ups,1,20', qol.filled);
  ok('last weight is shown next to the coach line, without repeating it', /^Last weight: 20 kg/.test(qol.lt), qol.lt);
  ok('without the coach line, "last time" shows sets, amount, weight and when', /Last time: 3 × 12 reps · 20 kg \(5 days ago\)/.test(qol.ltPlain), qol.ltPlain);
  ok('"same again" fills sets, amount and weight', qol.same.join() === '3,12,20', qol.same);
  ok('favourites show above recent and are saved', qol.r2[0] === '⭐ Favourites' && qol.favs.join() === 'Squats', qol);
  ok('a first-time move says so', /First time/.test(qol.first), qol.first);
  ok('editing hides repeat chips and "same again"', qol.editLs === '' && !qol.editSame, qol);

  // --- weeks run Monday to Sunday; on a Sunday evening this week's cards still show this week
  const sun = await ctx.newPage(); sun.on('pageerror', (e) => errs.push('sunday: ' + e.message));
  await sun.addInitScript(() => { window.__PULSE_TEST = true; try { localStorage.setItem('pulse-mode-v1', 'classic'); } catch (e) { /* */ } window.__PULSE_TEST_NOPOPUP = true; });
  await sun.goto(URL + '/index.html', { waitUntil: 'networkidle' });
  // Sunday 13 Dec 2026, 19:30 in the browser's own time zone (built there, not in Node's zone)
  await sun.clock.setFixedTime(await sun.evaluate(() => new Date(2026, 11, 13, 19, 30).getTime()));
  await sun.reload({ waitUntil: 'networkidle' });
  const wk = await sun.evaluate(() => {
    workouts = [
      { id: 1, exercise: 'Squats', amount: 10, sets: 1, unit: 'reps', date: '2026-12-07', time: '08:00' }, // Monday
      { id: 2, exercise: 'Jogging', amount: 2.6, sets: 1, unit: 'km', date: '2026-12-13', time: '07:00' }, // today (Sunday), early
      { id: 3, exercise: 'Jogging', amount: 7.5, sets: 1, unit: 'km', date: '2026-12-13', time: '09:00' },
      { id: 4, exercise: 'Squats', amount: 99, sets: 1, unit: 'reps', date: '2026-12-06', time: '08:00' }]; // last Sunday: not this week
    workouts.push({ id: 5, exercise: 'Squats', amount: 5, sets: 1, unit: 'reps', date: '2026-12-01', time: '06:00' }, { id: 6, exercise: 'Squats', amount: 5, sets: 1, unit: 'reps', date: '2026-11-30', time: '23:00' });
    persist(); renderWeeklyWrap(); renderWeeklyChart(); renderMonthlyInsights();
    const month = document.querySelector('#monthlyInsights div[style*="font-size:18px"]').textContent; // December sessions: ids 1-5
    workouts = workouts.filter((w) => w.id <= 4); persist(); renderWeeklyWrap(); renderWeeklyChart();
    const wrap = document.getElementById('weeklyWrap').textContent.replace(/\s+/g, ' ');
    const vals = [...document.querySelectorAll('#weeklyChart .chart-point .value')].map((v) => v.textContent);
    return { wrap, vals, km: document.getElementById('todayDistance').textContent, month };
  });
  ok('weekly chart on a Sunday shows this Monday–Sunday', wk.vals[0] === '10' && wk.vals[6] === '10.1', wk.vals);
  ok('weekly wrap includes Monday and today, not last Sunday, and rounds km', /Workouts\s*3\b/.test(wk.wrap) && /Total Reps\s*10\b/.test(wk.wrap) && /Total KM\s*10\.1\b/.test(wk.wrap) && wk.km === '10.1 km', wk);
  ok('this month counts the 1st and not the 30th of last month, in any time zone', wk.month === '5', wk.month);
  await sun.close();

  ok('no console errors', errs.length === 0, errs.slice(0, 5)); ok('no outside requests', net.length === 0, net.slice(0, 5));
  await b.close(); console.log(fails.length ? '\n' + fails.length + ' FAILED' : '\nALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
