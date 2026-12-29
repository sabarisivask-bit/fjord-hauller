# Fjord Hauler

A lightweight HTML5 Canvas, CSS, and vanilla JavaScript starter game where you crank a dockside capstan to haul a cargo barge across shifting Nordic fjord currents.

## Run Locally

No build step or dependencies are required.

- **Direct open:** Double-click `index.html` in your browser (uses a `window.FjordHauler` namespace rather than ES modules so it runs cleanly over `file://`).
- **Local server (optional):**
  ```powershell
  python -m http.server 8000
  ```
  Then open `http://localhost:8000`.

## Controls

| Action | Input |
| --- | --- |
| Crank Capstan (Haul) | Hold `Space`, `D`, `→`, Left Mouse, or Touch `HAUL` |
| Ease / Brake Hawser | Hold `Shift` or Touch `EASE` (rapidly bleeds tension) |
| Switch Capstan Gear (`LOW` / `HIGH`) | `G`, `1` (`LOW` torque), `2` (`HIGH` speed), or Touch `LOW`/`HIGH` |
| Drop / Raise Anchor Chain | `F`, `C`, Right-Click canvas, or Touch `ANCHOR`/`RAISE` |
| Set Chain Scope (`SHORT` / `LONG`) | `Q` (`SHORT`), `E` (`LONG`), or Touch `SHORT`/`LONG` |
| Steer Rudder (Up / Down) | `W` / `S`, `↑` / `↓`, or Touch `▲` / `▼` |
| Pause / Resume | `P` or `Esc` |
| Restart Route | `R` |
| Toggle Audio | `M` |

## Project Architecture

```text
fjord capstan/
├── index.html                  # App shell, HUD, overlays, and ordered script loader
├── README.md
├── css/
│   ├── reset.css               # Minimal base reset
│   ├── variables.css           # Color palette, typography, and surface tokens
│   ├── styles.css              # HUD, overlays, touch controls & responsive layout
│   ├── landing.css             # Fjord landing page atmosphere, SVG scene & animated title
│   └── levels.css              # Expedition chart level selector, previews & briefing panel
└── src/
    ├── config/
    │   └── constants.js        # World bounds, physics tuning, stage definitions, scoring
    ├── core/
    │   ├── eventBus.js         # Pub/sub bus decoupling systems, audio, and UI
    │   ├── state.js            # Central state factory & localStorage best-score helpers
    │   ├── input.js            # Keyboard, pointer, and touch input manager
    │   ├── loop.js             # Fixed-timestep requestAnimationFrame loop
    │   └── audio.js            # Procedural Web Audio synthesizer (no asset files)
    ├── entities/
    │   ├── barge.js            # Cargo barge state, bow anchor, wake trail & rendering
    │   ├── capstan.js          # Dockside capstan winch, rotating bars & hawser rope
    │   └── hazard.js           # Static/drifting obstacles (rocks, ice floes, timber logs)
    ├── systems/
    │   ├── progression.js      # Unlock rules, per-level stats, stars & localStorage persistence
    │   ├── waves.js            # Fjord current oscillation and periodic wind gusts
    │   ├── physics.js          # Tension build/cool (tier-scaled), haul force, drag & collisions
    │   └── scoring.js          # Star ratings, difficulty multipliers, route bonuses & best score
    ├── rendering/
    │   ├── palette.js          # Shared canvas colors aligned with CSS variables
    │   ├── background.js       # Fjord cliffs, pine silhouettes, timber pier & lanterns
    │   ├── water.js            # Gradient water and animated current streaks
    │   └── renderer.js         # DPR scaling, camera framing, shake, and layered draw order
    ├── ui/
    │   └── hud.js              # DOM HUD sync and menu/pause/clear/end overlays
    ├── game.js                 # Main controller orchestrating systems and state transitions
    └── main.js                 # Entry point bootstrapping the game on DOMContentLoaded
```

## 5-Level Campaign & Progression

| Route | Name | Difficulty Tier | Tries | Tension Scale | Score Multiplier | Unlock Requirement |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Quiet Inlet | Calm | 5 | 0.88× | 1.0× | Unlocked by default |
| 02 | Pine Narrows | Steady | 4 | 1.00× | 1.2× | Clear Route 1 |
| 03 | Glacier Bend | Brisk | 4 | 1.10× | 1.45× | Clear Route 2 |
| 04 | Storm Sound | Rough | 3 | 1.20× | 1.7× | Clear Route 3 |
| 05 | Iron Maelstrom | Tempest | 3 | 1.30× | 2.0× | Clear Route 4 |

Progress (unlocked routes, best score, best time, attempts, and 1–3 star ratings per route) is persisted in `localStorage` under `fjord_hauler_progression_v1` and can be reset from the Route Select screen.

## Extending the Game

- **Add a new fjord route:** Append a stage object to `STAGES` in `src/config/constants.js`.
- **Tune feel & difficulty:** Adjust `PHYSICS` values (haul force, drag, tension build/cool rate, gust multiplier).
- **Add new obstacle types:** Extend `draw()` in `src/entities/hazard.js` and reference the new `type` in a stage's `hazards` list.
- **Swap visuals or add sprites:** Replace procedural draws in `src/entities/` and `src/rendering/` without touching physics or state logic.
