/* Pulse — Lite / Classic switch. Loaded by both modes, after backup.js. Lite is the default.
   Both modes read and write the same saves; the switch only changes which screens open.
   Every switch first keeps a dated copy of every Pulse save on this phone (pulse-switchbak-v1, newest 3),
   and Settings can put the newest copy back in one tap. Restoring keeps a copy of what it replaces, so the
   same button undoes it. If Lite fails while starting, its guard (lite.html) sets pulse-lite-fail-v1 and opens
   Classic, which says what happened. ?classic on either page always opens Classic for that visit. */
(function () {
  const G = (window.G = window.G || {});
  const MODE = 'pulse-mode-v1', BAK = 'pulse-switchbak-v1', FAIL = 'pulse-lite-fail-v1', MSG = 'pulse-mode-msg';
  const KEEP = 3, BIG = 1500000; // characters; saves this big keep one copy, not three
  const inLite = () => /(^|\/)lite\.html$/.test(location.pathname);

  // Lite is the default; Classic only when it was chosen
  function get() { try { return localStorage.getItem(MODE) === 'classic' ? 'classic' : 'lite'; } catch (e) { return 'classic'; } }
  function list() { try { const b = JSON.parse(localStorage.getItem(BAK) || 'null'); return b && Array.isArray(b.list) ? b.list.filter((x) => x && x.keys) : []; } catch (e) { return []; } }
  const when = (t) => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  // A dated copy of every Pulse save. Returns false when storage is too full to keep it.
  function backup(why) {
    const keys = G.backup.snapshot().keys; // every pulse- save except safety copies (backup.js decides the list)
    const size = JSON.stringify(keys).length;
    let l = [{ at: Date.now(), why, n: (() => { try { return JSON.parse(keys['pulse-workouts-v2'] || '[]').length; } catch (e) { return 0; } })(), keys }].concat(list()).slice(0, size > BIG ? 1 : KEEP);
    // safestore.js turns a full-storage error into a warning, so success is checked by reading the copy back
    for (;;) {
      const s = JSON.stringify({ list: l }); localStorage.setItem(BAK, s);
      if (localStorage.getItem(BAK) === s) return true;
      if (l.length <= 1) return false;
      l = l.slice(0, 1);
    }
  }

  function note(msg) { try { sessionStorage.setItem(MSG, msg); } catch (e) { /* */ } }
  function switchTo(to) {
    to = to === 'lite' ? 'lite' : 'classic';
    const from = inLite() ? 'lite' : 'classic';
    const ok = backup(from + ' → ' + to);
    localStorage.setItem(MODE, to); localStorage.removeItem(FAIL);
    note((to === 'lite' ? '⚡ Pulse Lite' : '🎮 Pulse Classic') + (ok ? ' · backup saved, restore it in Settings' : ' · storage is full, so no switch backup was saved'));
    location.href = to === 'lite' ? 'lite.html' : 'index.html';
  }

  // Put back the newest switch backup. The mode you are in now is kept.
  function restore(i) {
    const e = list()[i || 0]; if (!e) return false;
    backup('before restore');
    const keys = Object.assign({}, e.keys, { [MODE]: get() });
    return G.backup.restore(keys);
  }
  function restoreNewest() {
    const e = list()[0]; if (!e) return;
    if (!restore(0)) { if (typeof showToast === 'function') showToast('Could not restore — nothing was changed.'); return; }
    note(`↩️ Restored the backup from ${when(e.at)}. Tap Restore again to undo.`);
    location.reload();
  }
  function describe() {
    const e = list()[0];
    return e ? `Newest: ${when(e.at)} (${e.why}, ${e.n} workouts). ${list().length} kept on this phone.` : 'One is saved each time you switch between Lite and Classic.';
  }

  // What to tell the user on arrival (one message, once)
  function arrivalMessage() {
    let fail = null; try { fail = JSON.parse(localStorage.getItem(FAIL) || 'null'); } catch (e) { /* */ }
    if (fail && !inLite()) { localStorage.removeItem(FAIL); return `⚠️ Pulse Lite couldn't start (${fail.msg}), so Pulse Classic opened. Your workouts are safe. Try Lite again in Settings.`; }
    let m = null; try { m = sessionStorage.getItem(MSG); sessionStorage.removeItem(MSG); } catch (e) { /* */ }
    return m;
  }

  G.mode = { get, list, backup, switchTo, restore, restoreNewest, describe, arrivalMessage, inLite, KEYS: { MODE, BAK, FAIL } };

  // Classic: fill the Settings rows and show any arrival message
  if (!inLite()) {
    window.addEventListener('load', () => {
      const sub = document.getElementById('switchBakSub'), btn = document.getElementById('switchBakBtn');
      const fill = () => { if (sub) sub.textContent = describe(); if (btn) btn.disabled = !list().length; };
      fill(); document.addEventListener('visibilitychange', fill);
      // a banner, not a toast: game toasts on start-up would cover it
      const m = arrivalMessage(); if (!m) return;
      const b = document.createElement('div'); b.id = 'modeNote'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 10px);z-index:9999;display:flex;gap:10px;align-items:center;background:#121b24;border:1px solid #2a3a4a;border-radius:14px;padding:12px 14px;font:600 13px -apple-system,system-ui,sans-serif;color:#eef3f8;box-shadow:0 10px 30px rgba(0,0,0,.5)';
      b.innerHTML = '<span style="flex:1"></span><button type="button" aria-label="Dismiss" style="background:none;border:0;color:#eef3f8;font-size:18px;min-width:44px;min-height:44px">✕</button>';
      b.firstChild.textContent = m; b.lastChild.onclick = () => b.remove(); document.body.appendChild(b);
      if (!/couldn't start/.test(m)) setTimeout(() => b.remove(), 8000);
    });
  }
})();
