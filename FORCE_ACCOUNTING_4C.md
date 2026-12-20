# Phase 4C isolated force accounting

Coordinate convention: legacy world/standalone core use x right, y down, positive gravity and downward loads in +y, and clockwise-positive rotation. These are game units, not SI units.

## Structural engine
- `structural-engine.ts`: gravity is currently applied as a position prediction `gravity * dt²` to every free joint. It is a positional/time integration term, not a force object.
- External loads are added to prediction as `load/mass * dt²`; load units are not calibrated to the gravity/mass model and must not be called SI forces.
- Distance constraint projection computes XPBD lambda and applies positional corrections. It is a positional correction derived from constraint compliance and inverse mass.
- Member stress is `extension * stiffness` (game-unit diagnostic); not a derived section force/reaction table.
- Support reaction fields are accumulated from `lambda/dt` for distance and angle constraints. They are impulse-like XPBD diagnostic values and are not proven static reactions.
- Damping is an explicit 0.995 velocity factor in this standalone engine; effect and units are not independent-force calibrated.

## Vehicle
- `vehicle.ts`: chassis gravity is `gravity.y * mass * dt / mass`, effectively `gravity.y * dt` in velocity. It is an acceleration integration term.
- Wheel gravity is independently applied to each wheel (`wheel.velocity.y += gravity.y * dt`) with no wheel mass in state. Chassis and wheel gravity are therefore not a complete two-body force balance.
- Suspension `spring` combines extension stiffness (220) and relative velocity damping (18). It is converted to wheel/chassis velocity changes and torque using an implicit mixed unit convention; not a calibrated force ledger.
- Ground contact is positional projection plus velocity cancellation; friction/traction/braking are clamped velocity-change terms. These are impulses/positional corrections, not independently audited force objects.
- Terrain contact and gap loss are diagnostic/events plus position projection. No continuous collision impulse is solved.

## Coupling
- `coupling.ts`: `transferWheelLoads` copies structural state and appends loads once per wheel. With chassis mass m and gravity g, it uses `m*g/2` total split conceptually over two wheels; endpoint interpolation distributes each wheel load. This is an external-load convention, not a measured wheel normal force.
- `stepCoupledStaggered` is not simultaneous. It runs structure/vehicle substeps, bounded 1-32 diagnostic subiterations, and reports residual/non-convergence. The prior implementation accumulated transferred loads; it now resets to base loads each subiteration and appends one current wheel-load set at final reporting.
- Iteration count still changes force application/state because it invokes structural and vehicle stepping multiple times; tests establish sensitivity rather than equivalence.
- Transfer currently does not require `wheel.grounded`, so load transfer can occur even if the vehicle model reports an ungrounded wheel. This is a serious coupling/blocker for live use.
- Structural and vehicle gravity are separate subsystems in the coupled harness. Chassis/vehicle weight, wheel gravity and transferred bridge load must not be summed in a live integrator without a complete authority and unit model.

## Potential double-counting
- Fixed: transferred load accumulation across staggered subiterations.
- Remaining: wheel gravity plus chassis gravity plus bridge load transfer are separate model terms and lack a wheel-mass/contact-force authority.
- Remaining: ground positional projection and suspension may both constrain wheel position; reaction/force ownership is unclear.
- Remaining: traction/friction and suspension updates are applied to chassis and wheels with possible reaction sign/unit overlap.
- Remaining: structure gravity and vehicle-to-bridge load are applied to different authorities and cannot be assumed to sum once until a simultaneous force balance exists.

## 4C findings
The isolated suite can detect finite-state behavior and load-record count, but force accounting is not production-validated. Static reactions are not proven. The staggered prototype is sensitive to iteration count and is not a simultaneous solution.
