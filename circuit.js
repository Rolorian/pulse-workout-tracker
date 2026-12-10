/* Pulse — Circuit mode.
   Work/rest intervals through a list of moves, a longer break between rounds, repeat until you stop.
   Styles: classic circuit, Tabata (20/10), EMOM, AMRAP, 40/20, 30/30, pyramid and goal-based circuits.
   Timing is timestamp-based so it never drifts; it auto-pauses if you leave the app.
   Save data: pulse-circuit-v1. New fields are optional, so older saves load unchanged. */
(function () {
  const G = (window.G = window.G || {});
  const CKEY = 'pulse-circuit-v1';
  let C;
  try { C = JSON.parse(localStorage.getItem(CKEY) || 'null'); } catch (e) { C = null; }
  if (!C || typeof C !== 'object') C = {};
  C.cfg = Object.assign({ preset: 'full', work: 20, rest: 20, brk: 60, rounds: 0, voice: true, custom: null,
    level: 'normal', warm: false, cool: false, cap: 12, goal: 'burn' }, C.cfg || {});
  if (!Array.isArray(C.history)) C.history = [];
  if (!C.last || typeof C.last !== 'object') C.last = {}; // last reps per exercise, for "beat last time"
  if (!Array.isArray(C.saved)) C.saved = []; // your saved circuits
  const save = () => localStorage.setItem(CKEY, JSON.stringify(C));
  G.circuitState = () => C;

  // `format` changes how the timer runs; `set` is the timing the style starts with; `good` says what it is for.
  const PRESETS = {
    full: { name: 'Full Body Blast', icon: '🔥', good: 'All-round fitness: every muscle, steady pace.', list: ['Jumping jacks', 'Squats', 'Press-ups', 'Mountain climbers', 'Lunges', 'Plank', 'Burpees'] },
    quick: { name: 'Quick Burn', icon: '⚡', good: 'Short on time? A fast 5-move blast.', list: ['High knees', 'Squats', 'Press-ups', 'Sit-ups', 'Burpees'] },
    legs: { name: 'Legs & Core', icon: '🦵', good: 'Stronger legs and a solid core.', list: ['Jump squats', 'Lunges', 'Glute bridges', 'Flutter kicks', 'Wall sit', 'Bicycle crunches'] },
    upper: { name: 'Upper Body', icon: '💪', good: 'Chest, arms and back, no kit needed.', list: ['Press-ups', 'Tricep dips', 'Pike push-ups', 'Superman', 'Diamond push-ups', 'Door frame rows'] },
    cardio: { name: 'Cardio Storm', icon: '🌪️', good: 'Heart rate up, maximum sweat.', list: ['Jumping jacks', 'High knees', 'Skater jumps', 'Mountain climbers', 'Burpees', 'Sprints'] },
    tabata: { name: 'Tabata', icon: '⏱️', format: 'tabata', good: '4 minutes, all-out: 20s max effort, 10s rest, ×8. Big fitness gains in little time.',
      list: ['Burpees', 'Jump squats', 'Mountain climbers', 'High knees'], set: { work: 20, rest: 10, brk: 60, rounds: 2 } },
    emom: { name: 'EMOM', icon: '⏰', format: 'emom', good: 'Every minute on the minute: do the reps, rest for what is left. Builds pace and power.',
      list: ['Squats', 'Press-ups', 'Sit-ups', 'Burpees'], set: { work: 60, rest: 0, brk: 0, rounds: 3 } },
    amrap: { name: 'AMRAP', icon: '🏁', format: 'amrap', good: 'As many rounds as possible before the clock runs out. Beat your score next time.',
      list: ['Press-ups', 'Squats', 'Sit-ups'], set: { work: 0, rest: 0, brk: 0, rounds: 0 } },
    s4020: { name: '40/20 Burner', icon: '🥵', good: 'Long work, short rest: builds stamina and burns fat.',
      list: ['Squats', 'Press-ups', 'Mountain climbers', 'Lunges', 'Burpees', 'Plank'], set: { work: 40, rest: 20, brk: 60, rounds: 3 } },
    s3030: { name: '30/30 Steady', icon: '🌤️', good: 'Equal work and rest: great for beginners and easy days.',
      list: ['Jumping jacks', 'Squats', 'Press-ups', 'Glute bridges', 'Sit-ups', 'High knees'], set: { work: 30, rest: 30, brk: 60, rounds: 3 } },
    pyramid: { name: 'Pyramid', icon: '🔺', format: 'pyramid', good: 'Work climbs 20→50s then back down. Tough middle, easier finish.',
      list: ['Jumping jacks', 'Squats', 'Press-ups', 'Burpees', 'Lunges', 'Mountain climbers', 'High knees'], set: { rest: 15, brk: 60, rounds: 2 } },
    goal: { name: 'For my goal', icon: '🎯', good: 'Built from your goal and training style.', list: null },
    random: { name: 'Random Full Body', icon: '🎲', good: 'A fresh full-body mix every round.', list: null },
    custom: { name: 'My Circuit', icon: '⭐', good: 'Your own moves, in your order.', list: null }
  };
  G.CIRCUIT_PRESETS = PRESETS;

  const GOALS = {
    burn: { name: '🔥 Burn fat', cats: ['cardio', 'legs', 'cardio', 'core', 'chest', 'cardio'], set: { work: 40, rest: 20, brk: 60 } },
    strength: { name: '💪 Strength', cats: ['chest', 'legs', 'back', 'arms', 'core', 'legs'], set: { work: 45, rest: 30, brk: 90 } },
    endurance: { name: '🫀 Endurance', cats: ['cardio', 'legs', 'core', 'chest', 'back', 'cardio', 'legs', 'core'], set: { work: 30, rest: 15, brk: 60 } },
    core: { name: '🧱 Core', cats: ['core', 'core', 'cardio', 'core', 'legs', 'core'], set: { work: 30, rest: 20, brk: 60 } }
  };
  const LEVELS = {
    easy: { name: '🙂 Easy', work: 0.75, rest: 1.5, target: 6, note: 'Shorter work, longer rest' },
    normal: { name: '😤 Normal', work: 1, rest: 1, target: 10, note: 'The standard timings' },
    hard: { name: '🔥 Hard', work: 1.25, rest: 0.75, target: 15, note: 'Longer work, shorter rest' }
  };
  const LADDER = [20, 30, 40, 50, 40, 30, 20];
  const WARM = ['March on the spot', 'Arm circles', 'Leg swings', 'Hip circles', 'Torso twists', 'Easy squats'];
  const COOL = ['Quad stretch', 'Hamstring stretch', 'Chest opener', "Child's pose", 'Slow deep breaths'];
  const WARM_SECS = 20, COOL_SECS = 30, AMRAP_TIMED = 30;
  const FMT_NAME = { circuit: 'Circuit', tabata: 'Tabata', emom: 'EMOM', amrap: 'AMRAP', pyramid: 'Pyramid' };

  const meta = (n) => (typeof exMeta === 'function' && exMeta(n)) || pickableExercises().find((e) => e.name === n) || { name: n, icon: '⭐', unit: 'reps' };
  const timed = (n) => { const u = meta(n).unit; return u === 'seconds' || u === 'minutes'; };
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  const fmtOf = (cfg) => (PRESETS[cfg.preset] && PRESETS[cfg.preset].format) || 'circuit';
  function circuitPool() { return pickableExercises().filter((e) => (e.unit === 'reps' || e.unit === 'seconds' || e.unit === 'minutes') && (trainStyle() !== 'bodyweight' || isBodyweight(e.name))); }

  function randomRound() {
    // one move from each body area, shuffled, so every random round is still full-body
    const pool = circuitPool();
    const byCat = {}; pool.forEach((e) => (byCat[e.cat] = byCat[e.cat] || []).push(e.name));
    const order = ['cardio', 'legs', 'chest', 'core', 'legs', 'back', 'cardio'];
    const out = [];
    order.forEach((c) => { const arr = (byCat[c] || []).filter((n) => !out.includes(n)); if (arr.length) out.push(arr[Math.floor(Math.random() * arr.length)]); });
    return out.slice(0, 7);
  }
  // Goal circuits: one move per slot from the right body areas. It changes day to day but is the same all day,
  // so what you preview in Setup is what you get.
  function goalList(goal) {
    const g = GOALS[goal] || GOALS.burn; const pool = circuitPool();
    const byCat = {}; pool.forEach((e) => (byCat[e.cat] = byCat[e.cat] || []).push(e.name));
    const day = Math.floor(Date.now() / 864e5);
    const out = [];
    g.cats.forEach((c, i) => { const arr = (byCat[c] || []).filter((n) => !out.includes(n)); if (arr.length) out.push(arr[(day + i) % arr.length]); });
    return out;
  }
  // Tabata: 8 intervals alternating two moves; each round uses the next pair from the list.
  function tabataBlock(base, round) {
    const n = base.length; if (!n) return [];
    const a = base[((round - 1) * 2) % n], b = base[((round - 1) * 2 + 1) % n];
    return [a, b, a, b, a, b, a, b];
  }
  function listFor(cfg) {
    if (cfg.preset === 'random') return randomRound();
    if (cfg.preset === 'goal') return goalList(cfg.goal);
    if (cfg.preset === 'custom') return (cfg.custom && cfg.custom.length ? cfg.custom : PRESETS.full.list).slice();
    const p = PRESETS[cfg.preset] || PRESETS.full;
    return p.list.filter((n) => pickableExercises().some((e) => e.name === n));
  }
  // The timings the session really uses, after the difficulty level.
  function effective(cfg) {
    const e = Object.assign({}, cfg); const L = LEVELS[cfg.level] || LEVELS.normal;
    e.format = fmtOf(cfg); e.target = L.target;
    if (e.format === 'circuit' || e.format === 'pyramid') {
      e.work = r5(cfg.work * L.work); e.rest = cfg.rest > 0 ? r5(cfg.rest * L.rest) : 0;
      e.ladder = LADDER.map((s) => r5(s * L.work));
    }
    if (e.format === 'tabata') { e.work = 20; e.rest = 10; }
    if (e.format === 'emom') { e.work = 60; e.rest = 0; e.brk = 0; }
    if (e.format === 'amrap') { e.rest = 0; e.brk = 0; e.rounds = 0; e.cap = Number(cfg.cap) || 12; }
    return e;
  }
  function roundSecs(e, n) {
    if (e.format === 'tabata') return 8 * 20 + 7 * 10;
    if (e.format === 'emom') return n * 60;
    const work = e.format === 'pyramid' ? Array.from({ length: n }, (_, i) => e.ladder[i % e.ladder.length]).reduce((a, b) => a + b, 0) : n * e.work;
    return work + (n - 1) * e.rest;
  }
  function totalSecs(e, n) {
    if (e.format === 'amrap') return e.cap * 60;
    if (!e.rounds) return 0;
    return e.rounds * roundSecs(e, n) + (e.rounds - 1) * e.brk;
  }

  // ---------------- audio / voice ----------------
  function beep(kind) {
    try {
      if (typeof settings !== 'undefined' && !settings.sound) return;
      initAudio(); if (!audioCtx) return;
      const n = audioCtx.currentTime; const P = (f, d, t, o) => playNote(f, d, n + t, o);
      if (kind === 'tick') P(880, 0.09, 0, { gain: 0.14 });
      else if (kind === 'go') { P(1175, 0.12, 0, { gain: 0.16 }); P(1568, 0.3, 0.12, { gain: 0.16 }); }
      else if (kind === 'rest') { P(784, 0.14, 0, { gain: 0.14 }); P(523, 0.3, 0.14, { gain: 0.14 }); }
      else if (kind === 'break') { [523, 659, 784, 1047].forEach((f, i) => P(f, 0.18, i * 0.12, { gain: 0.14 })); }
      else if (kind === 'done') playSound('achievement');
    } catch (e) {}
  }
  function say(text) {
    if (!C.cfg.voice || !('speechSynthesis' in window)) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.05; u.pitch = 1; u.lang = 'en-GB'; speechSynthesis.speak(u); } catch (e) {}
  }
  let wake = null;
  async function lockScreen(on) {
    try {
      if (on && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener && wake.addEventListener('release', () => (wake = null)); }
      if (!on && wake) { wake.release(); wake = null; }
    } catch (e) {}
  }

  // ---------------- session state machine ----------------
  // phases: (warm →) ready → work → rest → work … → break → work … (→ cool) → summary
  // AMRAP:  (warm →) ready → amrap (one long timer; tap each move as you finish it) (→ cool) → summary
  let R = null; // running session
  let raf = null;

  const ensure = (n) => (R.totals[n] = R.totals[n] || { reps: 0, secs: 0, sets: 0 });
  function workSecs() { return R.cfg.format === 'pyramid' ? R.cfg.ladder[R.idx % R.cfg.ladder.length] : R.cfg.work; }

  function start(over) {
    const cfg = effective(Object.assign({}, C.cfg, over || {}));
    const base = listFor(cfg);
    if (base.length < 2) { showToast('Add at least 2 exercises to your circuit'); return; }
    const list = cfg.format === 'tabata' ? tabataBlock(base, 1) : base;
    initAudio && initAudio();
    R = { cfg, base, list, round: 1, idx: 0, phase: 'ready', end: 0, dur: 10, paused: false, remain: 0,
      totals: {}, perRound: [{}], started: Date.now(), activeMs: 0, lastTick: Date.now(), lastBeep: null, pending: null, intervals: 0,
      wi: 0, ci: 0, taps: [], result: null, cooled: false };
    list.forEach(ensure);
    G.closeSheet && G.closeSheet(true);
    if (cfg.warm) { setPhase('warm', WARM_SECS); say(`Warm up. ${WARM[0]}`); }
    else { setPhase('ready', 10); say(`Get ready. First up, ${list[0]}`); }
    openPlayer();
    lockScreen(true);
    loop();
  }

  function setPhase(phase, secs) { R.phase = phase; R.dur = secs; R.end = Date.now() + secs * 1000; R.lastBeep = null; }
  function goWork(words) { setPhase('work', workSecs()); beep('go'); haptic('heavy'); say(words); }

  function newRound() {
    R.round++; R.idx = 0; R.perRound.push({});
    if (R.cfg.preset === 'random') R.list = randomRound();
    if (R.cfg.format === 'tabata') R.list = tabataBlock(R.base, R.round);
    R.list.forEach(ensure);
    goWork(`Round ${R.round}. ${R.list[0]}`);
  }

  function next() {
    const cfg = R.cfg;
    if (R.phase === 'warm') {
      R.wi++;
      if (R.wi < WARM.length) { setPhase('warm', WARM_SECS); beep('tick'); say(WARM[R.wi]); }
      else { R.activeMs = 0; setPhase('ready', 5); beep('break'); say(`Warm-up done. First up, ${R.list[0]}`); }
    } else if (R.phase === 'cool') {
      R.ci++;
      if (R.ci < COOL.length) { setPhase('cool', COOL_SECS); beep('tick'); say(COOL[R.ci]); }
      else { summary(); return; }
    } else if (R.phase === 'ready') {
      if (cfg.format === 'amrap') { setPhase('amrap', cfg.cap * 60); beep('go'); haptic('heavy'); say(`Go! As many rounds as you can. ${R.list[0]}`); }
      else goWork(R.list[R.idx]);
    } else if (R.phase === 'amrap') {
      finish(); return;
    } else if (R.phase === 'work') {
      // finished an interval: record it, then ask for reps during the rest
      const n = R.list[R.idx];
      R.intervals++;
      ensure(n).sets++;
      if (timed(n)) { R.totals[n].secs += R.dur; R.pending = null; }
      else if (cfg.format === 'emom') { R.pending = { name: n, reps: cfg.target, round: R.round, auto: true }; }
      else {
        const guess = (R.perRound[R.round - 2] && R.perRound[R.round - 2][n]) || C.last[n] || 10;
        R.pending = { name: n, reps: guess, round: R.round };
      }
      const lastInRound = R.idx === R.list.length - 1;
      if (lastInRound) {
        if (cfg.rounds && R.round >= cfg.rounds) { finish(); return; }
        if (cfg.brk > 0) {
          setPhase('break', cfg.brk); beep('break'); haptic('levelup');
          say(`Round ${R.round} done. Take a breather.`);
          G.confetti && G.confetti(60);
        } else { commitPending(); newRound(); }
      } else if (cfg.rest > 0) {
        setPhase('rest', cfg.rest); beep('rest'); haptic('medium');
        say(`Rest. Next, ${R.list[R.idx + 1]}`);
      } else { commitPending(); R.idx++; goWork(R.list[R.idx]); }
    } else if (R.phase === 'rest') {
      commitPending(); R.idx++; goWork('Go');
    } else if (R.phase === 'break') {
      commitPending(); newRound();
    }
    renderPlayer(true);
  }

  function commitPending() {
    if (!R || !R.pending) return;
    const p = R.pending;
    ensure(p.name).reps += p.reps;
    const pr = R.perRound[p.round - 1] || (R.perRound[p.round - 1] = {});
    pr[p.name] = (pr[p.name] || 0) + p.reps;
    if (!p.auto) C.last[p.name] = p.reps;
    R.pending = null;
  }

  // AMRAP: tap when you finish the move in front of you
  function amrapTap(undo) {
    if (!R || R.phase !== 'amrap') return;
    if (undo) {
      const t = R.taps.pop(); if (!t) return;
      const T = R.totals[t.name]; T.sets--; if (t.secs) T.secs -= t.secs; else T.reps -= t.reps;
      R.round = t.round; R.idx = t.idx; R.intervals--;
    } else {
      const n = R.list[R.idx]; const isT = timed(n);
      const t = { name: n, round: R.round, idx: R.idx, reps: isT ? 0 : R.cfg.target, secs: isT ? AMRAP_TIMED : 0 };
      R.taps.push(t); ensure(n).sets++; if (isT) R.totals[n].secs += t.secs; else R.totals[n].reps += t.reps;
      R.intervals++; R.idx++;
      if (R.idx >= R.list.length) { R.idx = 0; R.round++; beep('break'); haptic('levelup'); say(`Round ${R.round - 1} done. Keep going.`); G.confetti && G.confetti(40); }
      else { beep('tick'); haptic('medium'); }
    }
    renderPlayer(true);
  }

  function loop() {
    if (!R) return;
    const now = Date.now();
    if (!R.paused) {
      R.activeMs += now - R.lastTick;
      const left = (R.end - now) / 1000;
      const whole = Math.ceil(left);
      if (whole <= 3 && whole >= 1 && R.lastBeep !== whole && (R.phase !== 'work' || R.dur > 5)) { R.lastBeep = whole; beep('tick'); if (R.phase !== 'work') haptic('light'); }
      if (R.phase === 'amrap' && !R.saidHalf && left <= R.dur / 2 && R.dur >= 240) { R.saidHalf = true; say('Halfway'); }
      if (R.phase === 'amrap' && !R.saidMin && whole <= 60 && whole > 55 && R.dur > 90) { R.saidMin = true; say('One minute left'); }
      if (left <= 0) next();
      renderPlayer(false);
    }
    R && (R.lastTick = now);
    raf = requestAnimationFrame(loop);
  }

  function pause(on) {
    if (!R || !R.end) return;
    if (on === undefined) on = !R.paused;
    if (on && !R.paused) { R.paused = true; R.remain = R.end - Date.now(); try { speechSynthesis.cancel(); } catch (e) {} }
    else if (!on && R.paused) { R.paused = false; R.end = Date.now() + R.remain; R.lastTick = Date.now(); }
    renderPlayer(true);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && R && !R.paused) pause(true); if (document.visibilityState === 'visible' && R) lockScreen(true); });

  function skip() {
    if (!R) return;
    if (R.phase === 'warm') R.wi = WARM.length - 1; // skip the whole warm-up
    if (R.phase === 'rest' || R.phase === 'break') commitPending();
    R.end = Date.now(); if (R.paused) { R.paused = false; R.lastTick = Date.now(); }
  }
  function addTime(s) { if (!R) return; if (R.paused) R.remain += s * 1000; else R.end += s * 1000; R.dur += s; renderPlayer(true); }

  // ---------------- player UI ----------------
  function openPlayer() {
    let el = document.getElementById('circuitPlayer');
    if (!el) { el = document.createElement('div'); el.id = 'circuitPlayer'; document.body.appendChild(el); }
    el.className = 'cp open';
    renderPlayer(true);
  }
  function closePlayer() { const el = document.getElementById('circuitPlayer'); if (el) el.remove(); cancelAnimationFrame(raf); lockScreen(false); }

  const PHASE = { ready: ['GET READY', '#ffd23f'], work: ['WORK', 'var(--accent)'], rest: ['REST', '#5aa8ff'], break: ['ROUND BREAK', '#b48cff'],
    warm: ['WARM-UP', '#ff9f43'], cool: ['COOL-DOWN', '#3ddc97'], amrap: ['AMRAP', 'var(--accent)'] };
  const howTo = (n) => (n && typeof howToHtml === 'function' ? howToHtml(n) : '');

  function renderPlayer(full) {
    const el = document.getElementById('circuitPlayer'); if (!el || !R) return;
    const left = R.paused ? R.remain / 1000 : (R.end - Date.now()) / 1000;
    const pct = Math.max(0, Math.min(1, left / R.dur));
    const totalReps = Object.values(R.totals).reduce((a, t) => a + t.reps, 0) + (R.pending ? R.pending.reps : 0);
    const amrap = R.phase === 'amrap';
    const showSecs = (s) => (amrap ? fmt(s) : Math.max(0, Math.ceil(s)));
    if (!full && el.querySelector('#cpSecs')) {
      el.querySelector('#cpSecs').textContent = showSecs(left);
      el.querySelector('#cpRing').style.strokeDashoffset = String(565.5 * (1 - pct));
      el.querySelector('#cpElapsed').textContent = fmt(R.activeMs / 1000);
      el.classList.toggle('final3', Math.ceil(left) <= 3 && (R.phase === 'work' || amrap));
      return;
    }
    const [label, color] = PHASE[R.phase];
    const cfg = R.cfg;
    const warmCool = R.phase === 'warm' || R.phase === 'cool';
    const cur = R.list[R.idx]; const nxt = R.phase === 'work' ? R.list[R.idx + 1] : null;
    const showEx = R.phase === 'rest' ? R.list[R.idx + 1] : R.phase === 'break' ? (cfg.format === 'tabata' ? tabataBlock(R.base, R.round + 1)[0] : cfg.preset === 'random' ? null : R.list[0]) : cur;
    const m = meta(showEx || cur);
    let mid = '';
    if (R.pending && !R.pending.auto) {
      const p = R.pending; const last = C.last[p.name];
      mid = `<div class="cp-reps"><div class="cp-q">How many <b>${esc(p.name)}</b>?</div>
        <div class="cp-stepper"><button data-d="-5">−5</button><button data-d="-1">−</button><span id="cpRepN">${p.reps}</span><button data-d="1">+</button><button data-d="5">+5</button></div>
        <div class="muted">${R.perRound[p.round - 2] && R.perRound[p.round - 2][p.name] != null ? `Last round: ${R.perRound[p.round - 2][p.name]}` : last != null ? `Last time: ${last}` : 'Tap to adjust: saves automatically'}</div></div>`;
    }
    if (R.phase === 'break') {
      const rr = R.perRound[R.round - 1] || {};
      const rnd = Object.values(rr).reduce((a, b) => a + b, 0) + (R.pending ? R.pending.reps : 0);
      mid += `<div class="cp-round">Round ${R.round} · ${rnd} reps · next: ${esc(cfg.preset === 'random' ? 'a new random set' : showEx || '')}</div>`;
    }
    if (amrap) {
      mid = `<div class="cp-amrap"><div class="cp-score">Score: <b>${R.round - 1}</b> rounds + <b>${R.idx}</b> moves</div>
        <div class="cp-alist">${R.list.map((n, i) => `<span class="${i === R.idx ? 'cur' : i < R.idx ? 'done' : ''}">${meta(n).icon} ${timed(n) ? AMRAP_TIMED + 's' : cfg.target} ${esc(n)}</span>`).join('')}</div>
        <button class="gbtn" id="cpTap">✅ Done: ${esc(cur)}</button>
        ${R.taps.length ? '<button class="gbtn ghost sm" id="cpUndo">↩ Undo last tap</button>' : ''}</div>`;
    }
    const what = R.phase === 'break' ? 'Breathe. Shake it out.'
      : R.phase === 'warm' ? WARM[R.wi] : R.phase === 'cool' ? COOL[R.ci]
      : amrap ? `${timed(cur) ? AMRAP_TIMED + 's' : cfg.target} × ${esc(cur)}`
      : (R.phase === 'rest' ? 'Next: ' : '') + esc(showEx || '') + (cfg.format === 'emom' && R.phase === 'work' && !timed(cur) ? ` × ${cfg.target}` : '');
    const tip = R.phase === 'work' && cfg.format === 'emom' ? `<div class="cp-next">Do ${timed(cur) ? 'it' : cfg.target + ' reps'}, then rest until the minute is up</div>` : '';
    const upNext = warmCool ? `<div class="cp-next">${R.phase === 'warm' ? (WARM[R.wi + 1] ? 'Next: ' + WARM[R.wi + 1] : 'Then: get ready') : COOL[R.ci + 1] ? 'Next: ' + COOL[R.ci + 1] : 'Last stretch'}</div>`
      : R.phase === 'work' && nxt ? `<div class="cp-next">Up next: ${meta(nxt).icon} ${esc(nxt)}</div>` : R.phase === 'work' ? `<div class="cp-next">Last move of the round 💥</div>` : '';
    // the how-to card shows while you can read it: before the move, during rests and breaks
    const guide = (R.phase === 'ready' || R.phase === 'rest' || R.phase === 'break') && showEx ? howTo(showEx) : '';
    const topRight = R.phase === 'warm' ? `warm-up ${R.wi + 1}/${WARM.length}` : R.phase === 'cool' ? `cool-down ${R.ci + 1}/${COOL.length}`
      : R.phase === 'break' ? 'break' : amrap ? `${cfg.cap} min cap` : `move ${Math.min(R.idx + 1 + (R.phase === 'rest' ? 1 : 0), R.list.length)}/${R.list.length}`;
    el.style.setProperty('--pc', color);
    el.innerHTML = `
      <div class="cp-top"><span>${FMT_NAME[cfg.format]} · Round <b>${R.round}</b>${cfg.rounds ? '/' + cfg.rounds : ''} · ${topRight}</span><span>⏱ <b id="cpElapsed">${fmt(R.activeMs / 1000)}</b> · ${totalReps} reps</span></div>
      <div class="cp-phase">${label}${R.paused ? ' · PAUSED' : ''}</div>
      <div class="cp-ringbox${amrap ? ' sm' : ''}">
        <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="90" class="trk"/><circle id="cpRing" cx="100" cy="100" r="90" class="prog" style="stroke-dashoffset:${565.5 * (1 - pct)}"/></svg>
        <div class="cp-center"><div class="cp-ico">${R.phase === 'break' ? '☕' : warmCool ? (R.phase === 'warm' ? '🔥' : '🧘') : m.icon}</div><div id="cpSecs" class="cp-secs">${showSecs(left)}</div></div>
      </div>
      <div class="cp-ex">${what}</div>
      ${tip}${upNext}
      ${mid}
      ${guide ? `<div class="cp-howto">${guide}</div>` : ''}
      <div class="cp-btns">
        <button class="gbtn ghost" id="cpPause">${R.paused ? '▶ Resume' : '⏸ Pause'}</button>
        ${R.phase === 'break' || R.phase === 'rest' ? `<button class="gbtn ghost" id="cpAdd">+${R.phase === 'break' ? 30 : 10}s</button>` : ''}
        ${amrap ? '' : `<button class="gbtn ghost" id="cpSkip">⏭ ${R.phase === 'warm' ? 'Skip warm-up' : 'Skip'}</button>`}
        <button class="gbtn danger" id="cpEnd">■ ${R.phase === 'cool' ? 'Done' : 'Finish'}</button>
      </div>
      ${amrap || warmCool ? '' : `<div class="cp-dots">${R.list.map((n, i) => `<span class="${i < R.idx || (i === R.idx && R.phase !== 'work' && R.phase !== 'ready') ? 'done' : i === R.idx && R.phase === 'work' ? 'cur' : ''}" title="${escAttr(n)}">${meta(n).icon}</span>`).join('')}</div>`}
      <button class="cp-voice" id="cpVoice" aria-label="Voice coach">${C.cfg.voice ? '🗣️' : '🔇'}</button>`;
    el.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { if (!R.pending) return; R.pending.reps = Math.max(0, R.pending.reps + Number(b.dataset.d)); const s = el.querySelector('#cpRepN'); if (s) s.textContent = R.pending.reps; haptic('selection'); G.sfx && G.sfx('tick'); }));
    el.querySelector('#cpPause').onclick = () => pause();
    const sk = el.querySelector('#cpSkip'); if (sk) sk.onclick = skip;
    const add = el.querySelector('#cpAdd'); if (add) add.onclick = () => addTime(R.phase === 'break' ? 30 : 10);
    const tap = el.querySelector('#cpTap'); if (tap) tap.onclick = () => amrapTap(false);
    const un = el.querySelector('#cpUndo'); if (un) un.onclick = () => amrapTap(true);
    el.querySelector('#cpEnd').onclick = () => {
      if (R.phase === 'cool') { summary(); return; }
      if (confirm('Finish the circuit and save it?')) finish();
    };
    el.querySelector('#cpVoice').onclick = () => { C.cfg.voice = !C.cfg.voice; save(); if (!C.cfg.voice) try { speechSynthesis.cancel(); } catch (e) {} renderPlayer(true); };
  }

  // ---------------- finish & save ----------------
  function computeResult(s) {
    let roundsDone;
    if (s.cfg.format === 'amrap') roundsDone = s.round - 1;
    else {
      // a part-finished last round counts once at least half its moves are done
      const movesDone = s.idx + (s.phase === 'work' || s.phase === 'ready' || s.phase === 'warm' ? 0 : 1);
      roundsDone = s.round - 1 + (s.phase === 'break' || (s.phase !== 'warm' && movesDone >= Math.ceil(s.list.length / 2)) ? 1 : 0);
      if (s.cfg.rounds) roundsDone = Math.min(roundsDone, s.cfg.rounds);
    }
    return { roundsDone, moves: s.cfg.format === 'amrap' ? s.idx : 0, secs: Math.round(s.activeMs / 1000), totals: Object.entries(s.totals).filter(([, t]) => t.sets > 0) };
  }

  // Ends the work part. With cool-down on, the stretches run first, then the summary.
  function finish() {
    if (!R) return;
    commitPending();
    if (!R.result) R.result = computeResult(R);
    if (R.cfg.cool && !R.cooled) {
      R.cooled = true; R.ci = 0; R.paused = false; R.lastTick = Date.now();
      setPhase('cool', COOL_SECS); beep('break'); say(`Great work. Cool down. ${COOL[0]}`);
      renderPlayer(true); return;
    }
    summary();
  }

  function key(rec) { return (rec.fmt === 'amrap' ? `amrap:${rec.cap}:` : '') + (rec.name || (PRESETS[rec.preset] || {}).name || rec.preset || 'circuit'); }
  function scoreOf(rec) { return rec.fmt === 'amrap' ? (rec.score ? rec.score.r * 100 + rec.score.m : 0) : (rec.rounds || 0) * 10000 + (rec.reps || 0); }
  function scoreText(rec) { return rec.fmt === 'amrap' && rec.score ? `${rec.score.r} rounds + ${rec.score.m}` : `${rec.rounds} round${rec.rounds === 1 ? '' : 's'}`; }
  function circuitName(cfg) { return cfg.preset === 'custom' ? (cfg.customName || PRESETS.custom.name) : cfg.preset === 'goal' ? `${PRESETS.goal.name}: ${(GOALS[cfg.goal] || GOALS.burn).name.replace(/^\S+\s/, '')}` : (PRESETS[cfg.preset] || PRESETS.full).name; }
  function recordsBy() {
    const best = {};
    C.history.forEach((h) => { const k = key(h); if (!best[k] || scoreOf(h) > scoreOf(best[k])) best[k] = h; });
    return best;
  }

  // A simple next step, from this session against the last one of the same circuit.
  function suggestion(rec, prev, cfg) {
    if (rec.fmt === 'amrap') {
      const target = rec.score.r + 1;
      return prev && prev.score && scoreOf(rec) > scoreOf(prev) ? `New best. Next time aim for ${target} full rounds.` : `Next time aim for ${target} full rounds in ${rec.cap} minutes.`;
    }
    const planned = cfg.rounds; const level = cfg.level || 'normal';
    if (planned && rec.rounds >= planned) {
      if (prev && rec.reps < prev.reps * 0.85) return 'Fewer reps than last time. That is fine: rest well and go again.';
      if (level === 'easy') return 'You finished every round. Try Normal difficulty next time.';
      if (level === 'normal') return 'You finished every round. Try Hard, or add a round next time.';
      return `Beast. Add a round next time (${planned + 1}).`;
    }
    if (!planned && rec.rounds) return `Next time try to beat ${rec.rounds} round${rec.rounds === 1 ? '' : 's'}.`;
    if (planned && rec.rounds < planned) return level === 'easy' ? 'Good effort. Repeat this one until it feels easier.' : 'Tough one. Try Easy difficulty or one round fewer next time.';
    return 'Every session counts. Go again soon.';
  }

  function summary() {
    if (!R) return;
    cancelAnimationFrame(raf); lockScreen(false);
    try { speechSynthesis.cancel(); } catch (e) {}
    const s = R; R = null;
    const res = s.result || computeResult(s);
    const { roundsDone, totals } = res;
    const fmtName = s.cfg.format;
    const reps = totals.reduce((a, [, t]) => a + t.reps, 0);
    const name = circuitName(s.cfg);
    const draft = { fmt: fmtName, name, cap: s.cfg.cap, rounds: roundsDone, reps, score: { r: roundsDone, m: res.moves } };
    const prev = C.history.find((h) => key(h) === key(draft));
    const tip = suggestion(draft, prev, s.cfg);
    const vs = prev ? (fmtName === 'amrap' ? `Last time: ${scoreText(prev)}` : `Last time: ${prev.rounds} rounds · ${prev.reps} reps${reps !== prev.reps ? ` (${reps > prev.reps ? '+' : ''}${reps - prev.reps})` : ''}`) : 'First time doing this one 🎉';
    beep('done'); say('Circuit complete. Great work.');
    const el = document.getElementById('circuitPlayer'); if (!el) return;
    el.style.setProperty('--pc', 'var(--gold)');
    el.innerHTML = `<div class="cp-sum">
      <div class="cp-phase">${fmtName === 'amrap' ? 'TIME!' : 'CIRCUIT COMPLETE'}</div>
      <div class="cp-big">${fmtName === 'amrap' ? `${roundsDone} rounds + ${res.moves}` : `${roundsDone} round${roundsDone === 1 ? '' : 's'}`} · ${fmt(res.secs)}</div>
      <div class="muted">${esc(name)} · ${s.intervals} ${fmtName === 'amrap' ? 'moves' : 'intervals'} · ${reps} reps</div>
      <div class="cp-vs">${esc(vs)}</div>
      <div class="cp-tip">💡 ${esc(tip)}</div>
      <div class="muted" style="margin-top:8px">Adjust anything below before saving</div>
      <div class="cp-list">${totals.map(([n, t]) => `<div class="cp-row" data-n="${escAttr(n)}"><span>${meta(n).icon} ${esc(n)}</span>
        ${timed(n) ? `<b>${t.secs}s</b>` : `<div class="cp-mini"><button data-dd="-1">−</button><b>${t.reps}</b><button data-dd="1">+</button></div>`}</div>`).join('') || '<div class="empty">Nothing logged</div>'}</div>
      <div class="cp-btns"><button class="gbtn" id="cpSave">💾 Save circuit</button><button class="gbtn ghost" id="cpDiscard">Discard</button></div></div>`;
    G.fireworks && G.fireworks(3);
    el.querySelectorAll('.cp-row').forEach((row) => row.querySelectorAll('[data-dd]').forEach((b) => (b.onclick = () => {
      const t = s.totals[row.dataset.n]; t.reps = Math.max(0, t.reps + Number(b.dataset.dd)); row.querySelector('b').textContent = t.reps; haptic('selection');
    })));
    el.querySelector('#cpDiscard').onclick = () => { if (confirm('Discard this circuit?')) closePlayer(); };
    el.querySelector('#cpSave').onclick = () => save_(s, totals, roundsDone, res, tip);
  }

  function save_(s, totals, roundsDone, res, tip) {
    res = res || { moves: 0, secs: Math.round(s.activeMs / 1000) };
    const today = dateKey(new Date()); const time = new Date().toTimeString().slice(0, 5);
    const bonus = 1.25 * ((G.stats && G.stats().xpMult) || 1); // circuit bonus XP on top of gear/potions
    let id = Date.now();
    totals.forEach(([n, t]) => {
      const m = meta(n);
      if (timed(n)) {
        if (!t.secs) return;
        const each = Math.round(t.secs / Math.max(1, t.sets)); // seconds per interval (pyramids vary)
        workouts.push({ id: id++, exercise: n, amount: m.unit === 'minutes' ? Math.round(each / 60 * 100) / 100 : each, sets: t.sets, unit: m.unit,
          date: today, time, isPR: false, feeling: '💪', notes: `🔁 Circuit · ${t.sets}×${each}s`, weight: null, category: null, bonus, circuit: true });
      } else {
        if (!t.reps) return;
        workouts.push({ id: id++, exercise: n, amount: t.reps, sets: 1, unit: 'reps', date: today, time, isPR: false, feeling: '💪',
          notes: `🔁 Circuit · ${t.sets} ${s.cfg.format === 'amrap' || s.cfg.format === 'emom' ? 'set' : 'round'}${t.sets > 1 ? 's' : ''}`, weight: null, category: null, bonus, circuit: true });
      }
    });
    const reps = totals.reduce((a, [, t]) => a + t.reps, 0);
    const fmtName = s.cfg.format || 'circuit';
    // `rounds` feeds quests, the village and coin rewards. An AMRAP "round" can be a few seconds long, so it counts
    // one round per 4 minutes worked instead, which keeps rewards in line with a normal circuit.
    const rewardRounds = fmtName === 'amrap' ? Math.floor(res.secs / 240) : roundsDone;
    const rec = { date: today, t: Date.now(), rounds: rewardRounds, secs: res.secs, reps, preset: s.cfg.preset,
      fmt: fmtName, name: circuitName(s.cfg), level: s.cfg.level || 'normal' };
    if (fmtName === 'amrap') { rec.cap = s.cfg.cap; rec.score = { r: roundsDone, m: res.moves }; }
    const prevBest = C.history.filter((h) => key(h) === key(rec)).reduce((a, h) => Math.max(a, scoreOf(h)), -1);
    C.history.unshift(rec); C.history = C.history.slice(0, 200);
    C.hint = tip ? { text: tip, t: Date.now() } : null;
    save();
    closePlayer();
    persist();
    if (G.reward && rewardRounds > 0) G.reward({ coins: Math.round(40 * rewardRounds * (1 + 0.25 * (G.talent ? G.talent('steady') : 0))), gems: rewardRounds >= 5 ? 1 : 0 }, { label: `🔁 Circuit bonus (${rewardRounds} rounds):` });
    if (prevBest >= 0 && scoreOf(rec) > prevBest && (rec.rounds > 0 || rec.fmt === 'amrap')) setTimeout(() => { showToast(`🏆 New best on ${rec.name}: ${scoreText(rec)}!`); G.confetti && G.confetti(140); }, 1200);
    G.emit && G.emit('circuit', rec);
  }

  // ---------------- setup sheet ----------------
  // Styles, goal circuits and saved circuits bring their own timing; going back to a plain circuit restores yours.
  const styled = (cfg) => !!((PRESETS[cfg.preset] || {}).set || cfg.preset === 'goal' || (cfg.preset === 'custom' && cfg.customName));
  const stash = (cfg) => { cfg.stash = { work: cfg.work, rest: cfg.rest, brk: cfg.brk, rounds: cfg.rounds }; };
  function chooseP(cfg, k) {
    const to = PRESETS[k]; if (!to) return;
    const was = styled(cfg);
    if (!was && (to.set || k === 'goal')) stash(cfg);
    if (to.set) Object.assign(cfg, to.set);
    else if (k === 'goal') Object.assign(cfg, (GOALS[cfg.goal] || GOALS.burn).set);
    else if (was && cfg.stash) Object.assign(cfg, cfg.stash);
    cfg.preset = k;
    if (k !== 'custom') cfg.customName = null;
  }
  G.circuitChoose = (k) => { chooseP(C.cfg, k); save(); };

  function historyHtml() {
    if (!C.history.length) return '<div class="muted">No circuits yet. Your results and records will show here.</div>';
    const best = recordsBy();
    const recs = Object.values(best).sort((a, b) => b.t - a.t).slice(0, 8);
    return `<div class="cs-sub">🏆 Records</div>${recs.map((h) => `<div class="cs-hrow"><span>${esc(h.name || (PRESETS[h.preset] || {}).name || 'Circuit')}${h.fmt === 'amrap' ? ` <span class="muted">(${h.cap} min)</span>` : ''}</span><b>${esc(scoreText(h))}${h.fmt === 'amrap' ? '' : ` · ${h.reps} reps`}</b></div>`).join('')}
      <div class="cs-sub">🕘 Recent</div>${C.history.slice(0, 8).map((h) => `<div class="cs-hrow"><span>${esc(h.date)} · ${esc(h.name || (PRESETS[h.preset] || {}).name || 'Circuit')}</span><span class="muted">${esc(scoreText(h))} · ${fmt(h.secs)}</span></div>`).join('')}`;
  }

  function setup() {
    const cfg = C.cfg;
    const draw = () => {
      const e = effective(cfg); const f = e.format;
      const base = cfg.preset === 'random' ? null : listFor(cfg);
      const n = base ? base.length : 7;
      const p = PRESETS[cfg.preset] || PRESETS.full;
      const chips = (keys) => keys.map((k) => `<button class="chip ${cfg.preset === k ? 'on' : ''}" data-p="${k}">${PRESETS[k].icon} ${PRESETS[k].name}</button>`).join('');
      const opt = (k, l, opts, show) => `<div><div class="muted">${l}</div><div class="cs-opts">${opts.map((o) => `<button class="chip ${cfg[k] === o ? 'on' : ''}" data-k="${k}" data-v="${o}">${show ? show(o) : o + 's'}</button>`).join('')}</div></div>`;
      const rounds = (o) => (o ? o : '∞');
      let grid = '';
      if (f === 'circuit') grid = opt('work', 'Work', [15, 20, 30, 40, 45]) + opt('rest', 'Rest', [10, 15, 20, 30]) + opt('brk', 'Rest between rounds', [0, 30, 60, 90, 120], (o) => (o ? o + 's' : 'none')) + opt('rounds', 'Rounds', [0, 3, 4, 5, 6, 8], rounds);
      else if (f === 'pyramid') grid = opt('rest', 'Rest', [10, 15, 20, 30]) + opt('brk', 'Rest between rounds', [0, 30, 60, 90, 120], (o) => (o ? o + 's' : 'none')) + opt('rounds', 'Rounds', [0, 1, 2, 3, 4], rounds);
      else if (f === 'tabata') grid = opt('rounds', 'Tabatas (4 min each)', [1, 2, 3, 4, 6], String) + opt('brk', 'Rest between Tabatas', [30, 60, 90, 120]);
      else if (f === 'emom') grid = opt('rounds', `Rounds (1 round = ${n} min)`, [2, 3, 4, 5], String);
      else if (f === 'amrap') grid = opt('cap', 'Time cap', [5, 8, 10, 12, 15, 20], (o) => o + ' min');
      const levelNote = f === 'tabata' ? 'Tabata is always 20s on / 10s off. Difficulty is how hard you push.'
        : f === 'emom' || f === 'amrap' ? `${e.target} reps of each move (timed moves: ${f === 'amrap' ? AMRAP_TIMED + 's' : 'the full minute'})`
        : `${LEVELS[cfg.level].note}${f === 'pyramid' ? ` · work ${e.ladder.join('→')}s` : ` · ${e.work}s on / ${e.rest}s off`}`;
      const total = totalSecs(e, n);
      const est = f === 'amrap' ? `Go for <b>${cfg.cap} minutes</b>: score = rounds + moves`
        : `1 round ≈ <b>${fmt(roundSecs(e, n))}</b>${e.brk ? ` + ${e.brk}s rest` : ''}${total ? ` · total ≈ <b>${fmt(total + (cfg.warm ? WARM.length * WARM_SECS : 0) + (cfg.cool ? COOL.length * COOL_SECS : 0))}</b>` : ' · keep going until you tap Finish'}`;
      const html = `<div class="cz-title" style="text-align:left">🔁 Circuit Setup</div>
        <div class="muted cs-lbl">Workouts</div>
        <div class="cs-presets">${chips(['full', 'quick', 'legs', 'upper', 'cardio', 'goal', 'random', 'custom'])}</div>
        <div class="muted cs-lbl">Interval styles</div>
        <div class="cs-presets">${chips(['tabata', 'emom', 'amrap', 's4020', 's3030', 'pyramid'])}</div>
        ${C.saved.length ? `<div class="muted cs-lbl">My saved circuits</div><div class="cs-presets">${C.saved.map((sv, i) => `<span class="cs-saved"><button class="chip ${cfg.preset === 'custom' && cfg.customName === sv.name ? 'on' : ''}" data-load="${i}">⭐ ${esc(sv.name)}</button><button class="cs-x" data-del="${i}" aria-label="Delete ${escAttr(sv.name)}">✕</button></span>`).join('')}</div>` : ''}
        <div class="cs-good">${p.icon} <b>${esc(cfg.preset === 'custom' && cfg.customName ? cfg.customName : p.name)}</b>: ${esc(p.good || '')}</div>
        ${cfg.preset === 'goal' ? `<div class="cs-opts" style="margin-bottom:8px">${Object.entries(GOALS).map(([k, g]) => `<button class="chip ${cfg.goal === k ? 'on' : ''}" data-goal="${k}">${g.name}</button>`).join('')}</div>
          <div class="muted" style="margin-bottom:6px">Uses ${trainStyle() === 'bodyweight' ? 'bodyweight moves only (your training style)' : 'moves from your training style'}. Changes daily.</div>` : ''}
        ${f === 'tabata' ? '<div class="muted" style="margin-bottom:6px">Each Tabata alternates 2 moves (A, B, A, B…). The next Tabata uses the next pair.</div>' : ''}
        ${base ? `<div class="cs-list">${base.map((x, i) => `<div class="cs-item"><span>${meta(x).icon} ${esc(x)}${timed(x) ? ' <span class="muted">(timed)</span>' : ''}</span>
          ${cfg.preset === 'custom' ? `<span><button data-up="${i}" aria-label="Move up">↑</button><button data-rm="${i}" aria-label="Remove">✕</button></span>` : ''}</div>`).join('')}</div>` : '<div class="muted" style="margin:8px 0">A fresh full-body mix every round: cardio, legs, chest, core and back.</div>'}
        ${cfg.preset === 'custom' ? `<div class="row2"><select id="csAdd" class="ex-select" style="flex:1;margin:0">${circuitPool().map((x) => `<option>${esc(x.name)}</option>`).join('')}</select><button class="gbtn sm" id="csAddBtn">+ Add</button></div>
          <button class="gbtn ghost sm" id="csSaveAs" style="margin-top:6px">💾 Save as a named circuit</button>` : `<button class="gbtn ghost sm" id="csCopy" style="margin-top:6px">✏️ Copy into My Circuit to edit</button>`}
        <div class="cs-grid">
          <div><div class="muted">Difficulty</div><div class="cs-opts">${Object.entries(LEVELS).map(([k, l]) => `<button class="chip ${cfg.level === k ? 'on' : ''}" data-lvl="${k}">${l.name}</button>`).join('')}</div><div class="muted cs-note">${levelNote}</div></div>
          ${grid}
        </div>
        <div class="cs-est">${est}</div>
        <label class="cs-voice"><input type="checkbox" id="csWarm" ${cfg.warm ? 'checked' : ''}> 🔥 Warm-up first (2 min)</label>
        <label class="cs-voice"><input type="checkbox" id="csCool" ${cfg.cool ? 'checked' : ''}> 🧘 Cool-down stretches after (2½ min)</label>
        <label class="cs-voice"><input type="checkbox" id="csVoice" ${cfg.voice ? 'checked' : ''}> 🗣️ Voice coach (calls out each move)</label>
        <button class="gbtn" id="csGo">▶ START ${f === 'circuit' ? 'CIRCUIT' : FMT_NAME[f].toUpperCase()}</button>
        <details class="cs-hist"><summary>📈 History &amp; records</summary>${historyHtml()}</details>`;
      const sh = G.sheet(html);
      sh.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { chooseP(cfg, b.dataset.p); save(); draw(); }));
      sh.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { cfg[b.dataset.k] = Number(b.dataset.v); save(); draw(); }));
      sh.querySelectorAll('[data-lvl]').forEach((b) => (b.onclick = () => { cfg.level = b.dataset.lvl; save(); draw(); }));
      sh.querySelectorAll('[data-goal]').forEach((b) => (b.onclick = () => { cfg.goal = b.dataset.goal; Object.assign(cfg, GOALS[cfg.goal].set); save(); draw(); }));
      sh.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { cfg.custom.splice(Number(b.dataset.rm), 1); save(); draw(); }));
      sh.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.up); if (i > 0) { const a = cfg.custom; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); draw(); } }));
      sh.querySelectorAll('[data-load]').forEach((b) => (b.onclick = () => { loadSaved(Number(b.dataset.load)); draw(); }));
      sh.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { const sv = C.saved[Number(b.dataset.del)]; if (sv && confirm(`Delete "${sv.name}"?`)) { C.saved.splice(Number(b.dataset.del), 1); save(); draw(); } }));
      const ab = sh.querySelector('#csAddBtn'); if (ab) ab.onclick = () => { cfg.custom = cfg.custom || []; if (cfg.custom.length >= 12) { showToast('Max 12 moves'); return; } cfg.custom.push(sh.querySelector('#csAdd').value); save(); draw(); };
      const cp = sh.querySelector('#csCopy'); if (cp) cp.onclick = () => { const l = cfg.preset === 'random' ? randomRound() : base; chooseP(cfg, 'custom'); cfg.custom = l; cfg.customName = null; save(); draw(); };
      const sa = sh.querySelector('#csSaveAs'); if (sa) sa.onclick = () => { const nm = prompt('Name this circuit', cfg.customName || 'My Circuit'); if (nm && saveCurrent(nm)) draw(); };
      sh.querySelector('#csWarm').onchange = (ev) => { cfg.warm = ev.target.checked; save(); draw(); };
      sh.querySelector('#csCool').onchange = (ev) => { cfg.cool = ev.target.checked; save(); draw(); };
      sh.querySelector('#csVoice').onchange = (ev) => { cfg.voice = ev.target.checked; save(); };
      sh.querySelector('#csGo').onclick = () => start();
    };
    draw();
  }
  G.circuitSetup = setup;

  // Saved circuits keep moves, timing and difficulty. Saving under an existing name updates it.
  function saveCurrent(name) {
    const cfg = C.cfg;
    name = (typeof cleanName === 'function' ? cleanName(name) : String(name).trim()).slice(0, 30);
    if (!name) return false;
    const list = (cfg.custom && cfg.custom.length ? cfg.custom : listFor(cfg)).slice(0, 12);
    if (list.length < 2) { showToast('Add at least 2 exercises first'); return false; }
    const rec = { name, list, work: cfg.work, rest: cfg.rest, brk: cfg.brk, rounds: cfg.rounds, level: cfg.level };
    const i = C.saved.findIndex((s) => s.name === name);
    if (i >= 0) C.saved[i] = rec;
    else { if (C.saved.length >= 12) { showToast('You can save up to 12 circuits. Delete one first.'); return false; } C.saved.push(rec); }
    cfg.customName = name; save(); showToast(`💾 Saved "${name}"`);
    return true;
  }
  function loadSaved(i) {
    const sv = C.saved[i]; if (!sv) return;
    if (!styled(C.cfg)) stash(C.cfg);
    C.cfg.preset = 'custom';
    Object.assign(C.cfg, { custom: sv.list.slice(), work: sv.work, rest: sv.rest, brk: sv.brk, rounds: sv.rounds, level: sv.level || 'normal', customName: sv.name });
    save();
  }

  // ---------------- Today card ----------------
  function renderCard() {
    const el = document.getElementById('circuitCard'); if (!el) return;
    const p = PRESETS[C.cfg.preset] || PRESETS.full;
    const e = effective(C.cfg);
    const name = circuitName(C.cfg);
    const mine = C.history.filter((h) => (h.name || (PRESETS[h.preset] || {}).name) === name);
    const last = mine[0] || C.history[0];
    const best = recordsBy()[key({ fmt: e.format, name, cap: e.cap })];
    const todayRounds = C.history.filter((h) => h.date === dateKey(new Date())).reduce((a, h) => a + h.rounds, 0);
    const timing = e.format === 'amrap' ? `${e.cap} min · max rounds` : e.format === 'emom' ? `every minute · ${e.target} reps`
      : e.format === 'pyramid' ? `${e.ladder[0]}→${Math.max(...e.ladder)}s · ${e.rest}s off` : `${e.work}s on · ${e.rest}s off${e.brk ? ` · ${e.brk}s break` : ''}`;
    const hint = C.hint && Date.now() - C.hint.t < 7 * 864e5 ? `<div class="cc-hint">💡 ${esc(C.hint.text)}</div>` : '';
    el.innerHTML = `<div class="card circuit-card"><div class="cardhead"><h2>🔁 Circuit</h2><span class="muted">${timing}</span></div>
      <div class="cc-row"><div class="cc-ico">${p.icon}</div><div style="flex:1"><div class="cc-name">${esc(name)}${C.cfg.level && C.cfg.level !== 'normal' ? ` <span class="muted">· ${LEVELS[C.cfg.level].name}</span>` : ''}</div>
      <div class="muted">${last ? `Last: ${esc(scoreText(last))} · ${last.reps} reps · ${fmt(last.secs)}` : esc(p.good || 'Whole-body intervals until you drop')}${best && best !== last ? ` · Best ${esc(scoreText(best))}` : ''}${todayRounds ? ` · Today ${todayRounds}` : ''}</div></div></div>
      ${hint}
      <div class="row2"><button class="gbtn" id="ccStart">▶ Start</button><button class="gbtn ghost" id="ccSetup">⚙ Setup</button></div></div>`;
    el.querySelector('#ccStart').onclick = () => start();
    el.querySelector('#ccSetup').onclick = setup;
  }
  G.on && G.on('render', () => { try { renderCard(); } catch (e) { console.warn('circuit', e); } });
  renderCard();

  // test hooks
  G._circuit = { next: () => next(), get: () => R, finish: () => finish(), summary: () => summary(), start, tap: amrapTap, skip,
    effective: () => effective(C.cfg), list: () => listFor(effective(C.cfg)), saveCurrent, loadSaved, suggestion, tabataBlock };
})();
