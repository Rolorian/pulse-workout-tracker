/* Pulse Lite — the fast daily logger. Loaded after safestore.js, core.js, backup.js and mode.js.
   Same saves as Classic (core.js); no game code is loaded here. Rewards for Lite workouts are paid by Classic
   the next time it runs (loot.js pays every workout id it has not seen, once). */
(function () {
  if (window.__PULSE_LITE_BREAK) throw new Error('test: Lite was told to fail'); // test hook for the fallback to Classic
  const G = (window.G = window.G || {});
  const $ = (s) => document.querySelector(s);
  const html = (el, s) => { el.innerHTML = s; return el; };

  // ---- feedback: toast with an optional action (Undo), haptics ----
  let toastTimer = null, toastFn = null;
  window.showToast = function (msg, label, fn, ms) {
    $('#toastMsg').textContent = msg;
    const b = $('#toastBtn'); b.hidden = !(label && fn); b.textContent = label || ''; toastFn = fn || null;
    $('#toast').classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('#toast').classList.remove('show'); toastFn = null; }, ms || 5000);
  };
  $('#toastBtn').onclick = () => { const f = toastFn; toastFn = null; $('#toast').classList.remove('show'); clearTimeout(toastTimer); if (f) f(); };
  window.haptic = function (type) { try { if (settings.haptics !== false && navigator.vibrate) navigator.vibrate(type === 'success' ? [0, 40, 60, 40] : type === 'error' ? 30 : 10); } catch (e) { /* */ } };

  // ---- formatting ----
  const amountText = (w) => `${(w.sets || 1) > 1 ? w.sets + ' × ' : ''}${w.amount} ${w.unit === 'reps' ? '' : w.unit}`.trim() + (w.weight ? ` · ${w.weight} kg` : '');

  // ---- header ----
  function renderTop() {
    $('#today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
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
  function suggest(name) {
    const last = lastOf(name); const m = exMeta(name);
    const unit = (last && last.unit) || (m && m.unit) || 'reps';
    const gym = GYM_EXERCISES.has(name);
    if (!last) return { ex: name, unit, amount: DEFAULT_AMOUNT[unit] || 10, sets: 1, weight: null, showW: unit === 'reps' && gym, hint: 'First time logging this one' };
    if (last.date === todayKey()) return { ex: name, unit, amount: last.amount, sets: last.sets || 1, weight: last.weight || null, showW: unit === 'reps' && (gym || !!last.weight), hint: `Same again: ${amountText(last)}` };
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
    html($('#steps'), stepRow('amount', UNIT_LABEL[cur.unit] || 'Amount', cur.amount, cur.unit === 'reps' ? '' : cur.unit) + stepRow('sets', 'Sets', cur.sets, '') +
      (cur.unit !== 'reps' ? '' : cur.showW ? stepRow('weight', 'Weight', cur.weight || 0, 'kg') : '<button type="button" class="addw" id="addW">＋ Add weight</button>'));
    $('#logBtn').textContent = `Log ${amountText(cur.unit === 'reps' ? cur : Object.assign({}, cur, { weight: null }))}`;
  }
  function bump(key, d) {
    const step = key === 'sets' ? 1 : key === 'weight' ? ((cur.weight || 0) < 10 ? 1 : 2.5) : STEP[cur.unit] || 1;
    const min = key === 'weight' ? 0 : key === 'sets' ? 1 : step;
    cur[key] = Math.min(MAX[key](cur.unit), Math.max(min, round2((cur[key] || 0) + d * step)));
    if (key === 'weight' && !cur.weight) cur.weight = null;
    haptic('light'); renderLog();
  }
  $('#chips').onclick = (e) => { const c = e.target.closest('.chip'); if (!c) return; if (c.id === 'moreChip') openPicker(); else { pick(c.dataset.ex); haptic('light'); } };
  $('#steps').onclick = (e) => {
    const s = e.target.closest('[data-step]'); if (s) return bump(s.dataset.step, Number(s.dataset.d));
    const p = e.target.closest('[data-pad]'); if (p) return openPad(p.dataset.pad);
    if (e.target.closest('#addW')) { cur.showW = true; renderLog(); }
  };

  // Log the set: no confirm popups; a 5-second Undo instead, and a 🏆 note right on the card for a new best
  function logSet() {
    const { ex, unit, amount, sets } = cur; const weight = unit === 'reps' ? cur.weight : null;
    if (!(amount > 0)) { $('#logBtn').classList.remove('shake'); void $('#logBtn').offsetWidth; $('#logBtn').classList.add('shake'); haptic('error'); return null; }
    if (!EXERCISES.some((e) => e.name === ex)) addCustom(ex, unit, getCategoryForExercise(ex));
    const pr = prCheck(ex, unit, amount, weight);
    const w = addWorkout({ exercise: ex, amount, sets, unit, weight, isPR: pr.isPR, via: 'lite' });
    storeWorkouts(); haptic(pr.isPR && !pr.first ? 'success' : 'light');
    cur.hint = `Same again: ${amountText(w)}`;
    render(); showPB(w, pr);
    showToast(`Logged ${ex} ${amountText(w)}`, 'Undo', () => undoLog(w.id), 5000);
    return w;
  }
  function undoLog(id) { const i = workouts.findIndex((w) => w.id === id); if (i < 0) return; workouts.splice(i, 1); storeWorkouts(); $('#pbNote').hidden = true; cur = suggest(cur.ex); render(); }
  function showPB(w, pr) {
    const el = $('#pbNote');
    if (!pr.isPR || pr.first) { el.hidden = true; return; }
    el.textContent = pr.weightPR && !(w.amount > pr.prevBest) ? `🏆 New best: est. 1-rep max ${Math.round(pr.new1RM)} kg` : `🏆 New best: ${w.amount} ${w.unit} (was ${pr.prevBest})`;
    el.hidden = false;
  }
  $('#logBtn').onclick = () => logSet();

  // ---- bottom numpad: exact numbers without the phone keyboard ----
  let padKey = null, padBuf = '', lastFocus = null;
  function sheetOpen(el) { lastFocus = document.activeElement; $('#scrim').hidden = false; el.hidden = false; }
  function sheetClose() { ['#pad', '#picker'].forEach((s) => { $(s).hidden = true; }); $('#scrim').hidden = true; if (lastFocus && lastFocus.isConnected) lastFocus.focus(); }
  function openPad(key) {
    padKey = key; padBuf = '';
    $('#padLabel').textContent = key === 'sets' ? 'Sets' : key === 'weight' ? 'Weight (kg)' : (UNIT_LABEL[cur.unit] || 'Amount') + (cur.unit === 'reps' ? '' : ` (${cur.unit})`);
    $('#padVal').textContent = String(cur[key] || 0); sheetOpen($('#pad')); $('#padDone').focus();
  }
  $('#keys').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k || b.textContent;
    if (k === 'del') padBuf = padBuf.slice(0, -1);
    else if (k === '.') { if (padKey !== 'sets' && !padBuf.includes('.')) padBuf = (padBuf || '0') + '.'; }
    else if (padBuf.length < 6) padBuf = padBuf === '0' ? k : padBuf + k;
    const v = Number(padBuf);
    if (padBuf && v > MAX[padKey](cur.unit)) { padBuf = padBuf.slice(0, -1); $('#padVal').classList.remove('shake'); void $('#padVal').offsetWidth; $('#padVal').classList.add('shake'); haptic('error'); }
    $('#padVal').textContent = padBuf || '0'; haptic('light');
  };
  $('#padDone').onclick = () => {
    const v = Number(padBuf);
    if (padBuf && isFinite(v)) { if (padKey === 'weight') cur.weight = v > 0 ? round2(v) : null; else if (v > 0) cur[padKey] = padKey === 'sets' ? Math.round(v) : round2(v); }
    sheetClose(); renderLog();
  };
  $('#scrim').onclick = sheetClose;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#scrim').hidden) sheetClose(); });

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

  // ---- settings ----
  function renderMore() {
    $('#bakSub').textContent = G.mode.describe();
    $('#bakRestore').disabled = !G.mode.list().length;
  }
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
    if (tab === 'today') { renderLog(); renderToday(); }
    if (tab === 'more') renderMore();
  }

  // Coming back to the app: pick up anything Classic (or another tab) saved, and a new day
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reloadWorkouts(); render(); } });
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

  G.lite = { render, show, remove, smartChips, suggest, nudge, pick, logSet, get cur() { return cur; }, get tab() { return tab; } };
  render();
  const msg = G.mode.arrivalMessage(); if (msg) showToast(msg, null, null, 6000);
  window.__liteUp = true;
})();
