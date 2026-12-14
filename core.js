/* Pulse — shared core. Loaded by both Pulse Classic (index.html) and Pulse Lite (lite.html), after safestore.js.
   Workout data, custom exercises, settings, routines, rest days, streaks, personal bests and the log-form helpers.
   Plus sound and haptics. No screens here: each mode draws its own. Plain globals, because the Classic modules already use them by name. */
// ============================================
// DATA & CONFIG
// ============================================
const KEY = "pulse-workouts-v2";
const MIN_KEY = "pulse-minimum-v2";
const ROUTINE_KEY = "pulse-routines-v1";
const RESTDAY_KEY = "pulse-restdays-v1";
const SETTINGS_KEY = "pulse-settings-v1";
const BACKUP_KEY = "pulse-last-backup-v1";
// Core exercise library — each exercise is its own trainable "skill",
// grouped under one of the 7 categories. These are what Max/Comp capes are based on.
const EXERCISES = [
  // Legs
  { icon: '🦵', name: 'Squats',                unit: 'reps',    cat: 'legs' },
  { icon: '🦵', name: 'Lunges',                unit: 'reps',    cat: 'legs' },
  { icon: '🦵', name: 'Calf raises',           unit: 'reps',    cat: 'legs' },
  { icon: '🧱', name: 'Wall sit',              unit: 'seconds', cat: 'legs' },
  { icon: '🦘', name: 'Jump squats',           unit: 'reps',    cat: 'legs' },
  { icon: '🍑', name: 'Glute bridges',         unit: 'reps',    cat: 'legs' },
  { icon: '🪜', name: 'Step-ups',              unit: 'reps',    cat: 'legs' },
  { icon: '🦵', name: 'Bulgarian split squats',unit: 'reps',    cat: 'legs' },
  // Chest
  { icon: '💪', name: 'Press-ups',             unit: 'reps',    cat: 'chest' },
  { icon: '🏋️', name: 'Bench press',           unit: 'reps',    cat: 'chest' },
  { icon: '💪', name: 'Dips',                  unit: 'reps',    cat: 'chest' },
  { icon: '🏋️', name: 'Incline press',         unit: 'reps',    cat: 'chest' },
  { icon: '🦅', name: 'Chest fly',             unit: 'reps',    cat: 'chest' },
  { icon: '💎', name: 'Diamond push-ups',      unit: 'reps',    cat: 'chest' },
  // Core
  { icon: '🔥', name: 'Sit-ups',               unit: 'reps',    cat: 'core' },
  { icon: '🧘', name: 'Plank',                 unit: 'minutes', cat: 'core' },
  { icon: '🔥', name: 'Crunches',              unit: 'reps',    cat: 'core' },
  { icon: '🔥', name: 'Leg raises',            unit: 'reps',    cat: 'core' },
  { icon: '🌀', name: 'Russian twists',        unit: 'reps',    cat: 'core' },
  { icon: '⛰️', name: 'Mountain climbers',     unit: 'reps',    cat: 'core' },
  { icon: '🚲', name: 'Bicycle crunches',      unit: 'reps',    cat: 'core' },
  // Cardio
  { icon: '🏃', name: 'Jogging',               unit: 'km',      cat: 'cardio' },
  { icon: '🚴', name: 'Cycling',               unit: 'km',      cat: 'cardio' },
  { icon: '🚣', name: 'Rowing',                unit: 'minutes', cat: 'cardio' },
  { icon: '🪢', name: 'Skipping',              unit: 'minutes', cat: 'cardio' },
  { icon: '🏊', name: 'Swimming',              unit: 'minutes', cat: 'cardio' },
  { icon: '🪜', name: 'Stair climb',           unit: 'minutes', cat: 'cardio' },
  { icon: '⚡', name: 'Sprints',               unit: 'reps',    cat: 'cardio' },
  // Arms
  { icon: '💪', name: 'Bicep curls',           unit: 'reps',    cat: 'arms' },
  { icon: '💪', name: 'Tricep dips',           unit: 'reps',    cat: 'arms' },
  { icon: '💪', name: 'Hammer curls',          unit: 'reps',    cat: 'arms' },
  { icon: '💪', name: 'Tricep extensions',     unit: 'reps',    cat: 'arms' },
  { icon: '🙆', name: 'Shoulder press',        unit: 'reps',    cat: 'arms' },
  { icon: '🙌', name: 'Lateral raises',        unit: 'reps',    cat: 'arms' },
  // Back
  { icon: '🏋️', name: 'Pull-ups',              unit: 'reps',    cat: 'back' },
  { icon: '🏋️', name: 'Rows',                  unit: 'reps',    cat: 'back' },
  { icon: '🏋️', name: 'Deadlift',              unit: 'reps',    cat: 'back' },
  { icon: '🏋️', name: 'Lat pulldown',          unit: 'reps',    cat: 'back' },
  { icon: '🧲', name: 'Face pulls',            unit: 'reps',    cat: 'back' },
  { icon: '🦸', name: 'Superman',              unit: 'reps',    cat: 'back' },
  { icon: '🏋️', name: 'Shrugs',                unit: 'reps',    cat: 'back' },
  // --- bodyweight / no-equipment ---
  { icon: '🔥', name: 'Burpees',               unit: 'reps',    cat: 'cardio' },
  { icon: '⭐', name: 'Jumping jacks',         unit: 'reps',    cat: 'cardio' },
  { icon: '🏃', name: 'High knees',            unit: 'reps',    cat: 'cardio' },
  { icon: '⛸️', name: 'Skater jumps',          unit: 'reps',    cat: 'cardio' },
  { icon: '🐻', name: 'Bear crawl',            unit: 'seconds', cat: 'cardio' },
  { icon: '🦵', name: 'Pistol squats',         unit: 'reps',    cat: 'legs' },
  { icon: '🦵', name: 'Sumo squats',           unit: 'reps',    cat: 'legs' },
  { icon: '💪', name: 'Wide push-ups',         unit: 'reps',    cat: 'chest' },
  { icon: '💪', name: 'Decline push-ups',      unit: 'reps',    cat: 'chest' },
  { icon: '🔺', name: 'Pike push-ups',         unit: 'reps',    cat: 'arms' },
  { icon: '🦵', name: 'Flutter kicks',         unit: 'reps',    cat: 'core' },
  { icon: '🧱', name: 'Side plank',            unit: 'seconds', cat: 'core' },
  { icon: '🥚', name: 'Hollow hold',           unit: 'seconds', cat: 'core' },
  { icon: '🐛', name: 'Inchworms',             unit: 'reps',    cat: 'core' },
  { icon: '👼', name: 'Reverse snow angels',   unit: 'reps',    cat: 'back' },
  { icon: '🐕', name: 'Bird dogs',             unit: 'reps',    cat: 'back' },
  { icon: '🚪', name: 'Door frame rows',       unit: 'reps',    cat: 'back' }
];
const CORE_SKILL_COUNT = EXERCISES.length;

// Saved custom exercises (reusable, remembered with their category/unit/icon)
const CUSTOM_KEY = "pulse-customs-v1";
// Parsed once per change of the stored text: exMeta()/icon() call this thousands of times per render.
let _customsRaw = null, _customsVal = [], _metaMap = null; // _metaMap: name -> metadata, see exMeta()
let _customsChecked = false; // checked once per task: a render asks thousands of times, and reading storage isn't free
function syncCustoms() {
  if (_customsChecked) return;
  _customsChecked = true; queueMicrotask(() => { _customsChecked = false; });
  const raw = localStorage.getItem(CUSTOM_KEY) || "[]";
  if (raw !== _customsRaw) {
    let v; try { v = JSON.parse(raw); } catch (e) { v = []; }
    _customsVal = Array.isArray(v) ? v.filter(c => c && typeof c.name === 'string').map(safeCustom) : [];
    _customsRaw = raw; _metaMap = null;
  }
}
// Saved customs come back from backups too, so the fields that go into markup and inline handlers are checked.
const UNIT_OK = /^(reps|minutes|seconds|km)$/;
const MARKUP = /[<>&"'`\\]/;
// Exercise names reach dozens of templates across the modules. Characters that could open a tag or leave an
// attribute are swapped for look-alikes, the same way everywhere, so a name still matches its own history.
function cleanName(n) { return String(n).replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '″').trim(); }
function safeCustom(c) {
  return Object.assign({}, c, {
    name: cleanName(c.name),
    unit: UNIT_OK.test(c.unit) ? c.unit : 'reps',
    cat: /^[a-z]{1,20}$/.test(c.cat) ? c.cat : 'custom',
    icon: typeof c.icon === 'string' && c.icon.length <= 8 && !MARKUP.test(c.icon) ? c.icon : '⭐'
  });
}
// Callers may edit what they get back before saving it, so they get copies, never the cache itself.
function getCustoms() { syncCustoms(); return _customsVal.map(c => Object.assign({}, c)); }
function saveCustoms(arr) { localStorage.setItem(CUSTOM_KEY, JSON.stringify(arr)); _customsChecked = false; }
function addCustom(name, unit, cat) {
  const customs = getCustoms();
  if (!customs.some(c => c.name.toLowerCase() === name.toLowerCase())) {
    customs.push({ icon: '⭐', name: name, unit: unit, cat: cat || 'custom' });
    saveCustoms(customs);
  }
}
function removeCustom(name) {
  saveCustoms(getCustoms().filter(c => c.name.toLowerCase() !== name.toLowerCase()));
}

// Everything pickable in the log sheet = core library + saved customs
function pickableExercises() { const core = new Set(EXERCISES.map(e => e.name)); return EXERCISES.concat(getCustoms().filter(c => !core.has(c.name))); }

// Exercises that need gym kit (bars, dumbbells, machines, a pool). Everything else counts as bodyweight.
const GYM_EXERCISES = new Set(['Bench press', 'Incline press', 'Chest fly', 'Dips', 'Bicep curls', 'Hammer curls', 'Tricep extensions',
  'Shoulder press', 'Lateral raises', 'Pull-ups', 'Rows', 'Deadlift', 'Lat pulldown', 'Face pulls', 'Shrugs', 'Rowing', 'Swimming']);
const HARD_BODYWEIGHT = new Set(['Pistol squats', 'Pike push-ups', 'Decline push-ups', 'Diamond push-ups', 'Burpees', 'Bulgarian split squats', 'Inchworms']);
function isBodyweight(name) { return !GYM_EXERCISES.has(name); }
function trainStyle() { return (typeof settings !== 'undefined' && settings.trainStyle) || 'bodyweight'; }
// Exercises quests/dungeons should ask for, based on the training-style setting
function questExercisePool(unit) {
  unit = unit || 'reps';
  const all = pickableExercises().filter(e => e.unit === unit);
  if (trainStyle() === 'bodyweight') return all.filter(e => isBodyweight(e.name));
  return all;
}
// Bodyweight moves first in pickers when training at home
function sortForStyle(list) { return trainStyle() === 'bodyweight' ? list.slice().sort((a, b) => isBodyweight(b.name) - isBodyweight(a.name)) : list; }

// Metadata for any exercise name (core, custom, or legacy-logged)
function exMeta(name) {
  syncCustoms();
  if (!_metaMap) { _metaMap = new Map(); pickableExercises().forEach(e => { if (!_metaMap.has(e.name)) _metaMap.set(e.name, e); }); }
  return _metaMap.get(name) || null;
}

// Legacy EX shape kept for the quick-pick helpers that still use it
const EX = EXERCISES.map(e => [e.icon, e.name, e.unit]).concat([["⭐", "Custom", "reps"]]);
// Make one stored workout safe to use: numbers stored as text become numbers (otherwise totals turn into
// "015"-style strings), sets are a whole number of at least 1, and fields the app doesn't know are kept.
// Returns null for an entry that can't be placed in history (no exercise, date or amount).
function normalizeWorkout(it) {
  if (!it || typeof it !== 'object' || Array.isArray(it)) return null;
  const amount = Number(it.amount);
  if (it.exercise == null || String(it.exercise).trim() === '' || !it.date || !isFinite(amount)) return null;
  const date = String(it.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const w = Object.assign({}, it);
  w.exercise = cleanName(it.exercise);
  w.amount = amount;
  // these fields are written into markup and inline handlers, so anything odd is replaced (a shared backup could carry markup)
  w.unit = /^[a-z]{1,12}$/i.test(it.unit) ? String(it.unit) : 'reps';
  w.date = date;
  if (it.id != null && !isFinite(Number(it.id))) w.id = Date.now() + Math.floor(Math.random() * 1e6);
  else if (it.id != null) w.id = Number(it.id);
  if (w.feeling != null && (typeof w.feeling !== 'string' || w.feeling.length > 8 || MARKUP.test(w.feeling))) w.feeling = '';
  w.sets = Math.max(1, Math.round(Number(it.sets) || 1));
  if (it.weight != null && it.weight !== '') { const kg = Number(it.weight); w.weight = isFinite(kg) && kg > 0 ? kg : null; }
  if (w.time != null) w.time = /^\d{1,2}:\d{2}(:\d{2})?$/.test(String(w.time)) ? String(w.time) : '';
  return w;
}

// Load the workout list without ever crashing the app or silently losing an entry:
// anything unusable is set aside under pulse-corrupt-pulse-workouts-v2 (the save-safety layer's convention).
function loadWorkouts() {
  let raw = null, list;
  try { raw = localStorage.getItem(KEY); list = JSON.parse(raw || "[]"); } catch (e) { list = null; }
  if (!Array.isArray(list)) list = list && typeof list === 'object' && Array.isArray(list.workouts) ? list.workouts : null;
  if (!list) {
    if (raw && raw !== 'null') { try { localStorage.setItem('pulse-corrupt-' + KEY, raw); } catch (e) { /* */ } }
    return [];
  }
  const good = [], bad = [];
  list.forEach(it => { const w = normalizeWorkout(it); if (w) good.push(w); else bad.push(it); });
  if (bad.length) {
    try {
      const prev = JSON.parse(localStorage.getItem('pulse-corrupt-workout-entries') || '[]');
      localStorage.setItem('pulse-corrupt-workout-entries', JSON.stringify((Array.isArray(prev) ? prev : []).concat(bad).slice(-500)));
      localStorage.setItem(KEY, JSON.stringify(good));
    } catch (e) { /* keep the original text if it can't be set aside */ }
  }
  return good;
}

// A workout id no other entry has. Date.now() alone repeats when two entries are made in the same millisecond.
function newWorkoutId() {
  let id = Date.now();
  const used = new Set(workouts.map(w => w.id));
  while (used.has(id)) id++;
  return id;
}

let workouts = loadWorkouts();

let editingId = null;            // when editing an existing workout

// Settings (sounds / haptics on by default)
function getSettings() {
  try { return Object.assign({ sound: true, haptics: true, soundStyle: 'modern', trainStyle: 'bodyweight', bootHud: true }, JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}")); }
  catch (e) { return { sound: true, haptics: true, soundStyle: 'modern' }; }
}
let settings = getSettings();
function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }

// Local-time date key (yyyy-mm-dd) — used EVERYWHERE so streaks/heatmap/calendar
// never drift by a day across timezones or around midnight.
function dateKey(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// Escape user-entered text before putting it in innerHTML.
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
// Escape for use inside a single-quoted inline handler argument.
function escAttr(s) {
  return String(s == null ? "" : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// Rest days (planned days that don't break your streak)
function getRestDays() {
  try { return JSON.parse(localStorage.getItem(RESTDAY_KEY) || "[]"); } catch (e) { return []; }
}
function saveRestDays(arr) { localStorage.setItem(RESTDAY_KEY, JSON.stringify(arr)); }

// Routines (saved workout templates)
function getRoutines() {
  try { return JSON.parse(localStorage.getItem(ROUTINE_KEY) || "[]"); } catch (e) { return []; }
}
function saveRoutines(arr) { localStorage.setItem(ROUTINE_KEY, JSON.stringify(arr)); }

function getCategoryForExercise(exercise, customCategory) {
  if (customCategory) return customCategory;
  const m = exMeta(exercise);
  if (m) return m.cat;
  const lb = window.libFind && libFind(exercise);
  if (lb && lb.c && lb.c !== 'custom') return lb.c;
  const lower = (exercise || '').toLowerCase();
  if (lower.includes('squat') || lower.includes('lunge') || lower.includes('leg') || lower.includes('calf')) return 'legs';
  if (lower.includes('press') || lower.includes('bench') || lower.includes('push') || lower.includes('chest') || lower.includes('dip')) return 'chest';
  if (lower.includes('plank') || lower.includes('sit') || lower.includes('crunch') || lower.includes('core') || lower.includes('ab')) return 'core';
  if (lower.includes('run') || lower.includes('jog') || lower.includes('cycle') || lower.includes('cardio') || lower.includes('km')) return 'cardio';
  if (lower.includes('curl') || lower.includes('tricep') || lower.includes('pull') || lower.includes('arm') || lower.includes('bicep')) return 'arms';
  if (lower.includes('row') || lower.includes('deadlift') || lower.includes('pull') || lower.includes('back') || lower.includes('lat')) return 'back';
  return 'custom';
}

// How much a log adds up to: amount per set × sets (3 × 15 press-ups is 45). Totals everywhere use this.
// Local midnight on the Monday of d's week (weeks run Monday to Sunday everywhere in Pulse).
function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
// Sums of decimals (2.6 + 7.5 km) can come out as 10.100000000000001; show at most two decimals.
function round2(n) { return Math.round(n * 100) / 100; }

function vol(w) { return (Number(w.amount) || 0) * (w.sets || 1); }
// The same, expressed in another unit where that makes sense (seconds <-> minutes); 0 if it can't be.
function volIn(w, unit) {
  if (w.unit === unit) return vol(w);
  if (w.unit === 'seconds' && unit === 'minutes') return vol(w) / 60;
  if (w.unit === 'minutes' && unit === 'seconds') return vol(w) * 60;
  return 0;
}

function getStreak() {
  const rest = new Set(getRestDays());
  const logged = new Set(workouts.map(w => w.date)); // one pass instead of a scan per streak day
  let streak = 0;
  let d = new Date();
  // "Today pending": if nothing is logged today yet, don't reset the streak to 0 —
  // start counting from yesterday so the number holds until the day is actually missed.
  const tKey = dateKey(d);
  if (!logged.has(tKey) && !rest.has(tKey)) d.setDate(d.getDate() - 1);
  while (true) {
    const key = dateKey(d);
    if (logged.has(key)) { streak++; d.setDate(d.getDate() - 1); }
    else if (rest.has(key)) { d.setDate(d.getDate() - 1); } // rest day freeze: keeps streak alive
    else break;
  }
  return streak;
}

const todayKey = () => {
  let d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};

const fmtDate = (k) => {
  return new Date(k + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
};

const icon = (n) => {
  const m = exMeta(n);
  if (m) return m.icon;
  const found = EX.find(x => x[1] === n);
  return found ? found[0] : "⭐";
};

// Recompute PR flags across ALL workouts in chronological order, so back-dating
// or deleting entries can never leave stale 🏆 flags behind.
// Estimated one-rep max (Epley) for a weighted set of reps; 0 when the set has no weight.
function est1RM(w) { return w && w.unit === 'reps' && w.weight > 0 && w.amount > 0 ? w.weight * (1 + w.amount / 30) : 0; }

// A PR is a new best amount for that exercise and unit, or, for weighted reps, a new best estimated 1RM
// (so 6 × 80 kg counts after 10 × 20 kg). The two bests are tracked separately, so adding the weight rule
// only ever adds PRs: nothing that was a PR before stops being one.
function recomputePRs() {
  const best = {}; // "exercise|unit" -> best amount seen so far (chronologically)
  const best1RM = {}; // "exercise" -> best estimated 1RM so far
  const order = workouts.map((w, i) => i).sort((a, b) => {
    const wa = workouts[a], wb = workouts[b];
    const ka = (wa.date || '') + 'T' + (wa.time || '00:00');
    const kb = (wb.date || '') + 'T' + (wb.time || '00:00');
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return (wa.id || 0) - (wb.id || 0);
  });
  order.forEach(i => {
    const w = workouts[i];
    const k = w.exercise + '|' + w.unit;
    let pr = false;
    if (best[k] === undefined || w.amount > best[k]) { pr = true; best[k] = w.amount; }
    const e = est1RM(w);
    if (e > 0) { if (best1RM[w.exercise] !== undefined && e > best1RM[w.exercise] + 1e-9) pr = true; if (!(best1RM[w.exercise] >= e)) best1RM[w.exercise] = e; }
    w.isPR = pr;
  });
}

const FAV_KEY = 'pulse-favs-v1';
function getFavs() {
  try { const a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch (e) { return []; }
}

const entryKey = w => (w.date || '') + ' ' + (w.time || '00:00');
// Newest first, one per exercise
function recentExercises(n) {
  const seen = new Set(); const out = [];
  const sorted = workouts.slice().sort((a, b) => entryKey(b) < entryKey(a) ? -1 : entryKey(b) > entryKey(a) ? 1 : 0);
  for (const w of sorted) { if (!seen.has(w.exercise)) { seen.add(w.exercise); out.push(w.exercise); if (out.length >= n) break; } }
  return out;
}
function lastOf(name) {
  let best = null;
  workouts.forEach(w => { if (w.exercise === name && w.id !== editingId && (!best || entryKey(w) >= entryKey(best))) best = w; });
  return best;
}
function daysAgoText(key) {
  const d = Math.round((new Date(todayKey() + 'T12:00').getTime() - new Date(key + 'T12:00').getTime()) / 864e5);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago';
}

const PLAUSIBLE_MAX = { reps: 500, minutes: 600, seconds: 3600, km: 250 };

// ============================================
// SOUND SYSTEM (RuneScape Style Jingles!)
// ============================================
let audioCtx = null;
let audioInitialized = false;

function initAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.log('Audio not supported');
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  audioInitialized = true;
}

function playSound(type) {
  if (!settings.sound) return;
  try {
    initAudio();
    if (!audioCtx) return;
    
    const now = audioCtx.currentTime;
    
    switch(type) {
      case 'achievement':
        // RuneScape achievement jingle - ascending happy melody
        playNote(523, 0.15, now);
        playNote(659, 0.15, now + 0.15);
        playNote(784, 0.2, now + 0.3);
        playNote(1047, 0.3, now + 0.55);
        break;
        
      case 'levelup':
        // RuneScape level up jingle - rising triumphant
        playNote(440, 0.1, now);
        playNote(554, 0.1, now + 0.12);
        playNote(659, 0.1, now + 0.24);
        playNote(784, 0.1, now + 0.36);
        playNote(988, 0.1, now + 0.48);
        playNote(1175, 0.4, now + 0.6);
        break;
        
      case 'pr':
        // PR celebration - short victorious burst
        playNote(880, 0.1, now);
        playNote(1109, 0.1, now + 0.1);
        playNote(1319, 0.25, now + 0.2);
        break;
        
      case 'click':
        // Soft click for UI interactions
        playNote(800, 0.05, now);
        break;

      case 'alarm':
        // Rest-over alarm — three rising beeps, louder
        playNote(880, 0.18, now);
        playNote(880, 0.18, now + 0.25);
        playNote(1175, 0.35, now + 0.5);
        break;

      default:
        break;
    }
  } catch(e) {
    // Silently fail if audio isn't supported
  }
}

// Richer, bell-like note: a triangle body + a quiet sine octave for sparkle,
// with a soft attack and smooth exponential release (no clicky edges).
function playNote(freq, duration, startTime, opts) {
  if (!audioCtx) return;
  try {
    opts = opts || {};
    // Retro: single square-wave voice, like classic RuneScape chiptune jingles.
    if (settings.soundStyle === 'retro') {
      const g = audioCtx.createGain();
      g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.09, startTime);
      g.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
      const osc = audioCtx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.connect(g);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
      return;
    }
    const type = opts.type || 'triangle';
    const peak = opts.gain != null ? opts.gain : 0.12;

    const g1 = audioCtx.createGain();
    g1.connect(audioCtx.destination);
    g1.gain.setValueAtTime(0.0001, startTime);
    g1.gain.exponentialRampToValueAtTime(peak, startTime + 0.015);
    g1.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    const osc = audioCtx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    osc.connect(g1);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);

    // sparkle layer an octave up
    const g2 = audioCtx.createGain();
    g2.connect(audioCtx.destination);
    g2.gain.setValueAtTime(0.0001, startTime);
    g2.gain.exponentialRampToValueAtTime(peak * 0.22, startTime + 0.015);
    g2.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    osc2.connect(g2);
    osc2.start(startTime);
    osc2.stop(startTime + duration + 0.02);
  } catch (e) {}
}

// ============================================
// HAPTIC SYSTEM
// ============================================
// iPhone: Safari has no Vibration API, but toggling an <input switch> (iOS 18+) triggers the Taptic Engine
function iosTap() {
  try {
    const label = document.createElement('label'); label.setAttribute('aria-hidden', 'true'); label.style.display = 'none';
    const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', '');
    label.appendChild(input); document.head.appendChild(label); label.click(); document.head.removeChild(label);
  } catch (e) {}
}
function iosHaptic(type) {
  const taps = { light: [0], selection: [0], medium: [0], heavy: [0, 60], success: [0, 90], error: [0, 80, 160], levelup: [0, 70, 140, 230] }[type] || [0];
  taps.forEach((ms) => (ms ? setTimeout(iosTap, ms) : iosTap()));
}
function haptic(type = 'light') {
  if (!settings.haptics) return;
  // Before the first tap browsers refuse vibration (and log an error each time), so skip until then.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (!navigator.vibrate) { iosHaptic(type); return; }
  const patterns = {
    light: 12,
    medium: 22,
    heavy: 45,
    success: [14, 40, 22],
    error: [40, 80, 40],
    selection: [6],
    levelup: [12, 28, 12, 28, 45]
  };
  const pattern = patterns[type] || patterns.light;
  navigator.vibrate(pattern);
}

// ---- shared write path: every mode saves workouts the same way ----
// Save the list with fresh PR flags. Classic's persist() adds a render on top.
function storeWorkouts() {
  recomputePRs();
  localStorage.setItem(KEY, JSON.stringify(workouts));
}
// Would this set be a personal best right now? (for the 🏆 callout; stored flags come from recomputePRs)
function prCheck(name, unit, amount, weight) {
  let prevBest = 0, has = false, prev1RM = 0;
  workouts.forEach(w => {
    if (w.exercise !== name) return;
    if (w.unit === unit) { has = true; if (w.amount > prevBest) prevBest = w.amount; }
    prev1RM = Math.max(prev1RM, est1RM(w));
  });
  const new1RM = est1RM({ unit, amount, weight });
  const weightPR = new1RM > 0 && prev1RM > 0 && new1RM > prev1RM + 1e-9;
  return { isPR: !has || amount > prevBest || weightPR, weightPR, new1RM, prevBest, first: !has };
}
// Add one workout (not saved yet: call storeWorkouts or persist). Returns the stored entry.
function addWorkout(f) {
  const w = {
    id: newWorkoutId(), exercise: f.exercise, amount: f.amount, sets: Math.max(1, Math.round(f.sets || 1)), unit: f.unit,
    date: f.date || todayKey(), time: f.time != null ? f.time : new Date().toTimeString().slice(0, 5),
    isPR: !!f.isPR, feeling: f.feeling || '', notes: f.notes || '', weight: f.weight > 0 ? f.weight : null, category: f.category || null
  };
  if (f.via) w.via = f.via;
  workouts.push(w);
  return w;
}
// Re-read the list from storage (the other mode, or another tab, may have written since this page loaded).
function reloadWorkouts() { workouts = loadWorkouts(); return workouts; }
