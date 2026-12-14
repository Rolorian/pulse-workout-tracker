/* Pulse — core data layer, shared by Pulse Classic (index.html) and Pulse Lite (lite.html).
   Storage keys, the exercise list, custom exercises, loading and repairing saved workouts, settings,
   rest days, routines, the daily minimum, totals, streaks and personal bests. No screens, no game.
   Loaded after safestore.js and before everything else. The globals here (workouts, settings, …) are
   shared with the other scripts, which read and assign them directly. */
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

// Prestige (derived automatically past 99 — see getPrestige)
const PRESTIGE_KEY = "pulse-prestige-seen-v1";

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

// ============================================
// DAILY MINIMUM CONFIG
// ============================================
const DEFAULT_MINIMUM = [
  { id: 'pressups', name: 'Press-ups', icon: '💪', target: 100, unit: 'reps', enabled: true },
  { id: 'squats', name: 'Squats', icon: '🦵', target: 100, unit: 'reps', enabled: true },
  { id: 'situps', name: 'Sit-ups', icon: '🔥', target: 100, unit: 'reps', enabled: true },
  { id: 'plank', name: 'Plank', icon: '🧘', target: 5, unit: 'minutes', enabled: true },
  { id: 'jogging', name: 'Jogging', icon: '🏃', target: 5, unit: 'km', enabled: true }
];

function getMinimumConfig() {
  const saved = localStorage.getItem(MIN_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      // Merge with defaults to ensure all fields exist
      return DEFAULT_MINIMUM.map(d => {
        const found = parsed.find(p => p.id === d.id);
        return found ? { ...d, ...found } : d;
      });
    } catch (e) { return DEFAULT_MINIMUM; }
  }
  return DEFAULT_MINIMUM;
}

function saveMinimumConfig(config) {
  localStorage.setItem(MIN_KEY, JSON.stringify(config));
}


const CATEGORIES = [
  { id: 'legs', name: '🦵 Legs', xp: 0, level: 1 },
  { id: 'chest', name: '💪 Chest', xp: 0, level: 1 },
  { id: 'core', name: '🔥 Core', xp: 0, level: 1 },
  { id: 'cardio', name: '🏃 Cardio', xp: 0, level: 1 },
  { id: 'arms', name: '💪 Arms', xp: 0, level: 1 },
  { id: 'back', name: '🏋️ Back', xp: 0, level: 1 },
  { id: 'custom', name: '⭐ Custom', xp: 0, level: 1 }
];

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

function getTotalForExercise(ex) {
  return workouts.filter(w => w.exercise === ex).reduce((s, w) => s + vol(w), 0);
}

function getTotalReps() {
  return workouts.filter(w => w.unit === 'reps').reduce((s, w) => s + vol(w), 0);
}

function getUniqueExercises() {
  return new Set(workouts.map(w => w.exercise)).size;
}

function getTotalVolume() {
  return workouts.reduce((s, w) => s + vol(w), 0);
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

function getBestSession() {
  if (workouts.length === 0) return null;
  const sessions = {};
  workouts.forEach(w => {
    if (!sessions[w.date]) sessions[w.date] = [];
    sessions[w.date].push(w);
  });
  let best = null;
  let bestScore = 0;
  Object.keys(sessions).forEach(date => {
    const dayWorkouts = sessions[date];
    const totalReps = dayWorkouts.filter(x => x.unit === 'reps').reduce((s, x) => s + vol(x), 0);
    const totalMins = dayWorkouts.filter(x => x.unit === 'minutes').reduce((s, x) => s + vol(x), 0);
    const totalKm = dayWorkouts.filter(x => x.unit === 'km').reduce((s, x) => s + vol(x), 0);
    const prs = dayWorkouts.filter(x => x.isPR).length;
    const volume = totalReps + (totalMins * 3) + (totalKm * 5);
    const score = volume + (prs * 20);
    if (score > bestScore) {
      bestScore = score;
      best = { date, totalReps, totalMins, totalKm, prs, volume, count: dayWorkouts.length };
    }
  });
  return best;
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

