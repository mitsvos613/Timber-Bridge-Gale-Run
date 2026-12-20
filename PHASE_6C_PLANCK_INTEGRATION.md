# Phase 6C Planck integration spike

## Decision
**CONDITIONAL / NO live integration claim.** The adapter and dev switch compile and isolated tests pass, but a complete in-game Planck crossing/landing/deformation/failure scenario is not demonstrated. Legacy remains the active authority.

## Architecture
- Legacy `stepBridge` remains in `CartGame.update`.
- `?physics=planck` in development resolves to Planck in the existing switch. Production/non-development resolves to legacy.
- `PlanckGameAdapter` creates a separate Planck world from legacy joints/members/cargo, owns physics for that trial, and snapshots positions back to `CartGame` joint/cargo fields.
- It is not run by the legacy branch and both engines are not simultaneous authorities.
- Reset/draft/clear clear the adapter before rebuilding legacy/trial state.

## Adapter limitations
- Member bodies and shared joints are Planck rigid bodies; construction cost/pricing is not changed.
- Fixed support conversion uses ground/support joints, but full construction compatibility (triangles, unsupported features, cables/material mapping) is not validated.
- Structural failure, joint reaction thresholds and landing/completion telemetry are not complete in the adapter.
- Adapter sync is a snapshot approximation and may not preserve every construction/physics invariant.

## Tests
- 133 combined tests pass with adapter initialization/reset tests.
- No test proves complete Planck vehicle crossing/landing in `CartGame`.
- Legacy tests pass only as isolated suite checks; browser/manual legacy verification remains UNVERIFIED.

## Performance
A 3-joint/2-member adapter sample in Node:
- 120 steps
- 7 bodies
- 6 joints reported
- 48.569 ms total
- 0.404739 ms/step
Node only, not browser.

## Browser
- Main game and `planck-preview.html` returned HTTP 200 locally.
- No browser automation binary or visual interaction inspection was available; browser verification remains UNVERIFIED.

## Live files
- Added/changed: `src/game/game.ts` for dev Planck branch/reset/switch; `src/core/physics/planck-game-adapter.ts`; switch/tests.
- Legacy `src/game/physics.ts` was not modified.
- Renderer/controls/live construction UI were not redesigned.

## Exit blockers
- Complete vehicle crossing/landing and wheel contact in the adapter not proven.
- Structural deformation/failure and bridge rigid-section mapping incomplete.
- Snapshot sync and stale-state behavior need stronger tests.
- Browser actual interaction not verified.
