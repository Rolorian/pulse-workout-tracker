https://rolorian.github.io/pulse-workout-tracker/
Quick steps, open on safari, add to homepage, done



PULSE — WORKOUT TRACKER
Polished offline-first personal workout tracker (PWA).

Open index.html in a modern browser. Data is stored in localStorage on that device/browser.

TWO APPS, ONE SET OF WORKOUTS
- Pulse Lite (lite.html) is the default: a fast, quiet daily logger. Smart exercise chips,
  last session prefilled and nudged up, 2 taps to log a set, session mode with an automatic
  rest timer, hold timer, circuits, history, stats, backups. No game code is loaded.
- Pulse Classic (index.html) is the full app with the Realm, loot, rivals, pets and the rest.
- Switch in Settings (either app). Every switch keeps a dated copy of all saves on the phone;
  Settings → Switch backups → Restore puts the newest back in one tap (tap again to undo).
- index.html?classic always opens Classic for that visit. If Lite fails to start, Classic
  opens and says why. Classic pays rewards for Lite workouts the next time it runs, once.

FILES
- index.html ............ Pulse Classic (HTML + CSS + the main script: logging, timers,
                          skills/levels, achievements, history, stats); routes to Lite first
- lite.html, lite.js, lite.css .. Pulse Lite
- core.js ............... shared by both: workout data, custom exercises, settings, routines,
                          rest days, streaks, personal bests, sound and haptics
- mode.js ............... Lite/Classic switch, switch backups and restore
- circuit.css ........... circuit trainer styles (Classic, and Lite when Circuits is opened)
- safestore.js .......... save safety, loaded first: guarded writes, damaged-save repair,
                          daily safety copies, schema/migrations
- *.js (root) ........... feature modules loaded after the core, each adding to the shared
                          G object (loot, rivals, world, rpg/Realm, goals, nav, backup, ...)
- game.css .............. styles for the game modules
- vendor/ ............... small third-party libraries, vendored with their licences
- assets/ ............... art, fonts and music
- manifest.json ......... PWA manifest (now with icons)
- sw.js ................. service worker (real offline caching)
- icon-*.png, apple-touch-icon.png .. app icons
- tests/ ................ Playwright test suites (not part of the app, never precached)
- tools/ ................ art generators used during development

Includes:
- Today dashboard, workout + rest timers (with end-of-rest alarm)
- Jogging, press-ups, plank, sit-ups, squats, cycling and custom exercises
- Reps, minutes, seconds, kilometres, plus optional weight/load (kg)
- Back-dated entries, edit any logged workout, delete with Undo
- History with search + a month calendar view
- Streaks (with rest-day "freeze"), weekly stats, personal bests
- Per-exercise progress chart
- Routines: save a day's workout and re-log it in one tap
- RPG system: every exercise is its own 1-99 skill, grouped under 7
  categories, rolling up into a total level with unlockable titles
- Skill capes (per 99), Max/Comp/Trimmed capes, auto prestige past 99
- Reusable saved custom exercises (assign to a category, remembered)
- Level-up / cape-unlock popups with confetti
- Keyless weather (Open-Meteo, uses device location, optional)
- Sound + haptic toggles, retro/modern sound styles
- Export backup as JSON or CSV, import, delete-all
- No account / server / database — fully private & offline

INSTALL AS AN APP (iPhone/Android)
Serve all the files above from an HTTPS origin (e.g. GitHub Pages), open in
the browser, then use "Add to Home Screen". The service worker makes it load
fully offline after the first visit.

Note: the service worker caches the app shell. After deploying an update,
bump the CACHE version string at the top of sw.js so devices fetch the new files.

DEVELOPMENT
No build step and no package.json: the app is plain files, served as they are.
- Run locally:   python3 -m http.server 8782   then open http://localhost:8782
- Run the tests: tests/run.sh   (needs Node + Playwright with Chromium; see tests/README.md)
- CI:            .github/workflows/tests.yml runs the same suites on every push and PR
Rules of the road: keep plain JavaScript (no framework), keep it working offline,
never change the meaning of an existing save key (add a migration in safestore.js
instead), escape anything user-typed before it goes into HTML (esc()), and bump
CACHE in sw.js with every release.

LOOT / RIVALS / WORLD UPDATE
- Economy: coins from every workout (daily cap), gems from bosses/quests/streaks/events, dust from salvaging
- 8 rarity tiers (Common → Celestial), 200+ items: fitness-themed gear, named uniques, sets, consumables, themes, titles
- Crates with CS:GO-style roller + pity timer, daily spin wheel, double-or-nothing, scratch cards, gym slots
- Forge: enchant +1..+10 (can shatter from +5), fusion, salvage; daily shop; 28-slot bag + bank; collection log
- Rivals: 8 AI rivals, weekly leagues Bronze → Grandmaster, trash talk feed, 1v1 duels, nemesis system
- World map: 10 regions × 5 stages, region bosses; dungeons: roguelike runs with doors, relics, hearts, bosses
- Seasonal events: Halloween, Bonfire Night, Christmas advent, New Year, Valentine's, Easter egg hunt, Summer,
  Double XP weekends, Blood Moon nights. Preview any event with ?event=halloween (etc.)
- Particles: confetti, fireworks, golden rain, rarity light beams, damage numbers, screen shake, ambient seasonal effects
- Files: fx.js, loot.js, rivals.js, world.js, game.css (all cached offline by sw.js)
