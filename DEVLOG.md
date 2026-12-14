# Pulse Realm — development log

## 2026-12-14 · Pulse Lite

**Goal:** a fast, zero-clutter daily logger next to Classic, sharing the same workouts, with a safe way back.

### Shipped
- **Shared core (`core.js`).** Workout data, custom exercises, settings, routines, rest days, streaks, personal bests, the log-form helpers, sound and haptics moved out of `index.html` unchanged. New shared write path: `addWorkout`, `prCheck`, `storeWorkouts`, `reloadWorkouts`.
- **Payout fix.** `loot.js` kept only the newest 6,000 paid workout ids, so past 6,000 workouts the oldest were paid again on every save (2,404 repeats in the test). It now keeps every live id plus the last 1,000 deleted ones. Lite sets are paid by Classic on its next start, once.
- **Switching (`mode.js`).** Settings in both apps. Each switch keeps a dated copy of every save (newest 3); one-tap Restore, which itself keeps a copy so the same tap undoes it. `?classic` forces Classic. Lite's start-up guard opens Classic with the reason if Lite throws, a file is missing, or it stalls for 10 s.
- **Pulse Lite (`lite.html`, `lite.js`, `lite.css`).** Smart chips by weekday and hour; last session prefilled and nudged (+1 rep; 12 weighted reps move the weight up); 56 px steppers and a bottom numpad, so the phone keyboard never opens; 2 taps to log; 5-second Undo instead of confirms; inline 🏆 callouts; session mode with automatic rest timer and target sets; hold timer for planks; Classic's circuit trainer loaded on demand; History with edit; Stats; full, locked and import backups; the game link off by default.
- **Lite is the default.** Existing installs open into Lite once with a note and a Classic button; a saved Classic choice is kept.

### Numbers
- Lite ready in ~50 ms with 6,000 workouts (Classic 260–600 ms on the same machine). Lite loads under a tenth of Classic's code.
- Tests: core 47, circuit 37, foundation 17, offline 7, overhaul 14, lite 56 (lite and core also in America/Los_Angeles). All pass.

### Left as is
- Circuits run in Lite without Classic's circuit coin bonus (no game code there); their workouts are still paid normally by Classic.
- Coins for many Lite workouts paid at once still respect Classic's daily coin cap.
- The 30-day plank challenge stays in Classic (it is part of the reward system); Lite has a hold timer.

## 2026-10-31 · Milestone 3: game feel, bonds, Adventure revamp

**Creative direction (agreed with Murtadha)**
- Combat: weighty, with flashy big moments.
- Art: dark-fantasy pixel art.
- Only the Realm and the Adventure sub-tabs get the RPG look; Home, Hero, Loot and Stats stay as they are.
- First new system: NPC bonds and a changing village.

### Audit — the weakest moments before this milestone
- **Combat.** Attacks were straight-line slides with no wind-up or follow-through. Damage landed on timers instead of on contact. There was no hit-stop, crits looked like normal hits, enemies faded out on death, bosses had no entrance, blocks had no visual, and the HP bar jumped.
- **Exploration.** Characters stood perfectly still between steps. Walking had no sound, interactable things gave no hint until tapped, a tap you couldn't reach only showed a red circle, and the camera was locked dead-centre.
- **Village.** NPCs had one-line or quest-only dialogue. Nothing changed as you progressed, and there were no relationships.
- **Adventure sub-tabs (Map, Dungeons, Village, Battle).** They still used the generic dashboard style, didn't know about Realm progress, and the Map didn't show Realm conquests.

### Shipped
**Combat director**
- A battle clock that hit-stop and slow-motion can bend, plus tweens and a timeline. Damage now lands on the exact frame of contact.
- Hero moves:
  - Strike: wind-up → dash → swing with a weapon trail → impact → recovery.
  - Smash: crouch → leap → slam, with a shockwave and dust.
  - Flurry: two swings in alternating directions.
  - Guard: brace with a shield bubble, then a counter-dash.
- Impacts: white flash on the enemy, knockback with squash-and-stretch, sparks, and hit-stop (65 ms normal, 110 ms heavy, 130 ms crit).
- Crits: slow-motion, camera punch, white flash, gold "CRITICAL" number with an overshoot pop.
- Killing blow: slow-motion and zoom, the enemy shatters into its own pixels, then the hero strikes a victory pose.
- Enemy turns:
  - Wind-up with a red glow, then a lunge.
  - Heavy attacks dim the screen and pull the camera in.
  - Blocks clang with blue sparks.
  - When you're hit, the hero flashes red and gets knocked back, and the hearts shake.
- During your turn, heavy attacks are telegraphed with a pulsing red glow and a HEAVY tag.
- Boss introductions: letterbox bars, a slow push-in and a title card ("Master of Starter Meadow" / "World Boss" / "Lord of …"). Tap to skip.
- The enemy HP bar has a damage trail. Move buttons slide in each turn.
- Synthesised foley layered under the pack sounds: whoosh, crack, thud, crit chime, finisher boom, clang, hurt, growl, warning beeps, heal, boss rumble.
- Screen shake setting: Off, Low or Full.

**Exploration**
- Characters breathe while idle (a one-pixel squash) and bounce on their passing steps.
- Footstep sounds for the hero.
- Interaction bubbles appear over nearby people, chests, buildings, the board and waystones.
- Tapping a spot you can't reach makes the hero turn, hop and bump with a sound.
- The camera eases ahead in the direction you're walking.
- NPCs emote when you talk to them (! / … / heart).

**Bonds and a changing village**
- 8 villagers: Oren, Mira, Bo and Pip, plus Hana, Tomas, Ade and Lin, who move in when their building is restored.
- Bond hearts 0–5: +1 for the first visit each day, +3 for a favour, +1 for a partial favour. Missed days never cost bond.
- Favours are short training sessions using the same rep counter. Volume is sized from your own recent sets, capped at a comfortable single set, and the session can stop any time. Each one is logged to your history.
- Bond 3 perks: Mira 20% off, Bo a daily whetstone, Oren and Ade a daily potion, Lin a daily full heal, Pip a hidden daily chest, Hana cheaper and sharper whetstones, Tomas "Well-fed" +20% damage.
- Each bond level gives a gift and a level-up card with a personal line.
- Dialogue changes by bond tier and by context: conquered bosses, your streak, late hours.
- Reputation (Newcomer → Legend of the Valley) and Prosperity, both built from what you've actually done.
- Prosperity adds lanterns, flower beds, market stalls and new townsfolk who talk about your deeds.
- ☰ ▸ Villagers journal.

**Adventure sub-tabs revamp**
- Dark-fantasy pixel skin scoped to the Adventure tab: plum panels, parchment text, square frames, Silkscreen/Pixelify type, pressable buttons.
- Each sub-tab opens with an "In the Realm" portal showing Realm progress, with a button that travels there.
- Realm conquests now sync to the Map screen on launch.

### Tested
- Ran in Playwright at iPhone size:
  - The full quest flow.
  - A battle with captured animation frames, a boss intro and a world-boss fight.
  - Mira's favour session: logged to history, bond level 1.
  - A bond level-up card and the villager journal.
  - All 10 regions and the dungeons.
  - All four sub-tab portals.
  - Regression suites for the nav, game, hero and pets/village tests.
- No console errors.

### Known limits / next
- Portal art can take half a second to appear the first time, while sprites load.
- There are no building interiors yet, so favours happen outdoors.
- Next up: combat depth, meaning enemy weaknesses and resistances per exercise and a Momentum combo meter. After that, building interiors.

## 2026-10-31 · Milestone 4: tactical combat and a personal soundtrack
- **Weaknesses and resistances.** Every creature belongs to one of five families: soft, slither, shell, fighter or spirit.
  - Each family takes ×1.5 damage from one move and ×0.6 from another.
  - Region bosses, dungeon lords and world bosses have families too.
  - You discover the matchups by hitting with each move: "WEAK TO SMASH" or "RESISTS FLURRY" pops up and is remembered in `R.lore`.
  - Once discovered, the enemy plate shows chips and the move buttons get WEAK or RESIST tags.
- **Momentum.** Switching to a different exercise than last turn adds a step, worth +10% each, up to 3. At 3 you get SURGE (+30%). Repeating the same move resets it. The pips sit above the moves, and each button previews "chain +X%" or "breaks chain". This rewards varied training in a natural way.
- **Soundtrack slots for every place and fight.** There are 18 slots:
  - Places: Pulsehaven, an all-regions fallback, each of the 10 regions, and dungeons.
  - Fights: battles, elite fights, bosses, world bosses, and a victory fanfare.
  - Unset slots fall back down a chain: region → all regions → default; world boss → boss; elite → battle.
  - A music volume slider is included.
  - Files are stored in IndexedDB on the device only. Nothing copyrighted is shipped in the repo.
- **Tested.** A slime fight played Strike → Flurry → Smash: resist ×0.6 and weak ×1.5 applied, momentum went 0 → 1 → 2, both lore entries were discovered, and there were no errors. The soundtrack menu renders all 18 slots.

## 2026-10-31 · Milestone 5: visual identity overhaul (village benchmark → everywhere)
- **Baseline audit:**
  - Hard square tile seams everywhere.
  - No cast shadows.
  - A static world.
  - Night was a flat tint.
  - Dungeon walls were scattered outline pieces.
  - CSS-box UI.
  - The battle backdrop was a generic grass patch.
- **Shipped (engine-wide, so every region benefits):**
  - Dithered organic terrain blending.
  - Baked sun shadows.
  - Three-band wind sway.
  - Water with foam, bank shadow, shimmer and ripples.
  - A quarter-resolution light map with lamps, torches, your lantern, buddy and boss light, and fireflies.
  - Daylight shafts.
  - Birds with shadows, and butterflies.
  - Dungeon architecture: brick faces, rim-lit tops, occlusion, worn floors, flickering torches.
  - Elite and boss ground auras.
  - Snow ground tint so white props read.
  - Generated pixel frames and icons across all Realm UI.
  - Battles staged on the real location.
- **Village benchmark:**
  - A mill pond with lilies and reeds.
  - Pennants and lived-in doorsteps on rebuilt buildings.
  - Hana and Ade at work.
- **Performance:** the world now renders at CSS resolution with integer upscaling, and off-screen props and characters are culled. Measured 61 fps with everything on (it was 30 before the change and 38 before the overhaul) in headless Chromium at iPhone 14 Pro Max size.
- **New doc:** STYLE_GUIDE.md.

## 2026-10-31 · Art Phase 1: Pulse character set (approved style: chunky, earthy, OSRS-inspired originals)
- `tools/chargen.py` is a character generator in the new house style. All 25 humanoids are generated from one template set:
  - front, back and side templates
  - 4-frame walk with arm swing
  - attack, jump, knocked-down and victory poses
  - top-left light shading and a 1-pixel ink outline
- The output keeps the engine's sheet layout (64×112), so it works with no engine changes. Portraits are generated as well.
- The cast covers: the hero, Oren, Mira, Bo, Pip, Hana, Tomas, Ade, Lin, the townsfolk, all 8 league buddies, the goblin, skeleton, Dark Knight, Titan Guard, Shadow and Frost Giant.
- Every design is original. Only the general style is inspired by OSRS: no Jagex characters or art are copied.
- ☰ ▸ "Character art: Pulse / Classic" switches back to the pack sprites at any time.
- Next phases: buildings, trees and ground tiles; then monsters and bosses.

## 2026-10-31 · Art Phases 2 + 3 + extras: the whole world in the Pulse style
- **`tools/envgen.py`:**
  - 13 seamless ground tiles: two grasses, meadow and forest trails, sand, flagstones, cobbles, brick, two snows, ice, water and dungeon flags.
  - 40+ props:
    - Buildings: a slate-roofed stone hall, a stone manor, a thatched timber cottage and a tiled timber training hall.
    - Ruins, rubble, a shed, the market stall, the village gateway, the notice board, the field, the cave mouth, the rune waystone, dungeon stairs and an igloo.
    - Trees and rocks: oak, birch, pine, snowy pine, a big bush, rocks, a boulder and stumps.
    - Small props: a fence, flowers, tufts, a pot, a crate, a lantern, a signpost, a lily pad and a ladder.
  - Everything is laid out in one atlas (`env2.png`) and resolved at draw time, so terrain blending, shadows and wind all work with the new art.
- **`tools/mongen.py`:** 21 original creatures with front, back and side views and 4-frame animation:
  - slime, shroomling, shellback, grass viper, moss blob, rock crab, cave bear
  - mud golem, bog lurker, marsh lizard, wisp, sand viper, fire scarab, dust imp
  - watcher, troll, ember sprite, fire bat, demon skull, sky sentinel
  - and the scarecrow boss
  
  There's also a new dog.
- **Your gear on your hero:** your equipped body armour recolours the tabard to its rarity colour, and an equipped helm turns the hair into a metal helm. This shows in the overworld and in battle.
- ☰ ▸ "Art style: Pulse / Classic" now switches the whole world: characters, monsters, terrain and props.
- **Tested:** village by day, night and dusk; Goblin Woods; a dungeon; Frostpeak; a battle with equipped gear; dialogue. 0 errors.

## 2026-11-03 · Effects pass: pixelfx (MIT), vendored and locked down
- **Source:** 24 curated effects from [pixelfx](https://github.com/patch-gg/pixelfx) (MIT) are bundled into one readable local file, `vendor/pixelfx/pixelfx.js`.
  - It ships with its LICENSE and NOTICE. The non-MIT Patch Pixel font is excluded.
  - Nothing is loaded from GitHub or npm at runtime, and none of the project's scripts were run.
- **Audit:** the bundle has no network, storage, cookie, DOM or eval access. It only fills pixel buffers. See `vendor/pixelfx/README.md`.
- **Privacy lock:** a Content-Security-Policy in `index.html` lets the app load only its own files and talk only to the weather API. Any vendored code that tried to send data elsewhere would be blocked by the browser.
- **Combat:**
  - Strike swings a steel slash (gold on crits), Flurry a dagger flurry, and Smash a hammer smash with an earth-toned crater.
  - Guard raises a lattice shield, and the guard counter has its own slash.
  - Hits use hit sparks, blunt hits for Smash and allies, and a crit star for crits.
  - Enemies attack with a claw swipe. A blocked attack shows the shield.
  - The finisher uses a smoke poof; bosses also get a dark explosion. The boss intro shows a red charge-up.
  - Healing has a green heal effect.
- **Status (visual only):** enemy hits paint SCORCHED in the Volcano Forge, POISONED in Mistmarsh, and CHILLED in Frostpeak/Ice Caverns. The effect is drawn over your real hero sprite.
- **World:**
  - Rain falls in Mistmarsh and ash in the Volcano Forge.
  - Opening a chest shows a gold collect burst.
- **Rendering:** every effect is drawn at an integer scale of the sprite pixels and recoloured to the STYLE_GUIDE palette. A frame is re-rasterised only when the effect advances, so hit-stop costs nothing. `G._rpgDebug.off.pfx = 1` / `.weather = 1` turn the layer off.
- **Tested:**
  - Battles in Mistmarsh and the Volcano Forge with every move, the enemy turn, guard and the finisher.
  - rpg_test, rpg3_test and rpg4_test show 0 errors, and there were 0 requests to anything but the app itself.
  - Frame rate: 60 fps in the world with rain, and 55–60 fps in battle during Smash (headless software rendering).

## 2026-11-03 · App-wide upgrade: exercise library, celebrations, sounds, charts, pixel icons
All of these are local copies of open-source code. See `vendor/README.md` for each one's license and audit. The page makes no requests to anything but itself, and the Content-Security-Policy enforces this.

- **Exercise library:** 188 bodyweight moves from free-exercise-db (public domain).
  - Type in the log sheet's search, e.g. "press ups", "star jumps", "squat jump" or "glutes". Your own buttons match first, then a "📚 Exercise library" section lists variations with level and main muscle.
  - Search understands UK/US names (press-up and push-up, star jump and jumping jack), plurals, hyphens and word order.
  - Picking a library move that equals a built-in one (for example Pushups) logs it as the built-in (Press-ups), so PRs and history stay together. Other moves log under their own name with the right category.
  - Any chosen move shows a collapsible "📖 How to do it" card with level, muscles and steps.
- **Celebrations (pixelfx):**
  - Pixel confetti replaces the CSS confetti.
  - Level-ups get a LEVEL UP! / NEW TITLE! / MASTERY! light pillar.
  - Achievements get a sliding "Achievement unlocked" banner.
  - Quests get a QUEST COMPLETE ribbon.
  - A **NEW PR!** pillar plus a toast replaces the old blocking `alert()`.
  - Effects respect the reduced-motion setting, and at most 4 play at once.
- **Sounds (ZzFX):** a coin blip when a set is logged, a sparkle layered on the PR jingle, a quest chime, and a delete thud. They play through the app's own audio and follow the sound toggle.
- **Stats chart (uPlot):** Exercise Progress is now a zoomable chart.
  - Best set is a gold line; the day's total is shown as bars.
  - There are 30-day, 90-day and All ranges, plus a live legend. The old bars remain as a fallback.
- **Pixel icons (Pixelarticons):** the bottom navigation uses pixel icons that match the Realm.
- **Tested:** game, nav, battle, hero, rpg, rpg3, rpg4, pfx and library suites show 0 errors and 0 non-local requests. SW cache is now `pulse-v21`.

## 2026-11-03 · Seven more libraries: smarter search, smooth lists, training calendar, tour, chiptunes, carved dungeons
Every library is a local, audited copy (see `vendor/README.md`). The app still makes no requests to anything but itself.

- **Typo-proof search (Fuse.js):** "pusups", "sqauts", "burpes" and "montain climber" all find the right move. Fuzzy matching only kicks in when nothing matches as typed, so normal searches stay tidy.
- **Smooth lists (AutoAnimate):** the Today, History and Quests lists now morph: unchanged rows keep their place, new rows slide in, and removed rows fade out.
- **Your Training Year:** a GitHub-style 53-week calendar in Stats.
  - Gold levels show daily volume (sets).
  - Tap a day to see its sets and exercises.
  - It auto-scrolls to this week.
- **What's new tour (Driver.js):** a 4-step pixel-styled walkthrough that starts once, when nothing else is on screen. Settings → "What's new tour" replays it.
- **Chiptune soundtrack (ZzFXM):** six original tracks: village, wilds, dungeon, battle, boss and a victory fanfare.
  - They're rendered on the device in under 0.4 s each and normalised.
  - Switch with ☰ → Soundtrack → "Built-in music: Classic / Chiptune". Your own uploaded tracks always play first.
- **Carved dungeons (rot.js):**
  - Each floor of each run is dug fresh with rooms and winding corridors (34×30).
  - Start is near the top-left; stairs and the boss are in the farthest room by walking distance.
  - The classic 3×3 layout remains as a fallback.
  - If a saved position lands in a wall after re-carving, you appear at the entrance.
- **Torchlight:** rot.js field of view with a radius of 6. What you see is clear, explored tiles stay dimly remembered, and the rest is dark. It fades softly as you move.
- **Chasing monsters:** dungeon monsters that see you shout "!" and chase you around walls with rot.js A*. Guards and bosses hold their ground. If one catches you, the fight starts.
- **Natural terrain (simplex-noise):** seeded two-tone ground patches and tree groves (pines cluster together, and so on). Paths, spawns and saves are unchanged.
- **Tested:**
  - rpg, rpg3, rpg4, pfx, game, nav, battle, hero, app-fx, library, ux and realm2 suites show 0 errors and 0 non-local requests.
  - 60 fps in dungeons with fog and in regions; 58–59 fps during battle Smash. SW cache is now `pulse-v22`.

## 2026-11-10 · Friend codes
- **Friends card** in Adventure → League: a weekly XP race between you and your friends, with streak, total level and when each friend last updated. Tap a friend for a side-by-side comparison of weekly XP, streak, level, active days, total sets, Realm regions and the best lifts you both train.
- **Share my code:** a ~200-character code, a QR code and a share link. The code holds name, levels, streak, this week's XP, top 8 best lifts, League and Realm regions. Nothing else.
- **Add friend:** paste a code or a whole message, or open a shared link (`#f=…`; the part after `#` is never sent to a server). Re-adding a newer code updates that friend. Your own code, older codes, damaged codes and edited codes are refused.
- **Privacy:** no accounts, no server, no uploads. A random player id is used only to match updates, and friends are stored on this phone only.
- **Safety:** codes are untrusted input. They are size-capped and checksummed, every field is whitelisted, numbers are clamped and text is stripped of control characters. Everything is HTML-escaped when shown. Tested with a hostile name/HTML payload.
- **Honest limit:** without a server, a determined player can fake their own numbers. The checksum only stops typos and casual edits.
- `vendor/qrcode` (qrcode-generator, MIT) draws the QR as SVG. SW cache is now `pulse-v23`.
- **Note:** `nav_test` reports `empty view adventure/battle`. This also happens before this change; the test still expects the old Battle sub-tab that was folded into the Realm.

## 2026-11-11 · Round 1 — Coach and safe saves
- **Full backup and restore (`backup.js`):** Export now saves every Pulse save in one file (hero, Realm, loot, village, friends), not only workouts. Import checks every key and value before writing, keeps a copy to roll back if the write fails, and still accepts old workout-only backups. The app also asks the browser to keep its storage. Own music files are not included.
- **Move to a new phone:** Settings → "Move to a new phone" sends the backup through the share menu; import it on the other device.
- **Muscle balance (Stats):** weekly sets for push, pull, legs and core, with a warning for anything under 12% of the week.
- **Recovery:** Fresh / Recovering / Tired per group, estimated from the last three days and the "tired/sore" feeling. An estimate, not a medical reading.
- **Next-target nudges:** the log sheet shows the last session and a one-tap target (one more rep, or a repeat after a dip).
- **Skill ladders (Today):** Push, Legs, Pull, Core and Shoulders. A step is passed by 3 sets at the target in one day. Passing pays coins and gems and adds +1% Realm damage per step (`G.dmgMods`).
- **Today's plan:** 10, 20 or 30 minutes; picks the current ladder step for the least-trained, most-recovered groups, with targets from the nudges. One tap opens the log sheet prefilled.
- **Rest-day quest:** on a rest day the plan becomes three stretches from the library; finishing them pays 30 coins. If everything is tired, the plan suggests a rest day.
- SW cache `pulse-v24`.

## 2026-11-11 · Round 2 — Combat
- **Bestiary** (Realm menu): every creature met, with weakness and resistance once discovered in a fight, and times beaten.
- **Boss mechanics:** every third turn a boss charges its biggest attack at 1.7× damage. A Guard hold of half strength or more becomes a Perfect Guard (full block). Dealing 12% of the boss's health in that turn interrupts it. Either one staggers the boss, so your next attack deals 1.5×. Bosses announce Phase 2 at half health.
- **Stances** (Realm menu): Balanced, Bulwark, Tempest and Breaker trade damage, defence and Guard strength; Breaker also breaks charges 50% faster.
- **Pet companion:** your active pet follows you in the world and attacks after each of your moves. Its damage grows with the level of the skill it dropped from; golden pets hit 1.5× harder.
- SW cache `pulse-v25`.

## 2026-11-11 · Round 3 — Living world
- **Real weather:** the app's existing weather lookup now also tells the Realm. Rain or snow where you are (reading at most 3 hours old) falls in every outdoor zone, and fights gain "Storm-forged" +10% damage. Offline it falls back to each region's own weather.
- **World events:** one each weekend, chosen by the date so it works offline. Blood Moon (red sky, monsters hit 1 harder, fight coins +50%), Travelling Merchant (cheap potions, elixirs and whetstones from the Realm menu), Village Festival (bonds grow twice as fast, one free potion a day).
- **Villager stories:** each of the eight villagers tells a two-part story, at bond 2 and bond 4, with a reward for each part. The Villagers list shows Story n/2.
- **Hero mirrors training:** the hero sprite thins its legs when legs are under 12% of the week's sets, and broadens its shoulders after 18+ push and pull sets.
- **Resting Vault:** starting the rest timer offers "Explore". A treasure dungeon with no monsters opens for exactly the rest time, with a countdown, then returns you to Home for the next set. Vault chests pay 12–25 coins each.
- SW cache `pulse-v26`.

## 2026-11-11 · Round 4 — Friends
- **Friend challenges:** Adventure → League → Challenges & Raids. A seven-day "most of one exercise" contest. The invite code carries only the rules; paste it under Add friend. A daily cap on what counts (250 reps, 20 minutes of holds, 30 minutes, 20 km) keeps it about consistency. The winner gets 100 coins once at least one friend has reported.
- **Co-op raids:** one boss with shared health (3,000, 6,000 or 12,000) and seven days. Everyone's training XP is damage, capped at 1,500 a day each. Defeating it pays 3 gems and 200 coins.
- **How totals travel:** each player's challenge totals, raid damage and Weekly Depths record ride inside their normal friend code, so standings update when friends swap fresh codes. The extra fields are whitelisted and clamped like the rest of the code. Still self-reported.
- **Weekly Depths** (Realm menu): an endless dungeon seeded by the week, so every player gets the same floors. Monsters grow two levels per depth, each new depth offers a boon (damage, healing or a potion), and your deepest floor shows in friend comparisons.
- SW cache `pulse-v27`.
- Tested: rpg, rpg3, rpg4, game, friends and the four round suites report 0 errors and 0 non-local requests; dungeons hold 60 fps. `nav_test` still expects the retired Battle sub-tab.

## 2026-11-12 · Declutter and tutorial
- **Simple layout (`declutter.js`):** nothing deleted. Home now leads with Today's Plan, Today's Activity, Daily Quests and Skill Ladders; Routines, Circuit, Supersets and Today's Workout sit in a "Routines & circuits" fold, and Habit Tower and the Plank Challenge in "Long-term challenges". Stats leads with Exercise Progress, Training Year, Muscle Balance, Personal Records and Weekly Wrap; 14 other cards sit in three folds. League folds the two pre-Realm battle cards into "Classic battle", and its tab is now labelled League. Folds remember whether they are open. Settings → Simple layout turns it off.
- Page heights on a phone with test data: Home 3,519 → 2,416 px, Stats 5,990 → 2,173 px, League 1,858 → 1,477 px.
- **Tutorial:** an 8-step skippable walkthrough (logging, Today's Plan, Skill Ladders, the Realm, Stats, friends, backups) replaces the "what's new" tour. It runs once for everyone, including brand-new players, and replays from Settings → How Pulse works.
- **Screen stays awake** while the rest timer runs, using the browser's own wake lock (no library).
- No new libraries: the candidates looked at (a second tour library, a keep-awake library) duplicate what Driver.js and the browser already do.
- SW cache `pulse-v28`.

## 2026-11-12 · Flexible Today's Plan
- **Four kinds of day:** Train (as before), Light (the ladder step below yours, two sets, about 60% of your last numbers), Walk (a walk sized from the median of your last five walks, at least 10 minutes; the 10/20/30 choice if you have none) and Stretch (three to five library stretches, then a 5/10/15 minute "Stretching" log).
- **Suggested, never forced:** the plan opens on Walk when every muscle group is tired, on Light after three hard days in a row or a "worn out" feeling, otherwise on Train. A dot marks the suggestion when you pick something else. Your choice is remembered for the day.
- **Swap:** the ⇄ button on a move cycles through alternatives for the same body area (lower ladder steps, the sibling ladder, and everyday moves such as Superman or Glute bridges).
- **Cardio row** in Muscle Balance counts walking and other cardio sets for the week. "Walking" is categorised as cardio.
- **Apple Health hand-off (iPhone only):** after logging a walk, "Send to Apple Health" opens the Shortcuts app with the walk's minutes, estimated distance and date; "Set up" shows the one-time steps for a "Pulse to Health" shortcut. Written from Apple's documented URL scheme and not yet tried on a real iPhone.
- Tutorial step 2 mentions the modes and swap. SW cache `pulse-v29`.

## 2026-11-14 · Goals tab
- **New bottom tab "Goals"** (`goals.js`), between Home and Hero, with a pixel tick-box icon drawn for Pulse.
- **Daily Things:** type anything, pick how it repeats (every day, weekdays, weekends, certain days, or just today) and optionally tag it Body or Mind. One tap on the box or the text ticks it; ticks clear at midnight. Repeating items show a streak from 2 days. A "just today" item carries over until it is ticked. The ⋯ button edits the text, repeat and tag, or deletes it.
- **Goals:** free text with an optional target date and tag. Ticking one moves it to an Achieved list (it can be moved back).
- **Last 7 Days:** how many daily things were ticked each day; gold when all were.
- **Private:** saved only in `pulse-goals-v1` on the device. Not part of friend codes, challenges or raids (tested: none of the text appears in a friend code). Included in the user's own full backup. No XP or coins are attached to this tab.
- The ＋ workout button hides on this tab. SW cache `pulse-v30`.

## Overhaul · Phase 1 (foundation), part 1 — cache pulse-v31
- Home: the "Today's Workout" log had been tucked into the Routines fold by the simple layout. It is back on the main page, second card, right under Today's Activity.
- safestore.js (loaded first): storage-full writes are caught and reported; damaged saves are set aside and repaired from a safety copy; two daily safety copies kept on the device (Settings → Safety copies); schema number + migration list for future save changes. Safety copies are never exported or shared.
- Updates no longer take over mid-session: a new version waits and applies on next launch or when you tap Update; never reloads during a fight or rest timer.
- Reworks (approved): weather is visual only (no +10% damage); the hero's build is growth-only (no thin legs).
- tests/ added to the repo (foundation.test.js).

## Overhaul · Phase 1, part 2 — cache pulse-v32
- Adventure is now Realm · League. The older Map log, Dungeon runs and Village bundles are opened from the Realm's menu and each has "Back to the Realm". Nothing removed; saves untouched.
- Combat balance, from tests/balance.sim.js (4,000 simulated fights per case, three player levels, four stances, bosses 1/5/10):
  - Boss charges were broken by almost any hit (needed 12% of boss HP). Now 30% (min 12): Guard it, or play Breaker and Smash through it.
  - Region bosses gain 4% HP per region (cap 200) so charges and Phase 2 are actually reached. Mid-game boss: about 4 turns before, 5–7 now.
  - Bulwark was dominant (full block from a 20 s hold, counters +60%). Now 25 s and +30%.
  - Tempest was a straight downgrade. Flurry bonus 25% → 40%.
- Known: the simulator mirrors the formulas; it is not a person playing. Potions, pets and weaknesses are left out of it.

## Overhaul · Phases 2–5, first pass — cache pulse-v33
- Pets: 13 hand-drawn 16px sprites (petsprites.js, original pixel grids, dark outline and three-tone shading) replace the emoji in the Realm, in battle and on the Pets screen. Golden pets are recoloured.
- Village: reviewed day and night at phone size; left as is this pass (see report). Pets were the weak point.
- Fitness (coach2.js): blocky muscle map (front and back, coloured by freshness, with a text description); coach notes for an easy week after three rising weeks, a plateau on one exercise, and push far ahead of pull. All optional.
- Data: password-locked backup (AES-GCM 256, PBKDF2-SHA256 310k rounds, Web Crypto, no library). Import detects locked files.
- Accessibility (a11y.js): labels and roles for nav, sub-tabs, dialogs, toast; switches work from the keyboard; visible focus; reduced motion honoured app-wide.
- Realm: boss rematches. A beaten region boss returns after 20 h one star tougher each win (+15% health, +1 damage per star, up to ★5) with better rewards.
- Friends: finished challenges and raids move to a History list with a win count.
- tests/overhaul.test.js added.

## Overhaul · second pass — cache pulse-v34
- Hero tab: hero card and Stats stay on top; "Growing up, bond & letters" and "Weekly report & traits" are folds. Re-applied after every Hero redraw. Page about 40% shorter. Simple layout switch still turns it off.
- Dungeons: about half of floors get a modifier, named on arrival — Swarming (more monsters, richer chests), Champions (all elites, double XP), Hoard (extra chests), Lightless (short torchlight, richer chests). Around 40% of floors hide a cracked wall: tap it to open a secret room with a better chest. Opened walls are remembered. Separate seed, so floor layouts are unchanged. Not in the Vault or Weekly Depths.
- Friends: new challenge type "Best single set" (personal-record contest, single-set cap so nobody logs 9,999). Older copies of Pulse can't join one; they say the code isn't valid.
- Checked and skipped: equipment set bonuses already existed (full armour set of one material).

## Village art pass — cache pulse-v35
- tools/envgen.py regenerated env2.png (same atlas layout, so nothing else moves):
  - Main roads are irregular warm flagstones instead of a square tile grid; the cross street is a warmer cobble that matches.
  - Grass is calmer: soft 4×4 patches and sparse blades instead of per-pixel static.
  - Ground scatter (grass clumps, reeds, shrubs, twigs, flowers) uses a dark outline in its own colour, not black, with three-tone shading. Before, the shrub and reeds blended into the grass and only their black outlines showed.
- Village decoration no longer lands on roads.
- Not changed: buildings, trees, rocks, the hero and NPC sprites. They already share the same chunky style.

## Reliability pass — cache pulse-v36 to pulse-v49
Autonomous engineering session: bugs, speed, save safety, tests. No new game systems; nothing removed.

**Bugs fixed**
- Totals ignored sets (3 × 30 press-ups showed as 30): Today summary, weekly wrap, monthly insights, best session, weekly chart, breakdown, reps/volume achievements and, most importantly, the Daily Minimum. Daily Minimum also converts a plank logged in seconds to minutes.
- Routines dropped sets when saved and re-logged (a 3-set day came back as 1 set).
- Importing an older workouts-only backup dropped sets and every extra field.
- Rest timer: deadline-based (no drift or freeze), pause keeps the exact time left, starting again after a finished rest no longer ends at once. Workout timer keeps counting while the phone is locked.
- Week cards: the weekly chart showed next week on Sundays; Weekly Wrap always dropped the first day of the week. Weeks are Monday–Sunday everywhere now.
- Dates west of UTC: the 1st of the month counted in the previous month; 7- and 30-day windows were a day off.
- Older workouts couldn't be deleted at all: the edit sheet now has "Delete this workout" (with Undo).
- Editing an entry reset its category; anniversary used the first list entry instead of the earliest day.
- Habit Tower canvas threw every frame inside a closed fold once the tower reached 52 blocks.
- Service worker answered an uncached script offline with the HTML page.
- 12 console errors per launch from vibrating before the first tap.

**Security**
- A custom exercise name (typed, or from a shared backup) could inject HTML in five cards. Templates escape it now, and saves are cleaned on load: names swap < > " for look-alikes, units/times/feelings/icons/ids are checked, malformed entries are set aside under pulse-corrupt-* keys (never deleted).

**Speed** (6,000-log history)
- render() 375 ms → ~75 ms: one-pass streaks, cached custom-exercise lookups, achievement checks once per render, History drawn 30 days at a time ("Show older days").
- Cold start at 4× CPU throttle 2.28 s → 1.87 s: the Habit Tower and hero drawing no longer walk the whole history every animation frame.
- Galaxy and Future stop drawing when you leave them (idle script time on other tabs 21 → 4 ms/s).

**Workout tracking**
- Weighted PRs: a new best estimated 1RM counts (6 × 80 kg after 10 × 20 kg). Additive: no old PR is taken away. Records show the heaviest set.
- Log form: says what's missing instead of doing nothing, asks before saving an implausible amount (typo guard), empty date = today, "Re-log"/"+1" copy sets and weight.
- Escape closes the log sheet, Settings and game sheets; focus returns to the opener.

**Tests and tooling**
- New: tests/core.test.js (~40 checks), tests/offline.test.js, tests/run.sh (one command; also runs core in America/Los_Angeles), .github/workflows/tests.yml (CI on push and PR).
- Lighthouse (run locally, not added to the repo): accessibility 93, best practices 96 → console errors and label mismatch fixed.

**Left as decisions for later** (would change existing levels or the feel of the app)
- XP per unit is uneven: 1 minute of a seconds-hold is 6 XP but 1 minute of plank is 3 XP, and running (5 XP/km) earns far less per minute than rowing (3 XP/min). Rebalancing would move existing skill levels up or down.
- The viewport blocks pinch-zoom (user-scalable=no), and some labels are 7–9 px. Both are flagged by Lighthouse; changing them may affect the Realm's touch controls and the compact layout.

## 2026-12-10 · Circuits upgrade + log shortcuts — cache pulse-v50

### Circuits (circuit.js)
- **New interval styles**, each with a "good for" line: Tabata (20s on / 10s off ×8, alternating a pair of moves; the next Tabata uses the next pair), EMOM (one move per minute, reps then rest for what is left), AMRAP (one timer for the cap; tap each move as you finish it, with undo; score = rounds + moves), 40/20 Burner, 30/30 Steady and Pyramid (work 20→50→20s).
- **Goal circuits** (burn fat, strength, endurance, core) are built from your training style: bodyweight-only users get bodyweight moves. The list changes daily but stays the same all day, so Setup shows what you will do.
- **Difficulty** (easy / normal / hard) scales work and rest (and the reps target for EMOM and AMRAP). Tabata stays 20/10.
- **Warm-up** (6 × 20s) and **cool-down** (5 × 30s stretches) are optional. Warm-up time is not counted as workout time.
- **Rest between rounds** can now be "none".
- **How-to card** for the next move shows during Get ready, rests and round breaks (uses library.js `howToHtml`).
- **Saved circuits**: name and save your own (moves, timing, difficulty), up to 12. Names are cleaned like custom exercises.
- **End summary** compares with the last time you did the same circuit and gives a next-step tip, which is also shown on the Today card for a week.
- **History and records**: Setup has a "History & records" section with the best score per circuit (AMRAP per time cap) and recent sessions. Beating your best shows a toast.
- Choosing a style, goal or saved circuit brings its own timing. Going back to a normal circuit restores your own.
- Timing stays deadline-based, and wake lock is unchanged.

**Balance.** XP is unchanged: the same 1.25× circuit bonus applies to the logged workouts. History `rounds` feeds quests, the village and coin rewards. An AMRAP round can be a few seconds long, so an AMRAP records one reward round per 4 minutes worked; the raw score is kept separately in `score`. EMOM and Tabata rounds are 3–5 minutes, like a normal circuit round.

**Save data.** `pulse-circuit-v1` keeps its shape. The new fields (`saved`, `hint`; `cfg.level/warm/cool/cap/goal/customName/stash`; history `fmt/name/level/cap/score`) are optional, and old saves load unchanged. History now keeps 200 entries (was 60).

### Log form shortcuts (index.html)
- The picker shows **⭐ Favourites** and **🕘 Recent** (last 8 moves) first when you are not searching.
- **Repeat yesterday**: chips for each move from your last training day (before today) fill the form in one tap. Moves already done today are ticked.
- **Same again** fills sets, amount and weight from last time. **☆ Favourite** pins a move (new key `pulse-favs-v1`). A first-time move says so. While editing an entry the shortcuts are hidden.
- The coach's "Last: … Try …" line already shows last time, so this adds only the last weight next to it.

### Tested
- New `tests/circuit.test.js` (37 checks): old save compatibility, every style's timing, difficulty, warm-up/cool-down, deadline timing, saved circuits, records, the how-to card, the phone layout, and no errors or outside requests. It is part of `tests/run.sh`, and also passes in Pacific/Auckland.
- `core.test.js` gained 9 checks for the log shortcuts. The full `tests/run.sh` passes.

