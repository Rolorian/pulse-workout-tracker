// Circuit trainer checks: every interval style, difficulty, warm-up/cool-down, saved circuits, records and old saves.
const { chromium } = require('playwright');
const URL = process.env.PULSE_URL || 'http://localhost:8782';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, timezoneId: process.env.PULSE_TZ || undefined }); const page = await ctx.newPage();
  const errs = [], net = [], fails = []; const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' · ' + JSON.stringify(extra) : '')); if (!cond) fails.push(name); };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/i.test(m.text())) errs.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(URL)) net.push(r.url()); }); page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => { window.__PULSE_TEST = true; try { localStorage.setItem('pulse-mode-v1', 'classic'); } catch (e) { /* about:blank */ } /* these suites test Classic */ window.__PULSE_TEST_NOPOPUP = true; });

  // --- an older circuit save (before styles existed) loads unchanged and gains the new settings
  await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('pulse-circuit-v1', JSON.stringify({ cfg: { preset: 'full', work: 30, rest: 15, brk: 60, rounds: 4, voice: false, custom: null },
      history: [{ date: '2026-11-01', t: 1, rounds: 3, secs: 900, reps: 120, preset: 'full' }], last: { Squats: 12 } }));
  });
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(400);
  const old = await page.evaluate(() => { const C = G.circuitState(); return { cfg: C.cfg, h: C.history.length, last: C.last.Squats, saved: Array.isArray(C.saved), card: document.getElementById('circuitCard').textContent.replace(/\s+/g, ' ') }; });
  ok('old circuit save keeps its settings, history and last reps', old.cfg.work === 30 && old.cfg.rest === 15 && old.cfg.rounds === 4 && old.cfg.voice === false && old.h === 1 && old.last === 12, old.cfg);
  ok('old save gains new settings with safe defaults', old.cfg.level === 'normal' && old.cfg.warm === false && old.cfg.cool === false && old.saved, old.cfg);
  ok('Today card shows the old history', /Full Body Blast/.test(old.card) && /Last: 3 rounds · 120 reps · 15:00/.test(old.card), old.card);

  // helper: run fully by stepping the state machine (no waiting on real time)
  await page.evaluate(() => {
    window.__cfg = (o) => { Object.assign(G.circuitState().cfg, o); };
    window.__step = (n) => { for (let i = 0; i < n && G._circuit.get(); i++) G._circuit.next(); };
    window.__phase = () => { const R = G._circuit.get(); return R ? R.phase : 'none'; };
  });

  // --- classic circuit, 2 rounds: reps asked in the rests, timed moves count seconds, saves as workouts
  const classic = await page.evaluate(() => {
    G.circuitChoose('full'); __cfg({ work: 20, rest: 20, brk: 60, rounds: 2, level: 'normal', warm: false, cool: false, voice: false });
    const before = workouts.length;
    G._circuit.start(); const R = G._circuit.get(); const n = R.list.length; const seq = [R.phase];
    G._circuit.next(); seq.push(R.phase, R.dur); // ready → work 20s
    G._circuit.next(); seq.push(R.phase, R.dur, !!R.pending); // → rest 20s, reps asked
    for (let i = 0; i < 2 * n * 2 && G._circuit.get(); i++) G._circuit.next();
    const sum = document.querySelector('.cp-sum'); const txt = sum ? sum.textContent.replace(/\s+/g, ' ') : '';
    document.getElementById('cpSave').click();
    const added = workouts.slice(before);
    const h = G.circuitState().history[0];
    return { n, seq, txt, added: added.length, circuit: added.every((w) => w.circuit && w.bonus > 0), plank: added.find((w) => w.exercise === 'Plank'), h, intervals: added.reduce((a, w) => a + (w.unit === 'reps' ? 0 : w.sets), 0) };
  });
  ok('classic circuit runs ready → work → rest with a reps question', classic.seq.join() === 'ready,work,20,rest,20,true', classic.seq);
  ok('classic circuit ends after the set rounds with a summary', /CIRCUIT COMPLETE/.test(classic.txt) && /2 rounds/.test(classic.txt), classic.txt.slice(0, 120));
  ok('classic circuit saves workouts and a history record', classic.added === classic.n && classic.circuit && classic.h.rounds === 2 && classic.h.fmt === 'circuit' && classic.h.name === 'Full Body Blast', { added: classic.added, h: classic.h });
  ok('a timed move saves the work time per set (minutes unit)', classic.plank && classic.plank.unit === 'minutes' && classic.plank.amount === 0.33 && classic.plank.sets === 2, classic.plank);
  ok('summary compares with last time and suggests a next step', /Last time: 3 rounds · 120 reps/.test(classic.txt) && /💡/.test(classic.txt), classic.txt);

  // --- difficulty changes work and rest
  const lv = await page.evaluate(() => { const out = {}; ['easy', 'normal', 'hard'].forEach((l) => { __cfg({ level: l, work: 20, rest: 20 }); const e = G._circuit.effective(); out[l] = [e.work, e.rest]; }); __cfg({ level: 'normal' }); return out; });
  ok('difficulty: easy 15/30, normal 20/20, hard 25/15', lv.easy.join() === '15,30' && lv.normal.join() === '20,20' && lv.hard.join() === '25,15', lv);

  // --- Tabata: 20/10 ×8 alternating a pair; the next round uses the next pair; level does not change the protocol
  const tab = await page.evaluate(() => {
    G.circuitChoose('tabata'); __cfg({ level: 'hard' });
    const e = G._circuit.effective(); G._circuit.start(); const R = G._circuit.get();
    const r1 = R.list.slice(); G._circuit.next(); const w = R.dur; G._circuit.next(); const rest = R.dur;
    while (R.round === 1 && G._circuit.get()) G._circuit.next(); // through the break
    const r2 = R.list.slice(); const phase = R.phase;
    G._circuit.finish(); document.getElementById('cpDiscard').click();
    __cfg({ level: 'normal' });
    return { e: [e.work, e.rest, e.rounds], r1, r2, w, rest, phase };
  });
  ok('Tabata is 20s on / 10s off for 8 intervals', tab.e[0] === 20 && tab.e[1] === 10 && tab.w === 20 && tab.rest === 10 && tab.r1.length === 8, tab);
  ok('Tabata alternates two moves, then the next pair', tab.r1.join() === 'Burpees,Jump squats,Burpees,Jump squats,Burpees,Jump squats,Burpees,Jump squats' && tab.r2[0] === 'Mountain climbers' && tab.r2[1] === 'High knees', { r1: tab.r1.slice(0, 2), r2: tab.r2.slice(0, 2) });
  ok('discarding saves nothing', await page.evaluate(() => G.circuitState().history.length === 2));

  // --- EMOM: a minute per move, no rest phase, reps filled in from the difficulty
  const emom = await page.evaluate(() => {
    G.circuitChoose('emom'); __cfg({ rounds: 2, level: 'easy' });
    G._circuit.start(); const R = G._circuit.get(); const phases = [];
    while (G._circuit.get() && phases.length < 40) { G._circuit.next(); if (G._circuit.get()) phases.push(R.phase + ':' + R.dur); }
    const sq = R.totals.Squats; const txt = document.querySelector('.cp-sum').textContent;
    document.getElementById('cpSave').click();
    __cfg({ level: 'normal' });
    return { phases, sq, txt, h: G.circuitState().history[0], last: G.circuitState().last.Squats };
  });
  ok('EMOM runs one minute per move with no rest phase', emom.phases.every((p) => p === 'work:60') && emom.phases.length === 8, emom.phases);
  ok('EMOM counts the target reps per minute (easy = 6)', emom.sq.reps === 12 && emom.sq.sets === 2 && emom.h.fmt === 'emom' && emom.h.rounds === 2, emom.sq);
  ok('EMOM does not overwrite your real "last time" reps', emom.last !== 6, emom.last);

  // --- AMRAP: tap each move, undo a tap, score = rounds + moves; reward rounds are per 4 minutes
  const am = await page.evaluate(() => {
    G.circuitChoose('amrap'); __cfg({ cap: 10, level: 'normal' });
    G._circuit.start(); const R = G._circuit.get(); G._circuit.next(); const ph = [R.phase, R.dur];
    for (let i = 0; i < 8; i++) G._circuit.tap(false); // 2 rounds of 3 + 2 moves
    G._circuit.tap(false); G._circuit.tap(true); // a tap and its undo
    const score = document.querySelector('.cp-score').textContent;
    R.activeMs = 600000; G._circuit.next(); // the time cap runs out
    const txt = document.querySelector('.cp-sum').textContent.replace(/\s+/g, ' ');
    const pu = R.totals['Press-ups'];
    document.getElementById('cpSave').click();
    return { ph, score, txt, pu, h: G.circuitState().history[0] };
  });
  ok('AMRAP is one timer for the cap', am.ph[0] === 'amrap' && am.ph[1] === 600, am.ph);
  ok('AMRAP taps and undo keep the score right', /2 rounds \+ 2 moves/.test(am.score) && am.pu.reps === 30 && am.pu.sets === 3, { score: am.score, pu: am.pu });
  ok('AMRAP result shows the score and saves it', /TIME!/.test(am.txt) && /2 rounds \+ 2/.test(am.txt) && am.h.score.r === 2 && am.h.score.m === 2 && am.h.cap === 10, am.h);
  ok('AMRAP reward rounds follow time worked, not tiny rounds', am.h.rounds === 2, am.h.rounds);

  // --- pyramid: work climbs and falls
  const py = await page.evaluate(() => {
    G.circuitChoose('pyramid'); __cfg({ rounds: 1, level: 'normal' });
    G._circuit.start(); const R = G._circuit.get(); const works = [];
    while (G._circuit.get()) { G._circuit.next(); if (G._circuit.get() && R.phase === 'work') works.push(R.dur); }
    document.getElementById('cpDiscard').click();
    return works;
  });
  ok('pyramid work goes 20→50→20', py.join() === '20,30,40,50,40,30,20', py);

  // --- switching back from a style restores your own circuit timings
  const back = await page.evaluate(() => { G.circuitChoose('full'); const c = G.circuitState().cfg; const a = [c.work, c.rest, c.brk];
    G.circuitChoose('goal'); G.circuitChoose('full'); const g = [c.work, c.rest]; return a.concat(g); });
  ok('going back to a normal circuit restores your timings', back.join() === '20,20,60,20,20', back);

  // --- warm-up then cool-down around the workout; the warm-up does not count as workout time
  const wc = await page.evaluate(() => {
    __cfg({ warm: true, cool: true, rounds: 1 });
    G._circuit.start(); const R = G._circuit.get(); const p0 = R.phase;
    R.activeMs = 50000; G._circuit.skip(); G._circuit.next(); const p1 = R.phase; const am = R.activeMs;
    G._circuit.next(); // work
    G._circuit.finish(); const p2 = R.phase; const coolText = document.getElementById('circuitPlayer').textContent;
    __step(10); const end = !!document.querySelector('.cp-sum');
    document.getElementById('cpDiscard').click(); __cfg({ warm: false, cool: false });
    return { p0, p1, am, p2, cool: /COOL-DOWN/.test(coolText), end };
  });
  ok('warm-up comes first and Skip jumps to Get ready', wc.p0 === 'warm' && wc.p1 === 'ready' && wc.am === 0, wc);
  ok('cool-down runs after Finish, then the summary', wc.p2 === 'cool' && wc.cool && wc.end, wc);

  // --- the timer follows the clock (deadline based): a late frame still moves on
  const dl = await page.evaluate(async () => {
    const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off;
    G._circuit.start(); window.__off += 11000; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const p = __phase(); G._circuit.finish(); document.getElementById('cpDiscard').click(); Date.now = real; return p;
  });
  ok('timer moves on by the clock, not by counting frames', dl === 'work', dl);

  // --- saved circuits: save, load, update, names are cleaned
  const sv = await page.evaluate(() => {
    G.circuitChoose('custom'); __cfg({ custom: ['Squats', 'Lunges', 'Burpees'], work: 30, rest: 15, level: 'hard' });
    G._circuit.saveCurrent('<b>Leg day</b>');
    __cfg({ custom: ['Press-ups', 'Dips'], work: 20, level: 'easy', customName: null }); G._circuit.saveCurrent('Push');
    G.circuitChoose('full'); __cfg({ work: 20, rest: 20 }); G._circuit.loadSaved(0); const c = G.circuitState().cfg;
    const stored = JSON.parse(localStorage.getItem('pulse-circuit-v1')).saved;
    const out = { n: stored.length, name: stored[0].name, list: c.custom.join(), work: c.work, level: c.level, cname: c.customName };
    G.circuitChoose('full'); out.restored = c.work + '/' + c.rest; __cfg({ level: 'normal' }); return out;
  });
  ok('saved circuits keep moves, timing and difficulty', sv.n === 2 && sv.list === 'Squats,Lunges,Burpees' && sv.work === 30 && sv.level === 'hard', sv);
  ok('leaving a saved circuit restores your own timings', sv.restored === '20/20', sv.restored);
  ok('saved circuit names are cleaned of markup', !/[<>]/.test(sv.name) && sv.name === sv.cname, sv.name);

  // --- setup sheet: every preset opens, shows its "good for" line, history and records
  const st = await page.evaluate(() => {
    G.circuitSetup(); const out = { bad: [], good: 0, n: Object.keys(G.CIRCUIT_PRESETS).length };
    Object.keys(G.CIRCUIT_PRESETS).forEach((k) => { const btn = document.querySelector(`#gSheet [data-p="${k}"]`); if (!btn) { out.bad.push(k); return; } btn.click(); const g = document.querySelector('#gSheet .cs-good'); if (g && g.textContent.length > 20) out.good++; else out.bad.push(k); });
    document.querySelector('#gSheet [data-p="goal"]').click(); document.querySelector('#gSheet [data-goal="strength"]').click();
    out.goalList = [...document.querySelectorAll('#gSheet .cs-item')].map((x) => x.textContent.replace(/\s+/g, ' ').trim());
    out.goalBody = G._circuit.list().every((n) => isBodyweight(n));
    out.hist = document.querySelector('#gSheet .cs-hist').textContent;
    out.savedChips = document.querySelectorAll('#gSheet [data-load]').length;
    out.saveHtml = document.querySelector('#gSheet [data-load]').innerHTML;
    G.closeSheet && G.closeSheet(true);
    return out;
  });
  ok('every preset opens in Setup with a "good for" line', st.bad.length === 0 && st.good === st.n, st.bad);
  ok('goal circuit builds a list from your training style (bodyweight)', st.goalList.length >= 4 && st.goalBody, st.goalList);
  ok('Setup shows records and recent circuits', /Records/.test(st.hist) && /AMRAP/.test(st.hist) && /2 rounds \+ 2/.test(st.hist), st.hist.slice(0, 160));
  ok('saved circuits appear in Setup, escaped', st.savedChips === 2 && !/<b>/.test(st.saveHtml), st.saveHtml);

  // --- how-to shows during the rest before a move; Today card shows the tip
  const ht = await page.evaluate(() => {
    G.circuitChoose('full'); __cfg({ rounds: 1, warm: false, cool: false });
    G._circuit.start(); const R = G._circuit.get(); while (R.phase !== 'rest' || R.list[R.idx + 1] !== 'Press-ups') G._circuit.next();
    const how = !!document.querySelector('#circuitPlayer .cp-howto details');
    G._circuit.finish(); document.getElementById('cpSave').click(); render();
    return { how, card: document.getElementById('circuitCard').textContent.replace(/\s+/g, ' ') };
  });
  ok('how-to card shows during the rest before Press-ups', ht.how, ht);
  ok('Today card shows the next-step tip', /💡/.test(ht.card), ht.card);

  // --- a new personal best gets a toast
  const pb = await page.evaluate(() => new Promise((res) => {
    __cfg({ rounds: 4, level: 'normal' }); G._circuit.start(); __step(300); document.getElementById('cpSave').click();
    const t0 = Date.now(); const poll = () => { const hit = document.body.textContent.includes('New best on Full Body Blast'); if (hit || Date.now() - t0 > 6000) res(hit); else setTimeout(poll, 100); }; setTimeout(poll, 1200); // the toast can queue behind others
  }));
  ok('beating your best on a circuit shows a record toast', pb);

  // --- the player and setup look right on a phone
  await page.evaluate(() => { G.circuitChoose('amrap'); G._circuit.start(); G._circuit.next(); });
  await page.screenshot({ path: '/tmp/shots/circuit-amrap.png' });
  const fit = await page.evaluate(() => { const el = document.getElementById('circuitPlayer'); const btn = document.getElementById('cpTap').getBoundingClientRect(); return { w: el.scrollWidth <= innerWidth + 1, btn: btn.height >= 40 }; });
  ok('AMRAP player fits a phone screen with a big tap button', fit.w && fit.btn, fit);
  await page.evaluate(() => { G._circuit.finish(); document.getElementById('cpDiscard').click(); G.circuitChoose('full'); });

  ok('no console errors', errs.length === 0, errs.slice(0, 5)); ok('no outside requests', net.length === 0, net.slice(0, 5));
  await b.close(); console.log(fails.length ? '\n' + fails.length + ' FAILED' : '\nALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
