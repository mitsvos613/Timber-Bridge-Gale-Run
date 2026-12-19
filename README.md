# Timber Bridge: Gale Run

A lightweight, backend-free bridge-building game made with TypeScript, Vite, and HTML5 Canvas. The game is designed for desktop and mobile iframe play and uses no remote art, fonts, or runtime services.

The canvas uses a Sunlit Terracotta & Brass Guild palette: sandstone canyon walls, a peach-lit sky, layered mountain silhouettes, and a rippling turquoise river beneath the bridge. The title screen has a guild bridge emblem and tactile Play / Workshop control; the sector atlas presents visual stamped contract cards, while the in-game HUD and floating materials dock keep cost, medals, sound, and build tools in view. Hover or select a material to inspect its specifications.

## Run locally

```sh
npm install
npm run dev
```

## Build and CrazyGames export

```sh
npm run build
npm run export:zip
```

The export script creates `dist/timber-bridge-gale-run-crazygames.zip`. The archive contains only the production `index.html` and its bundled `assets/`; paths are relative so the build can be hosted from an iframe or static subdirectory.

## Play

- Open the sector atlas and select an unlocked contract. Drag between snapped joints to draft timber beams, reinforced oak deck planks, steel struts, tension cables, or twin-strand wire rope; choose **PIN** to place a fixed anchor or **GUSSET** to reinforce a joint.
- The material cards show cost, weight, and tension/compression limits. The draft guide previews member length and angle; over-length members are marked in crimson. Connect both banks with a continuous deck before testing.
- **Draft / Test** switches between construction and live member stress. The test uses substepped mass and gravity, damped axial response, deck bending, rolling cargo contact/impact, and length-sensitive compression buckling. **Undo** refunds the last placement, **Clear** refunds the full draft, and **Reset** restores a failed trial. **Pan** plus the zoom controls navigate the drafting view; narrow touch layouts cycle zoom from the dock.
- Live spend is shown against the sector budget. Bronze, Silver, and Gold medals reward progressively lower par-cost builds; best sector costs feed one cumulative-savings leaderboard score. The optional risk deal trades a smaller budget for more first-clear scrap.
- Clear the twelve contracts—First Span, Ratchet Hollow, Keg Run, Rot-Plank Gap, Iron Convoy, Thermal Chimney, Shear Gorge, Crownbridge Gale, Twin-Pier Basin, Shattered Aqueduct, Foundry Viaduct, and Grand Archway—to unlock the Endless Canyon Gauntlet. Between-sector Rig Shop upgrades, campaign progress, best costs, mute preference, and workshop stock are stored locally.
- Keyboard shortcuts: `D` deck, `S` strut, `C` cable, `P` pin, `Backspace` undo, `Delete` clear, and `Escape` return to the title.

## CrazyGames integration

CrazyGames SDK calls are optional and guarded. In a CrazyGames frame, the game lazily loads and initializes the official SDK; it reports loading and gameplay start/stop, celebrates a clear, and offers optional midgame and rewarded ads. Ad playback pauses simulation and ducks synthesized audio; an unavailable or blocked SDK leaves the local game playable.

To opt into leaderboard submission, set this before loading the game:

```js
window.TIMBER_BRIDGE_SCORE_CONFIG = {
  enabled: true,
  leaderboardName: "Timber Bridge Savings",
  // Supply the official host-side score encryption adapter when enabled.
  encrypt: async (score) => yourCrazyGamesEncryptionAdapter(score),
};
```

The adapter submits the cumulative savings score through the available CrazyGames Leaderboards SDK. Encryption is deliberately opt-in and delegated to the host-provided adapter; no client-side encryption or secrets are bundled. The same score remains available in local storage when the platform SDK is blocked or absent.

## Project layout

- `src/game/`: campaign data, bridge model/physics, rendering, audio, and local saves
- `src/platform/`: guarded CrazyGames lifecycle/ad hooks and the optional leaderboard adapter
- `scripts/make-zip.mjs`: runtime-only production ZIP export
