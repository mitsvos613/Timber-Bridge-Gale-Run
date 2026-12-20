# Phase 7A foundation report

## Decision
CONDITIONAL. The separate V2 foundation is implemented and build/testable, but a complete vehicle crossing/landing/failure loop is not yet verified.

## Architecture
- Legacy app remains in `index.html`; V2 is a separate `v2.html` multi-page Vite entry.
- V2 Planck world is the simulation authority in `src/v2/world.ts`.
- Construction state is separate in `src/v2/types.ts` and is translated to a Planck world on Start.
- `src/v2/renderer.ts` renders construction or Planck snapshots on a separate Canvas; it is not coupled to `CartGame`.
- Material definitions are in `src/v2/materials.ts`.

## Construction foundation
- Initial joints/members provide a simple bridge.
- Pointer input adds joints and connects pairs of joints with the selected material.
- Material selection and spend estimate are present.
- Undo/move/multi-selection and full validation are not yet implemented.

## Planck authority
- V2 creates Planck bodies/joints for members, support joints and vehicle/wheels.
- Snapshot returns actual Planck member/chassis/wheel positions and reconstructed joint positions for free joints.
- Failure and complete crossing/landing are not yet implemented/verified.

## Renderer
- Separate Canvas renderer for grid, roads, construction/simulated joints/members, chassis and wheels.
- Legacy renderer and UI are untouched.

## Verification
- 137 tests pass, including V2 construction/world/snapshot tests.
- Legacy and V2 build pass.
- V2 page served HTTP 200 locally.
- No browser binary/automation was available; visual/interactive browser verification remains UNVERIFIED.

## Remaining blockers
- Vehicle crossing/landing and suspension/contact tuning.
- Structural failure and reset/rebuild loop.
- Complete joint reconstruction and shared joint authority.
- Full construction tools/cost validation.
- Browser visual/interactive verification.
