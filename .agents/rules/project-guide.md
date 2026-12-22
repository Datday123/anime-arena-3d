# Anime Multiverse Clash 3D — Project Guide (Shared Rule for All Agents)

## 1. Project Overview
- **Tech Stack**: Pure static HTML5 + CSS3 + Vanilla JavaScript + Three.js (`r128`) + PeerJS WebRTC (no build step, no Node.js backend required — runs directly on Vercel static hosting or `server.ps1`).
- **Core Files**:
  - `index.html`: Main UI, 3 modes (Solo vs AI, Straw Training Dummy, Online Room Code), HUD, clickable `[1]-[6]`/`[F]`/`[G]` hotbar. Bump `?v=XX` when updating JS files.
  - `styles.css`: Anime fighting UI/HUD styling.
  - `js/characters.js`: Roster stats, multi-form evolution trees, and skill definitions.
  - `js/models.js`: Sculpted Roblox R6 Anime character models (`dressGokuR6ASTD`, `dressLuffyR6`, `dressGilgameshR6`, `dressNaruto`, `dressJinWoo`, `dressSaber`, `createStrawDummyVisual`) + `applyFormVisual` + `animateFighter`.
  - `js/combat.js`: Bespoke 3D skill VFX, environmental effects (craters, rocks, smoke, sky lightning), hitboxes, Straw Dummy DPS tracking, and passives.
  - `js/arenas.js`: 3 Arenas (Thung Lũng Tận Cùng / Final Valley, God Valley, Mặt Kính Trong Suốt).
  - `js/network.js`: Online Multiplayer via Room Code (PeerJS WebRTC P2P + Local 2-Tab BroadcastChannel).
  - `js/game.js`, `js/ai.js`, `js/audio.js`: Game loop, 4 camera modes (`R`), AI bot, WebAudio SFX.

## 2. Locked Art Direction & Rules
- **Pure Roblox R6 Anime Style ONLY**: Flush `2:2:1` torso & `1:2:1` arms/legs, smooth domed cylindrical R6 head with crisp 512px 2D anime face decals, 3-step toon shading / glossy Phong gold accents, custom 3D sculpted hair locks, soft additive flame aura planes.
- **NO external `.GLB` model UI or auto-loading** (permanently removed per user decision).
- **Always preserve**: Online Room Code Multiplayer, Straw Training Dummy mode, Hold `[G]` Ki Charge, `[F]` Form Evolution / Summon (50 EN), Clickable HUD skill icons, and Gilgamesh's `HP <= 30%` passive (10s Immortal + One-Shot Kill).

## 3. Character Upgrade Status (Upgrade One-by-One)
- ✅ **Son Goku** (Base, SSJ1, SSJ2, SSJ3, SSJ4, Ultra Goku): Completed & approved.
- ✅ **Monkey D. Luffy** (Base, Gear 3, Boundman +15%, Snakeman, Gear 5 Nika + pure rubber-stretching VFX): Completed & approved.
- ✅ **Gilgamesh** (Form 1 Full Gold Armor with sculpted sweeping pauldrons + Form 2 Shirtless Babylonian Tattoos, Spiked Necklace, Silver Chains, Ea + ABA skills + Gate of Babylon Chain M1): Completed & refined.
- ⏳ **Uzumaki Naruto** (Base, Sage Mode, 4-Tails, 8-Tails, Kurama KCM2): Next to upgrade to R6 Anime standard.
- ✅ **Sung Jin-Woo** (Full ABA Wiki 7-stage `[F]` Level Up `+175 HP`: `E Rank Hunter` → `Underdog` → `Necromancer` → `Ant Killer` → `Giant Killer` → `King` → `Shadow Monarch` armor; 6 iconic weapons `Iron`/`Kasaka`/`Knight Killer`/`Baruka`/`Demon King`/`Kamish's Wrath`; full ABA moveset including `Monarch's Domain` spatial `+15% DMG/DEF/Speed`, `Summon: Tank`/`Beru`/`Igris`, `Army of Shadows (8)`, `Arise (18)`, `Temporal Rift`, `Monarch's Wrath`, `Endless Eclipse`, plus 3 shadow soldier classes `Knight`, `Mage`, `Healer`): Upgraded on `feat/jinwoo` (v20).
- ⏳ **Saber**: Pending upgrade.
