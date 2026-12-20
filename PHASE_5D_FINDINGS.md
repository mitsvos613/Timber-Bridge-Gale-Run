# Phase 5D isolated findings

## Outcome
Phase 5D does not establish a reliable vehicle-crossing bridge demonstration. The architecture is not promoted for controlled integration planning.

## Concrete failure
A controlled 300-step bridge-demo trace with throttle and nominal suspension remains unstable: wheel vertical velocities grow from single digits to tens and bridge/member state deforms excessively; a 600-step variant was not physically credible. The prior suspension sign convention was corrected, but the revised model still does not have stable contact/suspension force ownership.

## What is implemented
- A separate `src/core/physics/bridge-demonstration.ts` module with structural joints/members, chassis, two wheels, suspension-style forces, deck contact forces, throttle/brake and fracture thresholding.
- No live/legacy/renderer/UI integration.

## Why it is not sufficient
- Suspension force and position units are not independently calibrated.
- Chassis-to-wheel force reaction and torque/anchor treatment are approximate.
- Deck normal force, endpoint load distribution and wheel/chassis transmission are not solved in a shared force/impulse authority.
- Structural member and vehicle integration can inject/accumulate energy.
- The 121-test suite is still not evidence of a crossing or long-run stability.

## Test/build status
- 121 tests pass.
- Production build passes.
- git diff --check passes.
- No browser/manual game verification is claimed.

## Architecture recommendation
Pause this hybrid approach. A simpler reliable alternative should be chosen before continued tuning: a proven rigid-body/constraint/contact library or a purpose-built 2D rigid chassis plus independently modeled deformable structural nodes with calibrated force units and simultaneous contact solve. Do not continue by increasing XPBD iterations or arbitrary damping/clamping.
