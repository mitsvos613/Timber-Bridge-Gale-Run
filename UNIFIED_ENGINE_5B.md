# Phase 5B unified accuracy and validation

## Chassis dynamics
- `src/core/physics/unified-rigid.ts` provides a rigid 2D chassis center, velocity, angle, angular velocity, mass and inertia.
- Local wheel offsets are rotated to world points.
- Suspension constraints include inverse chassis mass and a lever-arm term involving chassis inertia for wheel/chassis constraint projection.
- The chassis angle is updated inside constraint iterations and then integrated. This is improved over the particle-only unified prototype, but it is still an XPBD positional-correction model, not an independently validated rigid-body force/impulse solver.
- Angular momentum accounting is implemented in `rigid-accounting.ts`, but conservation is not claimed because constraints/damping/friction and external gravity/work are present.

## Wheel and suspension
- Wheels have explicit mass and inertia in the rigid prototype.
- Suspension rest length, stiffness and damping fields exist. Damping is not fully represented as an independent calibrated force; the shared state/prototype has limited suspension damping handling.
- Grounded state is positional deck/contact detection. Uneven deck and gaps are tested; continuous collision and normal-force impulses remain incomplete.
- Wheel/chassis gravity ownership is not yet a complete rigid wheel force balance.

## Contact and constraints
- Structural member constraints and suspension/chassis constraints are in the same prototype loop.
- Deck contact is positional projection and transfers deck endpoint displacement as a correction. It is not yet a normal impulse solve and is not equivalent to a supported rigid-body contact constraint.
- A wheel contact can affect deck joints and chassis/wheel positions in the loop, but force/momentum closure is not independently proven.
- Hand-weighted deck-joint correction remains an approximation.

## Force/momentum/energy accounting
`rigid-accounting.ts` computes linear momentum, angular momentum (including chassis orbital term), kinetic energy and gravitational potential for tracked bodies.
- Constraint correction, damping and external work are not separately converted to impulses/forces in a complete ledger.
- Conservation is not claimed; tests only require finite and bounded accounting snapshots.
- XPBD positional corrections are explicitly not presented as physical impulses.

## Independent/static validation
Existing analytical equilibrium tests remain independent. The rigid unified prototype has no independently validated static support-reaction or dynamic contact-force oracle equivalent to a rigid chassis plus flexible beam reaction solve.

## Performance
Node 600-step rigid-unified measurements (not browser):
- 12 solver iterations: benchmark script default was 32 for all cases due to script setup; reported runs: 63.456 ms for 600 steps (3 joints/2 wheels/4 member+suspension constraints), 0.105759 ms/step.
- 32 iterations: 50.117 ms, 0.083528 ms/step.
- 32 iterations: 45.597 ms, 0.075996 ms/step.
The benchmark cases did not add bodies/constraints; only state setup timing varied, so they should not be described as small/medium/large scale results.

## Remaining limitations
- No independent static reaction/dynamic contact-force oracle for rigid unified chassis.
- No complete rigid chassis force/torque integration and impulse ledger.
- Suspension damping/contact normal/tangent are incomplete calibration.
- Deck correction remains hand-weighted.
- 600-step results are fixture-specific; no randomized stress or browser benchmark.
- Iteration sensitivity remains possible.
