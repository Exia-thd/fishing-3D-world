# PROJECT ABYSSAL HORIZON — Master Architecture & Engineering Rules (Unity 6 HDRP)

> **Current state:** the playable version is `desktop-playable` (Three.js + Electron); the Unity project is paused. The rules below describe the Unity design. For Three.js work: run `npm test` and `npm run test:e2e` in `desktop-playable`, keep 60+ FPS at 1480x900 on a GTX 970M, use `WebGLRenderer`, and log every shipped asset in `ASSET_LICENSES.csv`.

## Role & Project Identity
**PROJECT ABYSSAL HORIZON** is a hyper-realistic, photorealistic 3D third-person open-world fishing simulator built on **Unity 6 (6000.1+ HDRP)** targeting **100 real-world-inspired maps across 12 Master Biomes**, **250+ biologically accurate fish species (IGFA-calibrated)**, and **server-authoritative co-op multiplayer**.

## Core Design Pillars (Non-Negotiable)
1. **Naraka-Inspired Third-Person Feel (Grounded in Realism)**:
   - Free-orbit 3rd-person camera (`AnglerCameraDirector`) with 5 smooth-blending rigs (`CR_Exploration`, `CR_StealthSight`, `CR_CastAimOTS`, `CR_DynamicFight`, `CR_UnderwaterCam`), full PC **FOV Slider (75°–110°)**, **Alt Free-Look**, and optional **"Camera-Only Lock-on"** (tracks float/fish with vertical damping without restricting WASD direction).
   - Responsive traversal: 8-way movement & shallow wading, obstacle-adaptive rock/ledge vault-climb, sprint/sidestep brace with Stamina, stealth crouch/slide down riverbanks reducing lateral-line noise and shadow spooking, and `Q` Utility Rope / Triangular Cast-Spot Marker.
   - Combat-to-Angling rhythm: Hold-to-charge Focus Cast (cancellable via `C` or `Shift`), rhythmic Lure Twitching / Walk-the-dog (plus accessibility `Hold-to-Reel` toggle), and dedicated single-key **Counter-Surge / Bow-to-the-Fish** (`E` / `Mouse4`) during violent headshakes and tailwalks.
2. **Zero Fake Timers — True Physical Simulation (120 Hz)**:
   - Never use fake spawn timers, cosmetic sonar blips, or arbitrary "fish not tired enough" gates.
   - All physics run at a deterministic **120 Hz** fixed timestep (`dt = 1/120 s`):
     - Large-deflection Euler-Bernoulli **Elastica** rod bending (`N = 40` segments, up to `110°+` curvature, elastic strain energy `U = 0.5 ∫ (M² / EI) ds`).
     - Aerodynamic casting ballistics with quadratic air drag, 3D headwind/crosswind, and paid-out line drag.
     - Baitcaster spool inertia (`ω = v / r`) with **Magnetic** (`τ ~ ω`), **Centrifugal** (`τ ~ ω²`), and **Digital Control DC (1000 Hz)** brakes, separate mechanical Spool Tension, and manual Thumb Feathering.
     - Spool depletion torque physics: `F_eff = F_base * (D_full / D_curr)` and real-time `IPT = π * D_curr * GearRatio`.
   - All Forward-Facing Sonar (**LiveScope**) returns and surface splashes query real spatial fish agents and underwater colliders.
3. **100-Map Modular Scalability (12 Master Biomes)**:
   - Never hardcode per-map asset packs. All 100 maps share **12 Master Biome Archetypes** using HDRP Water System (3-band FFT waves, 2D Current Flow Map, Foam, Underwater Caustics), Terrain/Heightmap 16-bit 4033×4033, GPU Instanced foliage, and Data-Driven `MapConfigData` + `100_maps_manifest.csv`.

## Technical Standards & Licensing Hygiene
- **Engine**: Unity 6 (`6000.1.4f1`) HDRP (`com.unity.render-pipelines.high-definition 17.1+`) + C# with modular `.asmdef` boundaries.
- **Networking**: Server-authoritative replication (`Unity Netcode for GameObjects`) for fish AI state, hookset validation, line tension, and boat/water FFT phase sync.
- **Performance Budget**: 60+ FPS at 1080p/1440p on mid-range GPUs (RTX 3060 Ti / 4060 class). Use GPU Instancing + Vertex-Shader WPO (`FishSwimWPO.shader`) for Tier-1 ambient fish schools; swap to Tier-2 Hero Fish Actors only when interacting/hooked.
- **Licensing Hygiene**: Strictly commercial-safe assets only (CC0 / CC BY 4.0 with audit log / MIT / Fab Standard). Zero Editorial-Only assets, zero real-world brand trademarks without license, zero MorphoSource non-commercial assets, zero Hunyuan3D restricted weights. Always log every external asset in `ASSET_LICENSES.csv`.
