<div align="center">

  <img src="src/assets/images/doomfall_app_icon_1798490042906.jpg" alt="Doomfall App Icon" width="128" />

  <h1>⚡ Doomfall – Thor vs Doctor Doom ⚡</h1>

  <p><em>Stormbreaker meets Latverian sorcery in a cinematic 3D boss-fighting duel across Web and Android.</em></p>

  <br />

  <!-- Primary Launch Buttons (PLAY ONLINE made largest and most prominent) -->
  <p>
    <a href="https://doomfall.ai.studio/">
      <img src="https://img.shields.io/badge/🟢%20%20PLAY%20ONLINE%20ON%20PC-LAUNCH%20NOW-16a34a?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Play Online on PC" height="58" />
    </a>
    <br /><br />
    <a href="https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/releases/latest">
      <img src="https://img.shields.io/badge/🔵%20DOWNLOAD%20ANDROID%20APK-LATEST%20RELEASE-2563eb?style=for-the-badge&logo=android&logoColor=white" alt="Download Android APK" height="44" />
    </a>
  </p>

  <p><strong>Play instantly in your browser or download the Android APK. No installation required for the web version.</strong></p>

  <br />

  <!-- Platform, Release & Technology Badges -->
  <p>
    <a href="https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/releases/latest">
      <img src="https://img.shields.io/github/v/release/misbaulalam-dev/Doomfall-Thor-vs-Doom?style=flat-square&label=Release&color=2563eb" alt="Latest GitHub Release" />
    </a>
    <img src="https://img.shields.io/badge/Web-Playable%20in%20Browser-16a34a?style=flat-square&logo=html5&logoColor=white" alt="Web Support" />
    <img src="https://img.shields.io/badge/Android-8.0%2B%20(API%2026--35)-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android 8.0+ Support" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Three.js-0.188-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Rapier3D-Physics-f59e0b?style=flat-square" alt="Rapier3D Physics" />
    <img src="https://img.shields.io/badge/Capacitor-7-119EFF?style=flat-square&logo=capacitor&logoColor=white" alt="Capacitor 7" />
  </p>

  <br />

  <img src="src/assets/images/doomfall_splash_bg_1798490043130.jpg" alt="Doomfall Arena Splash Artwork" width="100%" />

</div>

---

## ⚡ About the Game

**Doomfall – Thor vs Doctor Doom** is a real-time 3D boss-fighting game playable both in desktop/mobile web browsers and as a standalone offline Android APK. Command Thor with Stormbreaker against a tactical, multi-phase Doctor Doom AI across three atmospheric arenas, level up through a **30-level campaign**, unlock devastating thunder abilities, and master timed parries, evades, and skill cooldowns.

All 3D environments, procedural PBR textures, thunderstorm sound effects, and background music are generated and bundled locally—making gameplay fast and fully offline-ready on Android.

<div align="center">

| Destroyed City (*Shattered Avenue*) | Doom's Empire (*Latverian Throne Hall*) | Thunder Mountain (*Storm Peak Plateau*) |
| :---: | :---: | :---: |
| <img src="src/assets/images/arena_city_preview_1798486350499.jpg" alt="Destroyed City Arena" width="290" /> | <img src="src/assets/images/arena_empire_preview_1798486349281.jpg" alt="Doom's Empire Arena" width="290" /> | <img src="src/assets/images/arena_mountain_preview_1798486350178.jpg" alt="Thunder Mountain Arena" width="290" /> |
| Rain-soaked wet asphalt, ruined towers, burning wreckage, storm glare | Vaulted gothic stone hall, lit braziers, iron throne, storm windows | Alpine basalt ridge, carved rune monoliths, jagged peaks, lightning |

</div>

---

## 🎮 Play Now

| Platform | How to Play | Link |
| --- | --- | --- |
| **Web (PC &amp; Mobile Browser)** | Instant play—no installation required | [🟢 Launch Doomfall Online](https://doomfall.ai.studio/) |
| **Android (APK Download)** | Install on Android 8.0+ (landscape fullscreen) | [🔵 Download Latest APK](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/releases/latest) |
| **Source Code** | Browse, clone, or study the project | [💻 GitHub Repository](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom) |

---

## ✨ Game Features

### Core Combat &amp; Mechanics
- **60 Hz Fixed-Timestep Engine:** Simulation runs at `FIXED_DT = 1/60` with input buffering (`0.17s`), coyote time (`0.11s`), dodge invulnerability frames (`0.22s`), and a timed parry window (`0.19s`).
- **3-Phase Doctor Doom AI (4 Campaign Tiers):** Escalates from *Iron Vanguard* (Lv 1–6) and *Latverian Tactician* (Lv 7–14) to *Master of Sorcery* (Lv 15–24) and *Sovereign Doom* (Lv 25–30) with **14 moves** that strictly enforce cooldowns, stamina, and energy.
- **Skill Cooldown &amp; Stamina Timing System:**
  - Circular SVG cooldown progress rings, remaining seconds countdown, darkened unavailable icons, and ready-flash feedback on both the desktop **Ability Dock** and **Mobile Controls**.
  - **Guard** drains stamina (`12/s`, minimum `6`) instead of using a fixed cooldown.
  - Cooldowns start **only after successful activation**, invalid inputs never consume cooldowns, and pause/background states freeze all cooldown timers.
  - Leveling up grants smooth cooldown reduction **capped at 30%** (reached at Level 26+).
- **30-Level Campaign &amp; Progressive Unlocks:** Earn XP and stars (`1–3` based on HP ratio, parries, and clear time). Locked skills stay completely hidden until unlocked, and milestone levels (`1, 5, 10, 15, 20, 25, 30`) feature story-locked arenas.
- **Interactive Tutorials:** Level 1 onboarding focuses solely on Movement, Basic Attack, and Guard; each unlocked ability introduces a focused lesson with cooldown/stamina notes.
- **Three Selectable Arenas &amp; Random Mode:** *Destroyed City*, *Doom's Empire*, and *Thunder Mountain* (plus random selection on non-story-locked levels).
- **Procedural Audio &amp; Music:** Synthesized Web Audio thunder, combat SFX, and dynamic background music with background/pause suspend &amp; resume.
- **GLB/glTF Character Pipeline:** Supports rigged character meshes, animation clip retargeting by name/alias, and sidecar texture checking alongside the built-in procedural character models.
- **Customization &amp; Offline Saves:** Difficulty selector (defaults to `hardcore`), graphics presets (`auto` and configurable tiers), screen shake intensity, damage indicators, combat hints, left-handed touch toggle, draggable/resizable touch controls, haptics, and persistent `localStorage` saves.

### Thor's Ability Unlocks &amp; Exact Cooldowns

| Ability | Unlock Lv | Base Cooldown | Resource / Mechanics |
| --- | :---: | :---: | --- |
| Movement | 1 | — | Ground movement &amp; spacing |
| Basic Attack (3-hit combo) | 1 | `0.4s` | Builds Thunder energy |
| Guard &amp; Parry | 1 | None | Drains stamina (`12/s`, min `6`); tap on impact to parry |
| Heavy Stormbreaker | 2 | `1.5s` | Guard-breaking cleave &amp; stagger |
| Evade Roll (Dodge) | 3 | `2.0s` | `14` stamina, `0.22s` i-frames |
| Jump &amp; Aerial Strike | 4 | `1.0s` | Leap over traps &amp; deliver aerial blows |
| Stormbreaker Throw | 5 | `6.0s` | Hits on throw and recall |
| Lightning Strike | 7 | `10.0s` | Full-range sky bolt onto Doom |
| Thunder Slam | 10 | `15.0s` | Armored leaping shockwave |
| Controlled Flight | 15 | `12.0s` | Hold Jump in mid-air (`1.6s` fuel) |
| Thunder Awakening | 20 | `35.0s` | `55` energy (`1.32×` damage, `1.24×` speed, `11s` duration) |
| God of Thunder Ultimate | 25 | `60.0s` | `100` energy (full bar) |

### Doctor Doom's Moves &amp; Cooldowns

| Move | Cooldown | Unlocked Tier |
| --- | :---: | --- |
| Punch 1 / Punch 2 / Kick | `0.6s` / `0.9s` / `3.0s` | Iron Vanguard (Lv 1–6) |
| Energy Strike / Energy Blast | `4.5s` / `4.0s` | Iron Vanguard (Lv 1–6) |
| Grapple / Counter | `7.5s` / `5.5s` | Latverian Tactician (Lv 7–14) |
| Arcane Shield / Teleport / Trap | `14.0s` / `8.5s` / `10.0s` | Latverian Tactician (Lv 7–14) |
| Barrage / Absorb / Levitate | `8.0s` / `15.0s` / `14.0s` | Master of Sorcery (Lv 15–24) |
| Doom Ultimate | `45.0s` (`100` energy) | Sovereign Doom (Lv 25–30) |

<details>
<summary><strong>Character Design References</strong> (click to expand)</summary>
<br />
<div align="center">

| Thor Reference | Doctor Doom Reference |
| :---: | :---: |
| <img src="public/assets/aistudio/images__1__9a726fb5.jpeg" alt="Thor Character Reference" height="280" /> | <img src="public/assets/aistudio/images__2__fd68a919.jpeg" alt="Doctor Doom Character Reference" height="280" /> |

</div>
</details>

<details>
<summary><strong>Development History (V1 → Current)</strong> (click to expand)</summary>
<br />

| Version | Milestone | Summary |
| --- | --- | --- |
| **V1** | Core Prototype | Three.js arena, Rapier3D physics, Thor vs. 3-phase Doctor Doom AI, basic keyboard/touch controls, procedural thunderstorm audio. |
| **V2** | Campaign &amp; Arenas | Added 3 arenas, 30-level campaign, XP scaling, 4 Doom AI tiers, progressive unlocks, tutorials, settings, and `localStorage` saves. |
| **V3** | Visual, Audio &amp; UI Overhaul | Procedural PBR textures, upgraded arena lighting/rain/smoke VFX, procedural music synthesizer, redesigned HUD, title screen, and touch controls. |
| **V4** | Characters &amp; Animation | Updated Thor/Doom visual builds, GLB animation retargeting, glTF sidecar texture validation, camera framing polish, and unit tests. |
| **Android Prep** | Capacitor 7 Packaging | Landscape-only immersive Android project (`com.doomfall.game`), back button, background pause/audio suspend, native haptics, icon/splash, and GitHub Actions workflow. |
| **Cooldown System** | Timing &amp; Balance | Exact Thor &amp; Doom cooldowns, Guard stamina drain, 30% CDR cap, AI resource enforcement, circular SVG cooldown rings, ready-flash effects, and tutorial hints. |
| **CI Reliability** | Build Pipeline Fixes | Switched to preinstalled runner Android SDK &amp; latest `sdkmanager`, updated GitHub Actions majors, aligned `esbuild` to `^0.28.0` for Vite 8, and generated `package-lock.json`. |

</details>

---

## 🖥️ PC Controls

> All bindings below come directly from `src/App.tsx`.

| Action | Key(s) | Notes |
| --- | --- | --- |
| **Move Left / Right** | `A` / `D` or `←` / `→` | Horizontal combat spacing |
| **Move / Steer Up / Down** | `W` / `S` or `↑` / `↓` | Used for vertical/flight steering |
| **Basic Attack** | `J` or `Z` | 3-hit combo (`0.4s` cooldown) |
| **Heavy Attack** | `K` or `X` | Unlocks at Lv 2 (`1.5s` cooldown) |
| **Guard / Parry** | `L` (hold) or `C` (press) | Drains stamina; hold `L` to sustain Guard |
| **Dodge (Evade Roll)** | `Shift` or `I` | Unlocks at Lv 3 (`2.0s` cooldown, `14` stamina) |
| **Jump / Controlled Flight** | `Space` | Unlocks at Lv 4; hold in mid-air at Lv 15+ to fly |
| **Stormbreaker Throw** | `U` | Unlocks at Lv 5 (`6.0s` cooldown) |
| **Lightning Strike** | `O` | Unlocks at Lv 7 (`10.0s` cooldown) |
| **Thunder Slam** | `P` | Unlocks at Lv 10 (`15.0s` cooldown) |
| **Thunder Awakening** | `Y` | Unlocks at Lv 20 (`35.0s` cooldown, `55` energy) |
| **God of Thunder Ultimate** | `R` or `Enter` | Unlocks at Lv 25 (`60.0s` cooldown, `100` energy) |
| **Pause / Close Modal** | `Esc` | Freezes gameplay &amp; cooldown timers |
| **Start from Title Screen** | `Enter` or `Space` | Launches current campaign/battle |

---

## 📱 Mobile Controls

Doomfall automatically displays multitouch controls on touch devices (landscape orientation recommended, with an automatic rotate prompt in portrait mode):

- **Left Side:** Responsive **Virtual Joystick** for movement and aerial steering.
- **Right Side:** Dedicated circular action buttons showing **only unlocked abilities**, with:
  - Circular SVG **cooldown rings** &amp; remaining seconds countdown
  - Amber **stamina arc** on the **Guard** button
  - **Energy badges** (`55` / `100`) on Awakening &amp; Ultimate
  - **Flight cooldown indicator** on the Jump button once Lv 15 is unlocked
  - Subtle **ready-flash** pulse when an ability finishes cooling down
- **Customization &amp; Feedback:**
  - Drag and reposition controls via the in-game **Customize Controls** mode
  - Adjustable control **scale**, **opacity**, and **left-handed layout** in Settings
  - Native Android **haptic vibration** (toggleable in Settings)

---

## 📥 Android Installation

1. Open the [**Latest Android Release**](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/releases/latest) page.
2. Download the attached `.apk` file (for example, `app-debug.apk`).
3. On your Android device (**Android 8.0 / API 26 or newer**), tap the downloaded APK file.
4. If prompted, allow **Install unknown apps** for your browser or file manager.
5. Complete installation and launch **Doomfall**—it opens in locked **landscape fullscreen** and works **fully offline**.

| Android Spec | Value |
| --- | --- |
| **App Name** | `Doomfall` |
| **Package ID** | `com.doomfall.game` |
| **Version** | `1.0.0` (Version Code `1`) |
| **Minimum Android** | Android 8.0 (`minSdkVersion 26`) |
| **Compile / Target SDK** | API `35` |
| **Orientation** | Landscape only (`sensorLandscape`), immersive sticky fullscreen |
| **Hardware Back &amp; Lifecycle** | Handles back button, auto-pauses &amp; suspends audio/cooldowns in background |

---

## 🛠️ Technology Stack

| Category | Technologies |
| --- | --- |
| **Frontend &amp; UI** | React `19`, TypeScript `7`, Tailwind CSS `4`, Lucide Icons |
| **3D Engine** | Three.js `0.188` |
| **Physics Engine** | Rapier3D (`@dimforge/rapier3d-compat` `0.21`) |
| **Build &amp; Tooling** | Vite `8`, `@vitejs/plugin-react` `6`, `@tailwindcss/vite` `4`, `esbuild` `0.28` |
| **Audio** | Procedural Web Audio API (`audio.ts`, `music.ts`) |
| **Fonts (Bundled Locally)** | `@fontsource/barlow-condensed`, `@fontsource/inter` |
| **Native Android** | Capacitor `7` (`app`, `haptics`, `screen-orientation`, `splash-screen`, `status-bar`) |
| **Android Build** | AGP `8.7.2`, Gradle `8.11.1`, Java `21` |
| **Testing &amp; CI/CD** | Node.js `node:test` via `tsx`, GitHub Actions (`ubuntu-latest`) |

<details>
<summary><strong>Project File Structure</strong> (click to expand)</summary>
<br />

```text
Doomfall-Thor-vs-Doom/
├── .github/workflows/
│   └── build-android.yml          # Manual GitHub Actions APK workflow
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
│   ├── App.tsx                    # App shell, keyboard bindings, modals & native bridge
│   ├── main.tsx                   # Entry point & local Fontsource imports
│   ├── index.css                  # Tailwind CSS v4 styles & ready-flash animation
│   ├── assets/images/             # Arena previews, app icon, splash background
│   ├── native/android.ts          # Orientation lock, back button, haptics, pause/resume
│   ├── components/
│   │   ├── AbilityDock.tsx        # Desktop circular cooldown HUD
│   │   ├── CampaignModal.tsx      # 30-level campaign selector & unlock preview
│   │   ├── GameHud.tsx            # Health, stamina, energy, phase & combo HUD
│   │   ├── MobileControls.tsx     # Multitouch joystick + cooldown/stamina pads
│   │   ├── Modals.tsx             # Pause, victory, defeat & unlock dialogs
│   │   ├── RotateOverlay.tsx      # Portrait-to-landscape prompt
│   │   ├── SettingsModal.tsx      # Gameplay, graphics, audio & control settings
│   │   ├── TitleScreen.tsx        # Title screen & mode launcher
│   │   └── TutorialOverlay.tsx    # Interactive tutorial & cooldown badges
│   └── game/
│       ├── ai.ts                  # Doctor Doom tactical AI
│       ├── animator.ts            # Procedural animation & GLB clip retargeting
│       ├── arena.ts               # 3 arenas: lighting, geometry, weather & fog
│       ├── audio.ts               # Procedural Web Audio SFX & thunder
│       ├── campaign.ts            # 30 levels, XP, unlocks, CDR cap & Doom tiers
│       ├── characters.ts          # Thor & Doctor Doom 3D models
│       ├── constants.ts           # Physics constants, arenas, moves & exact cooldowns
│       ├── engine.ts              # Fixed-timestep 60 Hz engine & collision loop
│       ├── music.ts               # Procedural background music synthesizer
│       ├── rules.test.ts          # 13 automated unit tests
│       ├── storage.ts             # localStorage save & settings normalization
│       ├── textures.ts            # Procedural PBR texture maps
│       ├── tutorial.ts            # Level 1 & per-ability tutorial definitions
│       ├── types.ts               # Shared TypeScript interfaces & HUD snapshots
│       └── vfx.ts                 # Lightning bolts, shockwaves, sparks & rain VFX
├── capacitor.config.json          # Capacitor 7 config (webDir: "dist")
├── index.html                     # HTML entry point
├── metadata.json                  # App metadata
├── package.json                   # Dependencies & npm scripts
├── package-lock.json              # Locked dependency tree for clean npm ci
├── tsconfig.json                  # TypeScript configuration
└── vite.config.ts                 # Vite 8 config (base: './' for offline Android)
```

</details>

---

## 🚀 Local Development

### Prerequisites
- **Node.js 22+** and **npm**
- A modern WebGL-capable browser

### Clone &amp; Run
```bash
# 1. Clone the repository
git clone https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom.git
cd Doomfall-Thor-vs-Doom

# 2. Install locked dependencies cleanly (no --force or --legacy-peer-deps needed)
npm ci

# 3. Start the local development server
npm run dev

# 4. Open http://localhost:3000
```

### Build, Sync &amp; Verify Commands
```bash
# Production web build (outputs to dist/)
npm run build

# Preview production build locally
npm run preview

# TypeScript type check
npm run lint

# Run all 13 automated unit tests (progression, AI rules, cooldowns, tutorials, retargeting)
npx tsx --test src/game/rules.test.ts

# Build web bundle and sync into Capacitor Android project
npm run cap:sync

# Open the Android project in Android Studio (optional)
npm run cap:open:android
```

---

## 📦 Android Build using GitHub Actions

You can build an Android APK in the cloud without installing Android Studio locally using the included workflow at [`.github/workflows/build-android.yml`](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/blob/main/.github/workflows/build-android.yml):

1. Open the repository on GitHub and go to the **Actions** tab.
2. Select **Build Android APK**.
3. Click **Run workflow** (`workflow_dispatch`).
4. Wait for the job on `ubuntu-latest` to finish.
5. Download the generated **`Doomfall-Android-v1`** artifact containing `android/app/build/outputs/apk/debug/app-debug.apk`.

### What the Workflow Does
1. Checks out the repository (`actions/checkout@v7`).
2. Sets up **Node.js 22** (`actions/setup-node@v7`) and **Java 21 Temurin** (`actions/setup-java@v6`).
3. Uses the runner's **preinstalled Android SDK** and latest `cmdline-tools` `sdkmanager` (no deprecated `android-actions/setup-android` or obsolete `tools` package), accepts licenses, and installs `platform-tools`, `platforms;android-35`, and `build-tools;35.0.0`.
4. Installs dependencies with `npm ci` (using the verified `package-lock.json`).
5. Builds the production web bundle (`npm run build`).
6. Syncs the Capacitor Android project (`npx cap sync android`).
7. Compiles the debug APK with `./gradlew assembleDebug --no-daemon --stacktrace`.
8. Uploads **`Doomfall-Android-v1`** (`actions/upload-artifact@v7`, retained for 30 days).

---

## 💻 Source Code

The complete source code for **Doomfall – Thor vs Doctor Doom** is publicly available on GitHub:

- **Repository:** [github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom)
- **Releases:** [github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/releases/latest](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/releases/latest)
- **Live Web App:** [doomfall.ai.studio](https://doomfall.ai.studio/)

---

## 🐛 Bug Reports and Feedback

Found a bug, visual glitch, control issue, or have an idea for a new arena, move, or improvement?

- Open an issue on [**GitHub Issues**](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/issues).
- Please include:
  - Platform (**Web PC**, **Web Mobile**, or **Android APK**) and browser/device model
  - Steps to reproduce the issue
  - Screenshots or error messages if available

---

## ⚠️ Disclaimer

**Doomfall – Thor vs Doctor Doom** is an unofficial, non-commercial, fan-made game created for educational and portfolio purposes. **Thor**, **Doctor Doom**, **Stormbreaker**, and all related Marvel character names, likenesses, and trademarks are the property of **Marvel Entertainment / The Walt Disney Company** and their respective owners. This project is not affiliated with, endorsed by, or sponsored by Marvel or Disney.

---

## ❤️ Support

If you enjoyed playing **Doomfall** or learned something from the code:

- ⭐ **Star the repository** on [GitHub](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom)
- 🎮 **Share the game** with friends: [doomfall.ai.studio](https://doomfall.ai.studio/)
- 💬 **Report bugs &amp; share feedback** via [GitHub Issues](https://github.com/misbaulalam-dev/Doomfall-Thor-vs-Doom/issues)

---

## 👨‍💻 Developer

<div align="center">

  <strong>Developed by Misbaul Alam</strong>

  <br /><br />

  <a href="https://github.com/misbaulalam-dev">
    <img src="https://img.shields.io/badge/GitHub-misbaulalam--dev-181717?style=for-the-badge&logo=github&logoColor=white" alt="Misbaul Alam GitHub Profile" />
  </a>

  <p>
    GitHub: <a href="https://github.com/misbaulalam-dev">https://github.com/misbaulalam-dev</a>
  </p>

</div>
