# Phase 6D findings

## Decision
FAIL for a complete playable Planck level.

## Adapter-first investigation
- `planck-game-adapter.ts` creates Planck rigid member bodies and shared joints from live joints/members, but support/shared-joint conversion and coordinate sync are not proven.
- It snapshots selected live joint/cargo positions back into `CartGame`, so Planck is not yet the sole authoritative state in the integrated branch.
- The live update loop can still be affected by legacy result handling and cargo state; failure/completion and reset ownership are incomplete.
- The existing renderer reads `CartGame.joints/cargo`, not a dedicated Planck rendering authority. It can display approximated snapshots only.
- Legacy `stepBridge` can remain intact if the Planck adapter branch is not activated.
- The smallest safe 6D change is not full live integration: a dedicated development sandbox is possible, but actual game construction/renderer authority is a larger adapter redesign.

## Observed adapter crossing behavior
A 1200-step live-coordinate adapter fixture ended around live x=237/y=501 and did not cross or land. It is finite but unusable as a complete scenario. This is consistent with coordinate/ground/authority mismatch, not a passing crossing.

## Safety change
CartGame now passes `couplingValidated: false` for Planck even in development, so `?physics=planck` falls back to legacy until adapter authority is proven. This prevents the known adapter branch from activating unsafely.

## Remaining blockers
- Reliable live-coordinate conversion and ground/bridge/road geometry.
- Planck sole authority and stale-state reset.
- Construction-to-Planck mapping of all live members/materials/cables/bracing.
- Structural failure updating live representation.
- Complete crossing/landing/contact telemetry.
- Browser visual/interactive verification.

## Browser
No browser automation binary or Playwright package was available. No visual or interactive browser verification is claimed. The standalone sandbox page may be served, but it is not the existing game and is not evidence of a playable 6D level.
