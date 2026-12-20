# Phase 5A unified engine assessment

## Selected architecture
Unified XPBD with a shared state and one iterative constraint pass. Structural joints, chassis and wheel particles are advanced in the same fixed-step routine. Structural distance constraints, suspension constraints and wheel/deck contact corrections are projected in a shared iteration loop.

This is not a simultaneous rigid-body/contact impulse solve. It is closer to unified particle XPBD. Rigid chassis inertia is represented in state but the prototype uses particle chassis updates and a derived angle/anchor approximation, not a full rigid-body transformation solve.

## Alternatives considered
- Unified XPBD: shared state and constraints; moderate implementation complexity; best fit for bridge deformation and changing topology; force/reaction interpretation still needs calibration.
- Sequential impulses: strong contact conventions possible but structural and vehicle solvers need shared impulse exchange and careful ordering.
- Iterative staggered constraints: reused 4D approach; iteration-count sensitive and not one simultaneous solve.
- Unified rigid-body/finite-element hybrid: potentially strongest reactions and vehicle dynamics, but substantial implementation and calibration work; not justified before a smaller unified XPBD prototype.

## Prototype capabilities
- Supported 3-joint beam, 2 structural members, 2 wheel particles, chassis mass/inertia state.
- Gravity in shared step; throttle/brake acceleration; suspension; wheel/deck contact; bridge endpoint deformation correction; gap loss; member fracture events.
- Fixed 120 Hz; serializable; deterministic in fixtures.

## Static/dynamic separation
- Static beam/cantilever analytical oracles live in `equilibrium.ts` and test force/moment identities.
- XPBD constraint projections and support reaction fields are dynamic/positional/impulse-like diagnostics, not static support reactions.
- Wheel/deck contact corrections are positional constraints in the unified iteration, not independently solved dynamic contact forces.

## Known limitations
- Chassis is particle-like despite inertia state; rigid-body torque/orientation dynamics are approximate.
- Wheel/deck contact correction to structural endpoints is hand-weighted and needs independent force/momentum validation.
- Suspension rest/anchor constraints and stiffness/damping units are game tuning, not calibrated SI forces.
- Failure, damage and buckling are threshold approximations.
- No static/dynamic reaction oracle for the unified prototype.
- No browser benchmark or production-sized bridge sweep.

## Decision
Phase 5A provides an improved unified particle-XPBD prototype, but not sufficient evidence for controlled live integration. Static reactions, rigid chassis dynamics and calibrated contact impulses remain major blockers.
