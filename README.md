<p align="center">
  <img src="src/assets/images/doomfall_app_icon_1798490042906.jpg" alt="Doomfall App Icon" width="140" />
</p>

<h1 align="center">Doomfall: Thor vs Doctor Doom</h1>

<p align="center">
  A 3D browser &amp; Android boss-fighting game built with <strong>React 19</strong>, <strong>Three.js</strong>, <strong>Rapier3D Physics</strong>, <strong>Tailwind CSS 4</strong>, and <strong>Capacitor 7</strong>.
</p>

<p align="center">
  <img src="src/assets/images/doomfall_splash_bg_1798490043130.jpg" alt="Doomfall Arena Splash Artwork" width="100%" />
</p>

> **Educational Note:** This repository is a fan-made prototype and learning project demonstrating how to build a 3D fighting game on the web, layer in AI/physics/audio/progression systems, and package it as an Android APK with Capacitor and GitHub Actions. All Marvel character names and likenesses belong to their respective owners.

---

## Table of Contents

- [Showcase &amp; Gallery](#showcase--gallery)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Version History (How the Game Evolved)](#version-history-how-the-game-evolved)
- [Project File Structure](#project-file-structure)
- [Combat, Cooldowns &amp; Progression](#combat-cooldowns--progression)
- [Controls (Keyboard &amp; Mobile Touch)](#controls-keyboard--mobile-touch)
- [Step-by-Step: How to Run Locally](#step-by-step-how-to-run-locally)
- [Step-by-Step: Build Your Own Version](#step-by-step-build-your-own-version)
- [Android APK Build (Capacitor 7 + GitHub Actions)](#android-apk-build-capacitor-7--github-actions)
- [Running Tests &amp; Checks](#running-tests--checks)
- [License &amp; Credits](#license--credits)

---

## Showcase &amp; Gallery

### Arenas

| Destroyed City (*Shattered Avenue*) | Doom's Empire (*Latverian Throne Hall*) | Thunder Mountain (*Storm Peak Plateau*) |
| :---: | :---: | :---: |
| <img src="src/assets/images/arena_city_preview_1798486350499.jpg" alt="Destroyed City Arena" width="300" /> | <img src="src/assets/images/arena_empire_preview_1798486349281.jpg" alt="Doom's Empire Arena" width="300" /> | <img src="src/assets/images/arena_mountain_preview_1798486350178.jpg" alt="Thunder Mountain Arena" width="300" /> |
| Rain-soaked wet asphalt, ruined towers, burning wreckage, storm glare | Vaulted gothic stone hall, lit braziers, iron throne, storm windows | Alpine basalt ridge, carved rune monoliths, jagged peaks, lightning |

### Character Design References

| Thor Reference | Doctor Doom Reference |
| :---: | :---: |
| <img src="public/assets/aistudio/images__1__9a726fb5.jpeg" alt="Thor Character Reference" height="320" /> | <img src="public/assets/aistudio/images__2__fd68a919.jpeg" alt="Doctor Doom Character Reference" height="320" /> |

> **Branding Assets**
> - **App Icon:** `src/assets/images/doomfall_app_icon_1798490042906.jpg` (crossed axes and iron crown over lightning)
> - **Splash Screen:** `src/assets/images/doomfall_splash_bg_1798490043130.jpg` (cavern arena with golden lightning fissures)

---

## Key Features

- **Real-time 3D Combat Engine:** Fixed-timestep loop (`60 Hz`), input buffering, coyote time, hitstop/impact feedback, guard/parry timing, dodge invulnerability frames, aerial strikes, and Stormbreaker throw/recall.
- **3-Phase Boss AI (Doctor Doom):** Four escalating tiers (*Iron Vanguard*, *Latverian Tactician*, *Master of Sorcery*, *Sovereign Doom*) with 14 unique moves that obey real cooldowns, stamina, and energy limits.
- **30-Level Campaign &amp; Progressive Unlocks:** Start with Movement, Strike, and Guard; earn XP to unlock Heavy Cleave, Dodge, Jump, Stormbreaker Throw, Lightning Strike, Thunder Slam, Controlled Flight, Thunder Awakening, and God of Thunder Ultimate.
- **Skill Cooldown &amp; Stamina System:** Circular SVG cooldown rings, numeric countdowns, darkened unavailable states, ready-flash feedback, stamina ring on Guard, energy cost badges, and level-based cooldown reduction capped at **30%**.
- **Interactive Tutorials:** Focused Level 1 onboarding plus cooldown/stamina hints whenever a new power unlocks.
- **Procedural Audio &amp; Music:** Synthesized Web Audio thunderstorm ambience, combat SFX, and dynamic background music—zero external audio CDNs required.
- **GLB/glTF Character Pipeline:** Supports rigged character models, clip retargeting by name/alias, and sidecar texture validation.
- **Offline-First &amp; Android Ready:** Bundled fonts (`Barlow Condensed`, `Inter`), local assets, persistent `localStorage` saves/settings, Capacitor 7 landscape immersive wrapper, native haptics, and automated GitHub Actions APK workflow.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **UI &amp; App Shell** | React `19`, TypeScript `7`, Tailwind CSS `4`, Lucide Icons |
| **3D Rendering** | Three.js `0.188` |
| **Physics** | Rapier3D (`@dimforge/rapier3d-compat` `0.21`) |
| **Build Tooling** | Vite `8`, `@vitejs/plugin-react` `6`, `@tailwindcss/vite` `4`, `esbuild` `0.28` |
| **Typography** | `@fontsource/barlow-condensed`, `@fontsource/inter` (bundled locally) |
| **Audio** | Procedural Web Audio API (`audio.ts`, `music.ts`) |
| **Mobile Wrapper** | Capacitor `7` (`app`, `haptics`, `screen-orientation`, `splash-screen`, `status-bar`) |
| **Testing** | Node built-in test runner (`node:test`) via `tsx` |
| **CI/CD** | GitHub Actions (`workflow_dispatch`) building Android API `35` debug APK |

---

## Version History (How the Game Evolved)

| Version | Milestone | What Was Built |
| --- | --- | --- |
| **V1** | Core Prototype | Three.js arena, Rapier3D physics, Thor vs. 3-phase Doctor Doom AI, basic keyboard &amp; multitouch controls, procedural thunderstorm audio. |
| **V2** | Campaign &amp; Arenas | Added 3 selectable arenas (*Destroyed City*, *Doom's Empire*, *Thunder Mountain*), 30-level campaign, XP scaling, 4 Doom AI tiers, progressive unlocks, interactive tutorials, settings modal, and `localStorage` persistence. |
| **V3** | Visual, Audio &amp; UI Overhaul | Procedural PBR surface textures (`textures.ts`), upgraded arena lighting/rain/smoke/particles (`arena.ts`, `vfx.ts`), procedural music engine (`music.ts`), redesigned title screen, HUD, campaign screen, and touch controls. |
| **V4** | Characters &amp; Animation Pipeline | Upgraded Thor and Doctor Doom visual silhouettes using reference art, added skeletal/procedural animation retargeting (`animator.ts`), glTF sidecar texture resolver, camera framing polish, and unit tests (`rules.test.ts`). |
| **Android Prep** | Capacitor 7 Packaging | Configured `com.doomfall.game` (`minSdkVersion 26`, `compileSdkVersion 35`, landscape-only, immersive sticky fullscreen, hardware back button, background pause/audio suspend, native haptics, custom icon + splash) and `.github/workflows/build-android.yml`. |
| **Cooldown Update** | Ability Timing System | Exact base cooldowns for Thor &amp; Doom, Guard stamina drain, 30% CDR cap, AI resource/cooldown enforcement, circular SVG cooldown UI (`AbilityDock.tsx` + `MobileControls.tsx`), pause/background timer freeze, and tutorial cooldown hints. |
| **CI Fixes** | Build Reliability | Replaced obsolete `android-actions/setup-android@v3` with the runner's preinstalled latest `sdkmanager`, updated GitHub Actions majors (`checkout@v7`, `setup-node@v7`, `setup-java@v6`, `upload-artifact@v7`), resolved the Vite 8 / `esbuild` `ERESOLVE` conflict (`esbuild: ^0.28.0`), and generated `package-lock.json` for clean `npm ci`. |

---

## Project File Structure

```text
doomfall/
├── .github/workflows/
│   └── build-android.yml          # Manual GitHub Actions Android APK workflow
├── android/                       # Capacitor 7 Android project (com.doomfall.game)
│   ├── app/
│   │   ├── build.gradle           # App ID, versionName 1.0.0, versionCode 1
│   │   ├── capacitor.build.gradle # Java 21 compatibility + Capacitor plugins
│   │   └── src/main/              # MainActivity, Manifest, launcher icons & splash
│   ├── build.gradle               # AGP 8.7.2
│   ├── gradle/wrapper/            # Gradle 8.11.1 wrapper
│   └── variables.gradle           # minSdk 26, compileSdk 35, targetSdk 35
├── public/assets/aistudio/        # Character reference images (Thor & Doom)
├── src/
│   ├── App.tsx                    # App shell, modal routing, native lifecycle wiring
│   ├── main.tsx                   # Entry point & local Fontsource imports
│   ├── index.css                  # Tailwind CSS v4 styles & ready-flash animation
│   ├── assets/images/             # Arena previews, app icon, splash background
│   ├── native/
│   │   └── android.ts             # Orientation lock, back button, haptics, pause/resume
│   ├── components/
│   │   ├── AbilityDock.tsx        # Desktop icon-first circular cooldown bar
│   │   ├── CampaignModal.tsx      # 30-level campaign selector & unlock preview
│   │   ├── GameHud.tsx            # Health, stamina, energy, phase & combo HUD
│   │   ├── MobileControls.tsx     # Multitouch joystick + cooldown/stamina pads
│   │   ├── Modals.tsx             # Pause, victory, defeat & unlock dialogs
│   │   ├── RotateOverlay.tsx      # Landscape orientation prompt on mobile
│   │   ├── SettingsModal.tsx      # Gameplay, graphics, audio & control settings
│   │   ├── TitleScreen.tsx        # Landing screen & mode launcher
│   │   └── TutorialOverlay.tsx    # Interactive step-by-step hints & cooldown badges
│   └── game/
│       ├── ai.ts                  # Doctor Doom tactical AI (cooldown/energy/stamina aware)
│       ├── animator.ts            # Procedural animation & GLB clip retargeting
│       ├── arena.ts               # 3 arenas: lighting, geometry, weather & fog
│       ├── audio.ts               # Procedural Web Audio combat SFX & thunder
│       ├── campaign.ts            # 30 levels, XP, unlocks, CDR cap & Doom tiers
│       ├── characters.ts          # Thor & Doctor Doom 3D model builders
│       ├── constants.ts           # Physics constants, arenas, moves & exact cooldowns
│       ├── engine.ts              # Core 60 Hz game loop, collisions & input handling
│       ├── music.ts               # Procedural background soundtrack synthesizer
│       ├── rules.test.ts          # 13 automated unit tests (rules, AI, cooldowns)
│       ├── storage.ts             # localStorage save & settings normalization
│       ├── textures.ts            # Procedural PBR diffuse/normal/roughness maps
│       ├── tutorial.ts            # Level 1 & per-ability tutorial definitions
│       ├── types.ts               # Shared TypeScript interfaces & HUD snapshots
│       └── vfx.ts                 # Lightning bolts, shockwaves, sparks & rain VFX
├── capacitor.config.json          # Capacitor 7 app configuration (webDir: "dist")
├── index.html                     # HTML entry point
├── metadata.json                  # App metadata
├── package.json                   # Dependencies & npm scripts
├── package-lock.json              # Verified lockfile for clean `npm ci`
├── tsconfig.json                  # TypeScript configuration
└── vite.config.ts                 # Vite 8 config (`base: './'` for offline Android)
```

---

## Combat, Cooldowns &amp; Progression

### Thor Ability Timings &amp; Unlock Schedule

| Ability | Unlock Level | Base Cooldown | Energy / Stamina Rule |
| --- | :---: | :---: | --- |
| Movement | 1 | — | Free |
| Basic Attack (3-hit combo) | 1 | `0.4s` | Builds Thunder energy |
| Guard &amp; Parry | 1 | None | Drains stamina (`12/s`, min `6`) |
| Heavy Stormbreaker | 2 | `1.5s` | Breaks guards &amp; staggers |
| Evade Roll (Dodge) | 3 | `2.0s` | `14` stamina, i-frames |
| Jump &amp; Aerial Strike | 4 | `1.0s` | Aerial mobility |
| Stormbreaker Throw | 5 | `6.0s` | Hits outgoing &amp; recall |
| Lightning Strike | 7 | `10.0s` | Full-range sky bolt |
| Thunder Slam | 10 | `15.0s` | Armored shockwave leap |
| Controlled Flight | 15 | `12.0s` | Hold Jump in mid-air |
| Thunder Awakening | 20 | `35.0s` | `55` energy (`1.32×` damage, `11s`) |
| God of Thunder Ultimate | 25 | `60.0s` | `100` energy (full bar) |

- **Cooldown Reduction (CDR):** Improves smoothly with Thor's Power Level and is hard-capped at **30%** (reached at Level 26+).
- **Anti-Exploit Rules:** Cooldowns only start on successful activation, invalid inputs never consume cooldowns, paused/backgrounded frames freeze timers, and restarting a battle resets temporary cooldowns.
- **Hidden Until Unlocked:** Locked skills remain completely hidden from the HUD until you reach their required level.

### Doctor Doom Move Cooldowns

All 14 Doom moves enforce cooldowns, stamina, and energy inside both `engine.ts` and `ai.ts`:

| Move | Cooldown | Tier Unlocked |
| --- | :---: | --- |
| Punch 1 / Punch 2 / Kick | `0.6s` / `0.9s` / `3.0s` | Iron Vanguard (Lv 1–6) |
| Energy Strike / Energy Blast | `4.5s` / `4.0s` | Iron Vanguard (Lv 1–6) |
| Grapple / Counter | `7.5s` / `5.5s` | Latverian Tactician (Lv 7–14) |
| Arcane Shield / Teleport / Trap | `14.0s` / `8.5s` / `10.0s` | Latverian Tactician (Lv 7–14) |
| Barrage / Absorb / Levitate | `8.0s` / `15.0s` / `14.0s` | Master of Sorcery (Lv 15–24) |
| Doom Ultimate | `45.0s` (`100` energy) | Sovereign Doom (Lv 25–30) |

---

## Controls (Keyboard &amp; Mobile Touch)

| Action | Keyboard | Mobile Touch |
| --- | --- | --- |
| Move | `A` / `D` | Left Virtual Joystick |
| Basic Attack | `J` / `Z` | Strike Button |
| Heavy Attack | `K` / `X` | Heavy Button |
| Guard / Parry | `L` / `C` | Guard Button (shows stamina ring) |
| Dodge | `Shift` / `I` | Dodge Button |
| Jump / Flight | `Space` (hold in air for Flight) | Jump Button |
| Stormbreaker Throw | `U` | Throw Button |
| Lightning Strike | `O` | Lightning Button |
| Thunder Slam | `P` | Slam Button |
| Thunder Awakening | `Y` | Awaken Button (`55` energy) |
| God of Thunder Ultimate | `R` / `Enter` | Ultimate Button (`100` energy) |

---

## Step-by-Step: How to Run Locally

### Prerequisites
- **Node.js 22+** (or compatible LTS) and **npm**
- A modern WebGL-capable browser

### Setup
```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>

# 2. Install exact locked dependencies (no --force needed)
npm ci

# 3. Start the local development server
npm run dev

# 4. Open http://localhost:3000 in your browser
```

### Production Web Build
```bash
npm run build
npm run preview
```

---

## Step-by-Step: Build Your Own Version

Want to study how Doomfall works and build your own fighting game from it? Follow this order:

1. **Start with pure rules &amp; data (`constants.ts`, `types.ts`, `campaign.ts`):** Define arena bounds, gravity, move timings, cooldowns, unlock levels, and AI tier rules *outside* the rendering code so you can unit test them quickly with `node:test`.
2. **Build the fixed-timestep engine (`engine.ts`):** Decouple simulation (`FIXED_DT = 1 / 60`) from frame rate. Add input buffering, dodge i-frames, parry windows, and resource/cooldown gates before starting any attack.
3. **Create procedural arenas &amp; textures (`textures.ts`, `arena.ts`, `vfx.ts`):** Generate canvas-based PBR textures locally so the game loads instantaneously and works offline without huge external downloads.
4. **Add characters &amp; animation (`characters.ts`, `animator.ts`):** Keep the visual rig cleanly separated from physics hitboxes. To swap in your own rigged `.glb` model later, map animation clip names through the retargeter in `animator.ts`.
5. **Write a fair Boss AI (`ai.ts`):** Feed the AI a read-only context snapshot (`cooldowns`, `stamina`, `energy`, `distance`, `phase`) and enforce the exact same timing rules the player obeys.
6. **Synthesize audio (`audio.ts`, `music.ts`):** Use Web Audio oscillators, noise buffers, and filters for punches, thunder, blocks, and looping atmospheric music—and expose `suspend()`/`resume()` for browser tabs and Android backgrounding.
7. **Layer the React HUD (`src/components/*`):** Keep React strictly for UI overlays (health bars, cooldown rings, menus, tutorials). Throttle HUD snapshot emission from the engine so 3D rendering stays smooth.
8. **Persist progress (`storage.ts`):** Save XP, unlocked levels, stars, and normalized settings to `localStorage`.
9. **Add automated tests (`rules.test.ts`):** Test progression, AI legality, cooldown caps, and tutorial coverage before packaging.
10. **Wrap for Android (`capacitor.config.json`, `src/native/android.ts`):** Set `base: './'` in `vite.config.ts`, wire background pause + hardware back button + orientation lock, sync with `npx cap sync android`, and automate APK builds in GitHub Actions.

---

## Android APK Build (Capacitor 7 + GitHub Actions)

This project is preconfigured for standalone offline Android packaging:

- **App Name:** `Doomfall`
- **Package ID:** `com.doomfall.game`
- **Version:** `1.0.0` (code `1`)
- **Orientation:** Landscape only (`sensorLandscape`) with sticky immersive fullscreen
- **Android SDK:** `minSdkVersion 26` (Android 8.0), `compileSdkVersion 35`, `targetSdkVersion 35`
- **Tooling:** AGP `8.7.2`, Gradle `8.11.1`, Java `21`, Node.js `22`

### Sync the Web Build into Android
```bash
npm run cap:sync
# Equivalent to: npm run build && npx cap sync android
```

### Build an APK via GitHub Actions (No Local Android Studio Required)
1. Push this repository to GitHub (make sure `package-lock.json` is committed).
2. Open the **Actions** tab in your GitHub repository.
3. Select **Build Android APK**.
4. Click **Run workflow** (`workflow_dispatch`).
5. Once the workflow succeeds, download the artifact **`Doomfall-Android-v1`** containing `app-debug.apk`.

> **Workflow Notes:** `.github/workflows/build-android.yml` uses the GitHub-hosted Ubuntu runner's preinstalled Android SDK and latest `cmdline-tools` `sdkmanager` (it does **not** use deprecated `android-actions/setup-android@v3` or the removed `tools` package). It installs `platform-tools`, `platforms;android-35`, and `build-tools;35.0.0`, accepts licenses cleanly, runs `npm ci`, builds with Vite, syncs Capacitor, and compiles with `./gradlew assembleDebug`. Note that APK compilation itself must be verified on GitHub Actions or a machine with Java 21 + Android SDK 35 installed.

### Build Locally in Android Studio (Optional)
```bash
npm run cap:sync
npm run cap:open:android
```

---

## Running Tests &amp; Checks

```bash
# Run all 13 unit tests (progression, AI rules, cooldowns, tutorials, retargeting)
npx tsx --test src/game/rules.test.ts

# TypeScript type check
npm run lint

# Production Vite build
npm run build
```

---

## License &amp; Credits

- Built with open-source libraries: **Three.js**, **Rapier3D**, **React**, **Tailwind CSS**, **Vite**, **Capacitor**, **Lucide**, and **Fontsource**.
- Created as an educational 3D web/mobile game architecture showcase. Add a `LICENSE` file of your choice before distributing your own fork (keeping in mind that trademarked character concepts should be replaced with original characters for commercial or public store releases).
