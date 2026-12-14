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
    if (tab === 'today') renderToday();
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

  G.lite = { render, show, remove, get tab() { return tab; } };
  render();
  const msg = G.mode.arrivalMessage(); if (msg) showToast(msg, null, null, 6000);
  window.__liteUp = true;
})();
