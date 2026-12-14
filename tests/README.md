# Tests

Playwright scripts that drive the real app in a headless phone-sized browser.
Every run fails on any console error or any request that leaves this machine.

Run everything (starts a local server on port 8782 if one isn't running):

    tests/run.sh                 # all suites + the balance simulation
    tests/run.sh core offline    # just these suites

Or by hand:

    python3 -m http.server 8782        # from the repo root
    node tests/foundation.test.js      # needs `playwright` installed

| File | What it covers |
| --- | --- |
| `core.test.js` | Streaks and rest days, custom-exercise lookups, paged History and search, achievements, rest and workout timers, log-form shortcuts (favourites, recent, repeat yesterday), and a render-speed budget on a 6,000-log history |
| `circuit.test.js` | Circuit trainer: Tabata, EMOM, AMRAP, pyramid and other styles, difficulty, warm-up/cool-down, saved circuits, records, old circuit saves |
| `foundation.test.js` | Home layout, the save safety layer (repair, storage full, restore), backups, precache list, Adventure navigation |
| `offline.test.js` | Service worker install, booting and logging with no network, offline fallbacks |
| `overhaul.test.js` | Pets, muscle map, coach notes, locked backups, accessibility labels, boss rematches, challenges, dungeons |
| `lite.test.js` | Pulse Lite on an iPhone 13: Lite as default, Lite/Classic round trips, switch backups and one-tap restore, `?classic`, fallback to Classic when Lite fails or a file is missing, smart chips, prefill and nudges, 2-tap logging, steppers and numpad, inline bests, Undo, session mode and rest timer, hold timer, circuits, History edit, Stats, export and import, payouts for Lite sets, start-up speed on 6,000 logs, offline, screen fit. Also runs in America/Los_Angeles |
| `balance.sim.js` | Combat balance simulation (prints a table; no pass/fail) |

Tooling: Playwright only (already used by the project). No `package.json` and no
build step, on purpose. The app stays plain files that GitHub Pages serves as they are.

These files are not part of the app and are never precached by the service worker.
