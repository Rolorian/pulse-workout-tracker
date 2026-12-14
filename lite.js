/* Pulse Lite — the fast daily logger. Loaded after safestore.js, core.js, backup.js and mode.js.
   Same saves as Classic (core.js); no game code is loaded here. Rewards for Lite workouts are paid by Classic
   the next time it runs (loot.js pays every workout id it has not seen, once). */
(function () {
  if (window.__PULSE_LITE_BREAK) throw new Error('test: Lite was told to fail'); // test hook for the fallback to Classic
  const G = (window.G = window.G || {});
  const $ = (s) => document.querySelector(s);
  const html = (el, s) => { el.innerHTML = s; return el; };

  // ---- feedback: toast with an optional action (Undo); sound and haptics come from core.js ----
  let toastTimer = null, toastFn = null;
  window.showToast = function (msg, label, fn, ms) {
    $('#toastMsg').textContent = msg;
    const b = $('#toastBtn'); b.hidden = !(label && fn); b.textContent = label || ''; toastFn = fn || null;
    $('#toast').classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('#toast').classList.remove('show'); toastFn = null; }, ms || 5000);
  };
  $('#toastBtn').onclick = () => { const f = toastFn; toastFn = null; $('#toast').classList.remove('show'); clearTimeout(toastTimer); if (f) f(); };

  // ---- formatting ----
  const amountText = (w) => `${(w.sets || 1) > 1 ? w.sets + ' × ' : ''}${w.amount} ${w.unit === 'reps' ? '' : w.unit}`.trim() + (w.weight ? ` · ${w.weight} kg` : '');

  // ---- header ----
  function renderTop() {
    $('#today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    $('#gameLink').hidden = !settings.liteGameLink; // off by default: the game lives in Classic
    const s = getStreak(); $('#streak').textContent = s ? `🔥 ${s}` : '🔥 0'; $('#streak').setAttribute('aria-label', `Streak: ${s} day${s === 1 ? '' : 's'}`);
  }

  // ---- today's sets: newest first, tap ✕ to delete with a 5-second Undo ----
  function renderToday() {
    const t = todayKey();
    const list = workouts.filter((w) => w.date === t).sort((a, b) => entryKey(b) < entryKey(a) ? -1 : entryKey(b) > entryKey(a) ? 1 : b.id - a.id);
    const el = $('#todayList');
    if (!list.length) { html(el, '<li class="empty">Nothing logged yet today.</li>'); return; }
    html(el, list.map((w) => `<li><div class="what">${icon(w.exercise)} <b>${esc(w.exercise)}</b> <span class="muted">${esc(amountText(w))}</span>${w.isPR ? '<span class="pb">🏆 PB</span>' : ''}</div>` +
      `<button type="button" class="del" data-id="${w.id}" aria-label="Delete ${esc(w.exercise)} ${esc(amountText(w))}">✕</button></li>`).join(''));
  }
  $('#todayList').onclick = (e) => { const b = e.target.closest('.del'); if (b) remove(Number(b.dataset.id)); };
  function remove(id) {
    const i = workouts.findIndex((w) => w.id === id); if (i < 0) return;
    const [gone] = workouts.splice(i, 1); storeWorkouts(); render(); haptic('error');
    showToast(`Deleted ${gone.exercise}`, 'Undo', () => { workouts.splice(Math.min(i, workouts.length), 0, gone); storeWorkouts(); render(); }, 5000);
  }

  // ---- smart chips: what you usually do on this weekday, around this hour ----
  const STARTERS = ['Press-ups', 'Squats', 'Plank', 'Sit-ups', 'Lunges', 'Jogging'];
  function smartChips(n) {
    const now = new Date(), dow = now.getDay(), hr = now.getHours(), t = todayKey();
    const cut = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 56));
    const score = new Map(); const add = (name, s) => score.set(name, (score.get(name) || 0) + s);
    workouts.forEach((w) => {
      if (w.date < cut || w.date === t) return;
      const h = parseInt(w.time, 10);
      add(w.exercise, 1 + (new Date(w.date + 'T12:00').getDay() === dow ? 3 : 0) + (Math.abs(h - hr) <= 2 ? 2 : 0));
    });
    getFavs().forEach((f) => add(f, 4));
    const ranked = [...score.keys()].sort((a, b) => score.get(b) - score.get(a));
    // the move you are on stays first; others already done today drop to the back
    const todays = workouts.filter((w) => w.date === t).sort((a, b) => entryKey(b) < entryKey(a) ? -1 : 1).map((w) => w.exercise);
    const out = [];
    [todays[0]].concat(ranked.filter((x) => !todays.includes(x)), recentExercises(n), STARTERS, todays).forEach((x) => { if (x && !out.includes(x) && out.length < n) out.push(x); });
    return out;
  }

  // ---- the set being logged: prefilled from last time, nudged up a little ----
  const DEFAULT_AMOUNT = { reps: 10, minutes: 10, seconds: 30, km: 2 };
  const STEP = { reps: 1, minutes: 0.5, seconds: 5, km: 0.5 };
  const UNIT_LABEL = { reps: 'Reps', minutes: 'Minutes', seconds: 'Seconds', km: 'Km' };
  const MAX = { amount: (u) => PLAUSIBLE_MAX[u] || 500, sets: () => 50, weight: () => 500 };
  let cur = null;
  function nudge(w) {
    const n = { amount: w.amount, sets: w.sets || 1, weight: w.weight || null };
    if (w.unit === 'reps') {
      if (n.weight && n.amount >= 12) { n.weight = round2(n.weight + (n.weight < 20 ? 1 : 2.5)); n.amount = 8; } // double progression: reps up to 12, then weight
      else n.amount += n.amount >= 20 && !n.weight ? 2 : 1;
    } else if (w.unit === 'seconds') n.amount += 5;
    else if (w.unit === 'minutes') n.amount = round2(n.amount + (n.amount >= 10 ? 1 : 0.5));
    return n; // km: the distance stays the same
  }
  // Sets on the last day before today: Classic saves "3 × 10" as one entry, a Lite session saves three entries of 1
  function setsBefore(name, t) {
    let day = null; workouts.forEach((w) => { if (w.exercise === name && w.date < t && (!day || w.date > day)) day = w.date; });
    return day ? workouts.filter((w) => w.exercise === name && w.date === day).reduce((a, w) => a + (w.sets || 1), 0) : 0;
  }
  function suggest(name) {
    let last = lastOf(name); const m = exMeta(name); const t = todayKey();
    const unit = (last && last.unit) || (m && m.unit) || 'reps';
    const gym = GYM_EXERCISES.has(name);
    if (!last) return { ex: name, unit, amount: DEFAULT_AMOUNT[unit] || 10, sets: (S && S.target[name]) || 1, weight: null, showW: unit === 'reps' && gym, hint: 'First time logging this one' };
    if (last.date === t) return { ex: name, unit, amount: last.amount, sets: S ? S.target[name] || setsBefore(name, t) || 1 : last.sets || 1, weight: last.weight || null, showW: unit === 'reps' && (gym || !!last.weight), hint: `Same again: ${amountText(Object.assign({}, last, { sets: 1 }))}` };
    last = Object.assign({}, last, { sets: setsBefore(name, t) || last.sets || 1 });
    const n = nudge(last); const nx = Object.assign({}, last, n);
    const up = amountText(nx) !== amountText(last);
    return Object.assign({ ex: name, unit, showW: unit === 'reps' && (gym || !!last.weight), hint: `Last: ${amountText(last)} (${daysAgoText(last.date)})${up ? ' · try ' + amountText(nx) : ''}` }, n);
  }
  function pick(name) { cur = suggest(name); $('#pbNote').hidden = true; renderLog(); }

  function stepRow(key, label, val, unit) {
    return `<div class="step"><span class="lab">${label}</span><button type="button" data-step="${key}" data-d="-1" aria-label="Less ${label.toLowerCase()}">−</button>` +
      `<button type="button" class="val" data-pad="${key}" aria-label="${label}: ${val}${unit ? ' ' + unit : ''}. Tap to type">${val}${unit ? `<small>${unit}</small>` : ''}</button>` +
      `<button type="button" data-step="${key}" data-d="1" aria-label="More ${label.toLowerCase()}">+</button></div>`;
  }
  function renderChips() {
    const list = smartChips(8); if (cur && !list.includes(cur.ex)) list.unshift(cur.ex);
    if (!cur) cur = suggest(list[0]);
    html($('#chips'), list.map((x) => `<button type="button" class="chip" aria-pressed="${cur.ex === x}" data-ex="${esc(x)}">${icon(x)} ${esc(x)}</button>`).join('') + '<button type="button" class="chip more" id="moreChip">＋ More</button>');
  }
  function renderLog() {
    renderChips();
    $('#exName').textContent = `${icon(cur.ex)} ${cur.ex}`; $('#exHint').textContent = cur.hint;
    html($('#steps'), stepRow('amount', UNIT_LABEL[cur.unit] || 'Amount', cur.amount, { reps: '', minutes: 'min', seconds: 's', km: 'km' }[cur.unit] || '') + stepRow('sets', S ? 'Target sets' : 'Sets', cur.sets, '') +
      (cur.unit !== 'reps' ? '' : cur.showW ? stepRow('weight', 'Weight', cur.weight || 0, 'kg') : '<button type="button" class="addw" id="addW">＋ Add weight</button>'));
    const shown = Object.assign({}, cur, cur.unit === 'reps' ? {} : { weight: null });
    if (S) { const k = setsDone(cur.ex) + 1; $('#logBtn').textContent = `Log set ${k}${cur.sets > 1 ? ' of ' + cur.sets : ''} · ${amountText(Object.assign(shown, { sets: 1 }))}`; }
    else $('#logBtn').textContent = `Log ${amountText(shown)}`;
    $('#holdBtn').hidden = !(cur.unit === 'seconds' || cur.unit === 'minutes'); renderHold();
  }
  // steppers and the numpad edit `o` (the set being logged, or a History entry being edited), then call `after`
  function bump(o, key, d, after) {
    const step = key === 'sets' ? 1 : key === 'weight' ? ((o.weight || 0) < 10 ? 1 : 2.5) : STEP[o.unit] || 1;
    const min = key === 'weight' ? 0 : key === 'sets' ? 1 : step;
    o[key] = Math.min(MAX[key](o.unit), Math.max(min, round2((o[key] || 0) + d * step)));
    if (key === 'weight' && !o.weight) o.weight = null;
    haptic('light'); after();
  }
  function stepsClick(e, o, after) {
    const s = e.target.closest('[data-step]'); if (s) return bump(o, s.dataset.step, Number(s.dataset.d), after);
    const p = e.target.closest('[data-pad]'); if (p) return openPad(p.dataset.pad, o, after);
    if (e.target.closest('#addW')) { o.showW = true; after(); }
  }
  $('#chips').onclick = (e) => { const c = e.target.closest('.chip'); if (!c) return; if (c.id === 'moreChip') openPicker(); else { pick(c.dataset.ex); haptic('light'); } };
  $('#steps').onclick = (e) => stepsClick(e, cur, renderLog);

  // Log the set: no confirm popups; a 5-second Undo instead, and a 🏆 note right on the card for a new best
  function logSet() {
    const { ex, unit, amount } = cur; const weight = unit === 'reps' ? cur.weight : null;
    const sets = S ? 1 : cur.sets; const k = setsDone(ex) + 1; // in a session every set is its own entry
    if (S) { S.target[ex] = cur.sets; saveS(); }
    if (!(amount > 0)) { $('#logBtn').classList.remove('shake'); void $('#logBtn').offsetWidth; $('#logBtn').classList.add('shake'); haptic('error'); return null; }
    if (!EXERCISES.some((e) => e.name === ex)) addCustom(ex, unit, getCategoryForExercise(ex));
    const pr = prCheck(ex, unit, amount, weight);
    const w = addWorkout({ exercise: ex, amount, sets, unit, weight, isPR: pr.isPR, via: 'lite' });
    storeWorkouts(); haptic(pr.isPR && !pr.first ? 'success' : 'light');
    cur.hint = `Same again: ${amountText(w)}`;
    initAudio();
    if (S) { startRest(); if (cur.sets > 1 && k >= cur.sets) nextUp(); }
    render(); showPB(w, pr);
    showToast(`Logged ${ex} ${amountText(w)}`, 'Undo', () => undoLog(w.id), 5000);
    return w;
  }
  function undoLog(id) { const i = workouts.findIndex((w) => w.id === id); if (i < 0) return; workouts.splice(i, 1); storeWorkouts(); $('#pbNote').hidden = true; cur = suggest(cur.ex); render(); }
  function showPB(w, pr) {
    const el = $('#pbNote');
    if (!pr.isPR || pr.first) { el.hidden = true; return; }
    el.textContent = `🏆 ${w.exercise}: new best ` + (pr.weightPR && !(w.amount > pr.prevBest) ? `est. 1-rep max ${Math.round(pr.new1RM)} kg` : `${w.amount} ${w.unit} (was ${pr.prevBest})`);
    el.hidden = false;
  }
  $('#logBtn').onclick = () => logSet();

  // ---- bottom numpad: exact numbers without the phone keyboard ----
  let padKey = null, padBuf = '', padObj = null, padAfter = null, lastFocus = null, padFocus = null;
  function sheetOpen(el) { lastFocus = document.activeElement; $('#scrim').hidden = false; el.hidden = false; }
  function sheetClose() { ['#pad', '#picker', '#edit'].forEach((s) => { $(s).hidden = true; }); $('#scrim').hidden = true; if (lastFocus && lastFocus.isConnected) lastFocus.focus(); }
  // the numpad can sit on top of the edit sheet: closing it goes back to that sheet
  function closePad() { if ($('#edit').hidden) return sheetClose(); $('#pad').hidden = true; if (padFocus && padFocus.isConnected) padFocus.focus(); }
  function openPad(key, o, after) {
    padKey = key; padBuf = ''; padObj = o; padAfter = after; padFocus = document.activeElement;
    $('#padLabel').textContent = key === 'sets' ? 'Sets' : key === 'weight' ? 'Weight (kg)' : (UNIT_LABEL[o.unit] || 'Amount') + (o.unit === 'reps' ? '' : ` (${o.unit})`);
    $('#padVal').textContent = String(o[key] || 0);
    if ($('#edit').hidden) sheetOpen($('#pad')); else $('#pad').hidden = false;
    $('#padDone').focus();
  }
  $('#keys').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k || b.textContent;
    if (k === 'del') padBuf = padBuf.slice(0, -1);
    else if (k === '.') { if (padKey !== 'sets' && !padBuf.includes('.')) padBuf = (padBuf || '0') + '.'; }
    else if (padBuf.length < 6) padBuf = padBuf === '0' ? k : padBuf + k;
    const v = Number(padBuf);
    if (padBuf && v > MAX[padKey](padObj.unit)) { padBuf = padBuf.slice(0, -1); $('#padVal').classList.remove('shake'); void $('#padVal').offsetWidth; $('#padVal').classList.add('shake'); haptic('error'); }
    $('#padVal').textContent = padBuf || '0'; haptic('light');
  };
  $('#padDone').onclick = () => {
    const v = Number(padBuf);
    if (padBuf && isFinite(v)) { if (padKey === 'weight') padObj.weight = v > 0 ? round2(v) : null; else if (v > 0) padObj[padKey] = padKey === 'sets' ? Math.round(v) : round2(v); }
    closePad(); padAfter();
  };
  const closeTop = () => { if (!$('#pad').hidden) closePad(); else sheetClose(); };
  $('#scrim').onclick = closeTop;
  addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if ($('#gSheet')) G.closeSheet(); else if (!$('#scrim').hidden) closeTop(); });

  // ---- every exercise, searchable; type a new name to add your own ----
  function openPicker() { $('#pickQ').value = ''; renderPicker(); sheetOpen($('#picker')); }
  function renderPicker() {
    const q = $('#pickQ').value.trim(); const ql = q.toLowerCase();
    const all = sortForStyle(pickableExercises()).filter((e) => !ql || e.name.toLowerCase().includes(ql));
    const exact = pickableExercises().some((e) => e.name.toLowerCase() === ql);
    const name = cleanName(q).slice(0, 40);
    html($('#pickList'), (q && !exact && name ? `<div class="units" aria-label="Add ${esc(name)} as">${['reps', 'minutes', 'seconds', 'km'].map((u) => `<button type="button" data-new="${u}">＋ ${esc(name)} · ${u}</button>`).join('')}</div>` : '') +
      all.map((e) => `<button type="button" data-ex="${esc(e.name)}">${e.icon} ${esc(e.name)}<small>${e.unit}</small></button>`).join(''));
  }
  $('#pickQ').oninput = renderPicker;
  $('#pickClose').onclick = sheetClose;
  $('#pickList').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.new) { const name = cleanName($('#pickQ').value).slice(0, 40); addCustom(name, b.dataset.new, getCategoryForExercise(name)); sheetClose(); pick(name); return; }
    sheetClose(); pick(b.dataset.ex);
  };

  // ---- session mode: a running clock, each set logged on its own, rest timer starts by itself ----
  // Kept on this phone only (not a pulse- save, so never in backups); a reload or an iOS app restart picks it up again.
  const SKEY = 'pulselite-session';
  let S = (() => { try { const s = JSON.parse(localStorage.getItem(SKEY) || 'null'); return s && s.start > Date.now() - 12 * 3600e3 ? Object.assign({ target: {} }, s) : null; } catch (e) { return null; } })();
  const saveS = () => { if (S) localStorage.setItem(SKEY, JSON.stringify(S)); else localStorage.removeItem(SKEY); };
  const restLen = () => [60, 90, 120, 180].includes(settings.liteRest) ? settings.liteRest : 90;
  // sets in this session: workout ids are creation times, so everything logged since the start has an id from then on
  const sessionSets = () => S ? workouts.filter((w) => w.id >= S.start) : [];
  const setsDone = (ex) => sessionSets().filter((w) => w.exercise === ex).length;
  const clock = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  let wake = null;
  async function keepAwake(on) { try { if (on && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } if (!on && wake) { wake.release(); wake = null; } } catch (e) { /* not allowed here */ } }
  function startSession() { S = { start: Date.now(), rest: null, target: {} }; saveS(); initAudio(); keepAwake(true); haptic('medium'); cur = suggest(cur.ex); render(); }
  function endSession() {
    const list = sessionSets(), was = S; S = null; saveS(); keepAwake(false); render();
    showToast(`Session done: ${clock(Date.now() - was.start)} · ${list.length} set${list.length === 1 ? '' : 's'}${list.some((w) => w.isPR) ? ' · 🏆 ' + list.filter((w) => w.isPR).length : ''}`, 'Resume', () => { S = was; saveS(); keepAwake(true); render(); }, 5000);
  }
  function startRest() { S.rest = { end: Date.now() + restLen() * 1000, len: restLen(), rang: false }; saveS(); tick(); }
  function nextUp() {
    const done = new Set(sessionSets().map((w) => w.exercise));
    const next = smartChips(12).find((x) => !done.has(x)); if (!next) return;
    cur = suggest(next); cur.hint = 'Next up · ' + cur.hint;
  }
  function ring() {
    haptic('success');
    try { if (settings.sound) { initAudio(); if (audioCtx) { const t = audioCtx.currentTime; playNote(880, 0.15, t); playNote(1175, 0.3, t + 0.18); } } } catch (e) { /* no audio */ }
  }
  // one ticker for the session clock, the rest countdown and the hold timer; times come from timestamps, never counted per tick
  let hold = null, ticker = null;
  function tick() {
    if (!S && !hold) { clearInterval(ticker); ticker = null; return; }
    if (!ticker) ticker = setInterval(tick, 250);
    if (S) {
      $('#sessClock').textContent = clock(Date.now() - S.start);
      const n = sessionSets().length; $('#sessSets').textContent = `${n} set${n === 1 ? '' : 's'}`;
      const r = S.rest, el = $('#rest');
      el.hidden = !r;
      if (r) {
        const left = r.end - Date.now();
        if (left <= 0 && !r.rang) { r.rang = true; saveS(); ring(); }
        if (left <= -4000) { S.rest = null; saveS(); el.hidden = true; }
        else { el.classList.toggle('done', left <= 0); $('#restLeft').textContent = left > 0 ? 'Rest ' + clock(left) : 'Go!'; $('#restBar').style.width = Math.max(0, Math.min(100, 100 * left / (r.len * 1000))) + '%'; }
      }
    }
    renderHold();
  }
  $('#rest').onclick = (e) => {
    const b = e.target.closest('[data-rest]'); if (!b || !S || !S.rest) return;
    if (b.dataset.rest === 'skip') S.rest = null; else { S.rest.end = Math.max(Date.now(), S.rest.end + Number(b.dataset.rest) * 1000); S.rest.len = Math.max(S.rest.len, Math.round((S.rest.end - Date.now()) / 1000)); S.rest.rang = false; }
    saveS(); haptic('light'); tick();
  };
  function renderSession() { $('#quick').hidden = !!S; $('#live').hidden = !S; if (!S) $('#rest').hidden = true; tick(); }
  $('#sessStart').onclick = startSession;
  $('#sessEnd').onclick = endSession;

  // ---- hold timer for planks and other timed moves: Start, Stop, the time goes into the amount ----
  function renderHold() {
    const b = $('#holdBtn'); if (b.hidden) return;
    b.classList.toggle('on', !!hold);
    b.textContent = hold ? `■ Stop · ${clock(Date.now() - hold.t0)}` : '⏱ Time it';
  }
  $('#holdBtn').onclick = () => {
    if (!hold) { hold = { t0: Date.now() }; initAudio(); haptic('medium'); tick(); return; }
    const secs = Math.max(1, Math.round((Date.now() - hold.t0) / 1000)); hold = null;
    cur.amount = cur.unit === 'minutes' ? Math.max(0.01, round2(secs / 60)) : Math.min(secs, PLAUSIBLE_MAX.seconds);
    ring(); renderLog();
  };

  // ---- circuits: the same circuit trainer as Classic, loaded the first time it is opened ----
  let onSheetClose = null;
  G.sheet = function (inner, opts) { // the small sheet circuit.js draws into (Classic's lives in loot.js)
    opts = opts || {}; G.closeSheet(true);
    const ov = document.createElement('div'); ov.id = 'gSheet'; ov.className = 'gsheet' + (opts.center ? ' center' : '');
    ov.innerHTML = `<div class="gsheet-inner" role="dialog" aria-modal="true">${opts.noClose ? '' : '<button type="button" class="gclose" aria-label="Close">✕</button>'}${inner}</div>`;
    document.body.appendChild(ov); onSheetClose = opts.onClose || null;
    ov.addEventListener('click', (e) => { if (e.target === ov && !opts.lock) G.closeSheet(); });
    const c = ov.querySelector('.gclose'); if (c) c.onclick = () => G.closeSheet();
    requestAnimationFrame(() => ov.classList.add('open'));
    return ov;
  };
  G.closeSheet = function (silent) { const ov = $('#gSheet'); if (!ov) return; ov.remove(); const cb = onSheetClose; onSheetClose = null; if (!silent && cb) cb(); };
  window.persist = () => { storeWorkouts(); render(); }; // what circuit.js calls after saving a circuit
  function openCircuits() {
    if (G.circuitSetup) { G.circuitSetup(); return; }
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'circuit.css'; document.head.appendChild(l);
    const sc = document.createElement('script'); sc.src = 'circuit.js';
    sc.onload = () => G.circuitSetup();
    sc.onerror = () => { sc.remove(); showToast('Circuits could not load. Open Pulse once with a connection, then try again.'); };
    document.body.appendChild(sc);
  }
  $('#circOpen').onclick = openCircuits;

  // ---- history: newest day first, 30 days at a time; tap an entry to edit or delete it ----
  let histDays = 30;
  const dayLabel = (k) => { const a = daysAgoText(k); return a === 'today' ? 'Today' : a === 'yesterday' ? 'Yesterday' : new Date(k + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: k.slice(0, 4) === todayKey().slice(0, 4) ? undefined : 'numeric' }); };
  function renderHistory() {
    const by = new Map(); workouts.forEach((w) => { if (!by.has(w.date)) by.set(w.date, []); by.get(w.date).push(w); });
    const days = [...by.keys()].sort().reverse();
    if (!days.length) { html($('#histList'), '<p class="empty">Your workouts will show here.</p>'); return; }
    html($('#histList'), days.slice(0, histDays).map((d) => {
      const list = by.get(d).sort((a, b) => entryKey(a) < entryKey(b) ? 1 : entryKey(a) > entryKey(b) ? -1 : b.id - a.id);
      const n = list.reduce((a, w) => a + (w.sets || 1), 0);
      return `<section class="day"><h3><span>${esc(dayLabel(d))}</span><span>${n} set${n === 1 ? '' : 's'}</span></h3><ul class="sets">` +
        list.map((w) => `<li class="tap"><button type="button" class="ent" data-edit="${w.id}" aria-label="Edit ${esc(w.exercise)} ${esc(amountText(w))}">${icon(w.exercise)} <b>${esc(w.exercise)}</b> <span class="muted">${esc(amountText(w))}</span>${w.isPR ? '<span class="pb">🏆</span>' : ''}</button><span class="when">${esc(w.time || '')}</span></li>`).join('') + '</ul></section>';
    }).join('') + (days.length > histDays ? `<button type="button" class="btn wide" id="histMore" style="margin-top:14px">Show older (${days.length - histDays} more days)</button>` : ''));
  }
  $('#histList').onclick = (e) => {
    if (e.target.closest('#histMore')) { histDays += 60; renderHistory(); return; }
    const b = e.target.closest('[data-edit]'); if (b) openEdit(Number(b.dataset.edit));
  };
  let ed = null;
  function openEdit(id) {
    const w = workouts.find((x) => x.id === id); if (!w) return;
    ed = { id, unit: w.unit, amount: w.amount, sets: w.sets || 1, weight: w.weight || null, showW: w.unit === 'reps' };
    $('#editTitle').textContent = `${icon(w.exercise)} ${w.exercise}`; $('#editSub').textContent = `${dayLabel(w.date)}${w.time ? ' · ' + w.time : ''}${w.notes ? ' · ' + w.notes : ''}`;
    renderEdit(); sheetOpen($('#edit')); $('#editSave').focus();
  }
  function renderEdit() {
    html($('#editSteps'), stepRow('amount', UNIT_LABEL[ed.unit] || 'Amount', ed.amount, { reps: '', minutes: 'min', seconds: 's', km: 'km' }[ed.unit] || '') + stepRow('sets', 'Sets', ed.sets, '') + (ed.unit === 'reps' ? stepRow('weight', 'Weight', ed.weight || 0, 'kg') : ''));
  }
  $('#editSteps').onclick = (e) => stepsClick(e, ed, renderEdit);
  $('#editSave').onclick = () => {
    const w = workouts.find((x) => x.id === ed.id); if (!w) return sheetClose();
    const before = { amount: w.amount, sets: w.sets, weight: w.weight };
    Object.assign(w, { amount: ed.amount, sets: ed.sets, weight: ed.unit === 'reps' ? ed.weight : null });
    storeWorkouts(); sheetClose(); render(); haptic('light');
    showToast(`Updated ${w.exercise}`, 'Undo', () => { Object.assign(w, before); storeWorkouts(); render(); }, 5000);
  };
  $('#editDel').onclick = () => { const id = ed.id; sheetClose(); remove(id); };

  // ---- stats: this week against last week, 12 weeks of training days, streaks and recent bests ----
  function bestStreak() {
    const on = new Set(workouts.map((w) => w.date).concat(getRestDays())); const logged = new Set(workouts.map((w) => w.date));
    let best = 0, run = 0; const first = [...logged].sort()[0]; if (!first) return 0;
    for (let d = new Date(first + 'T12:00'), end = todayKey(); dateKey(d) <= end; d.setDate(d.getDate() + 1)) {
      const k = dateKey(d);
      if (logged.has(k)) best = Math.max(best, ++run); else if (!on.has(k)) run = 0; // rest days bridge, as in getStreak
    }
    return best;
  }
  function renderStats() {
    const mon = mondayOf(new Date());
    const wk = (i) => { const a = new Date(mon); a.setDate(a.getDate() - 7 * i); const b = new Date(a); b.setDate(b.getDate() + 7); return [dateKey(a), dateKey(b)]; };
    const sum = ([a, b]) => { const l = workouts.filter((w) => w.date >= a && w.date < b); return { days: new Set(l.map((w) => w.date)).size, sets: l.reduce((s, w) => s + (w.sets || 1), 0), reps: l.reduce((s, w) => s + volIn(w, 'reps'), 0), mins: round2(l.reduce((s, w) => s + volIn(w, 'minutes'), 0)), km: round2(l.reduce((s, w) => s + volIn(w, 'km'), 0)) }; };
    const now = sum(wk(0)), last = sum(wk(1));
    const vs = (a, b) => b ? `<small>${a >= b ? '▲' : '▼'} last week ${b}</small>` : '<small>last week —</small>';
    const weeks = Array.from({ length: 12 }, (_, i) => sum(wk(11 - i)).days);
    const prs = []; const seen = new Set();
    workouts.filter((w) => w.isPR).sort((a, b) => entryKey(a) < entryKey(b) ? 1 : -1).forEach((w) => { if (!seen.has(w.exercise) && prs.length < 8) { seen.add(w.exercise); prs.push(w); } });
    html($('#statsBody'), `<h2 class="h">This week</h2><div class="tiles">` +
      `<div class="tile"><b>${now.days}</b>days trained${vs(now.days, last.days)}</div><div class="tile"><b>${now.sets}</b>sets${vs(now.sets, last.sets)}</div>` +
      `<div class="tile"><b>${Math.round(now.reps)}</b>reps${vs(Math.round(now.reps), Math.round(last.reps))}</div><div class="tile"><b>${now.km ? now.km + ' km' : now.mins + ' min'}</b>${now.km ? 'distance' : 'timed'}${vs(now.km || now.mins, last.km || last.mins)}</div></div>` +
      `<h2 class="h">Days trained, last 12 weeks</h2><div class="weeks" role="img" aria-label="Days trained per week, oldest first: ${weeks.join(', ')}">${weeks.map((n, i) => `<div class="${i === 11 ? 'now' : ''}" style="height:${Math.round(n / 7 * 100)}%"></div>`).join('')}</div>` +
      `<h2 class="h">Streak</h2><div class="tiles"><div class="tile"><b>${getStreak()}</b>days now</div><div class="tile"><b>${bestStreak()}</b>days best</div></div>` +
      `<h2 class="h">Recent bests</h2>` + (prs.length ? `<ul class="sets">${prs.map((w) => `<li><div class="what">${icon(w.exercise)} <b>${esc(w.exercise)}</b> <span class="muted">${esc(amountText(w))}</span></div><span class="when">${esc(daysAgoText(w.date))}</span></li>`).join('')}</ul>` : '<p class="empty">Bests show here as you beat them.</p>'));
  }

  // ---- backups: the same full backup as Classic (backup.js); the file goes wherever you send it ----
  window.markBackedUp = () => localStorage.setItem(BACKUP_KEY, String(Date.now())); // backup.js calls this after an export
  $('#expFull').onclick = () => { G.backup.exportFull(); renderMore(); };
  $('#expLocked').onclick = () => G.backup.exportLocked().then(renderMore);
  $('#impBtn').onclick = () => $('#impFile').click();
  $('#impFile').onchange = (e) => window.importData(e); // checks the file, asks before replacing anything, then reloads

  // ---- settings ----
  function renderMore() {
    const lastBak = Number(localStorage.getItem(BACKUP_KEY) || 0);
    $('#bakNote').textContent = (lastBak ? `Last export: ${daysAgoText(dateKey(new Date(lastBak)))}. ` : 'No export yet. ') + 'Everything is included: workouts, routines, Classic\'s hero and Realm.';
    $('#tgGame').textContent = settings.liteGameLink ? 'On' : 'Off'; $('#tgGame').setAttribute('aria-pressed', String(!!settings.liteGameLink));
    document.querySelectorAll('#restSeg button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.s) === restLen())));
    [['#tgSound', 'sound'], ['#tgHaptics', 'haptics']].forEach(([id, k]) => { const on = settings[k] !== false; $(id).textContent = on ? 'On' : 'Off'; $(id).setAttribute('aria-pressed', String(on)); });
    $('#bakSub').textContent = G.mode.describe();
    $('#bakRestore').disabled = !G.mode.list().length;
  }
  $('#restSeg').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; settings.liteRest = Number(b.dataset.s); saveSettings(); haptic('light'); renderMore(); };
  $('#tgSound').onclick = () => { settings.sound = settings.sound === false; saveSettings(); renderMore(); };
  $('#tgHaptics').onclick = () => { settings.haptics = settings.haptics === false; saveSettings(); haptic('light'); renderMore(); };
  $('#tgGame').onclick = () => { settings.liteGameLink = !settings.liteGameLink; saveSettings(); render(); };
  $('#toClassic').onclick = () => G.mode.switchTo('classic');
  $('#bakRestore').onclick = () => G.mode.restoreNewest();

  // ---- tabs ----
  let tab = 'today';
  function show(t) {
    tab = t;
    document.querySelectorAll('.tab').forEach((s) => { s.hidden = s.id !== 'tab-' + t; });
    document.querySelectorAll('.bar button').forEach((b) => { const on = b.dataset.tab === t; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    render(); scrollTo(0, 0);
  }
  document.querySelector('.bar').onclick = (e) => { const b = e.target.closest('button[data-tab]'); if (b) show(b.dataset.tab); };

  function render() {
    renderTop();
    if (tab === 'today') { renderSession(); renderLog(); renderToday(); }
    if (tab === 'history') renderHistory();
    if (tab === 'stats') renderStats();
    if (tab === 'more') renderMore();
  }

  // Coming back to the app: pick up anything Classic (or another tab) saved, and a new day
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reloadWorkouts(); if (S) keepAwake(true); render(); } });
  addEventListener('storage', (e) => { if (e.key === KEY) { reloadWorkouts(); render(); } });

  // ---- offline: the same service worker as Classic; an update is applied on the next launch ----
  if ('serviceWorker' in navigator) {
    addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) reg.waiting.postMessage('PULSE_SKIP_WAITING');
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }

  window.render = render; // circuit.js redraws through this
  G.lite = { render, show, remove, openEdit, bestStreak, smartChips, suggest, nudge, pick, logSet, startSession, endSession, openCircuits, get session() { return S; }, get cur() { return cur; }, get tab() { return tab; } };
  render();
  const msg = G.mode.arrivalMessage();
  if (msg) showToast(msg, null, null, 6000);
  else if (!localStorage.getItem(G.mode.KEYS.MODE)) { // first open since Lite became the default: say so once, Classic one tap away
    localStorage.setItem(G.mode.KEYS.MODE, 'lite');
    if (workouts.length) showToast('This is Pulse Lite: same workouts, less clutter.', 'Classic', () => G.mode.switchTo('classic'), 8000);
  }
  window.__liteUp = true;
})();
