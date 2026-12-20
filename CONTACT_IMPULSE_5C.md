# Phase 5C contact impulse architecture

## Position vs velocity phases
- XPBD structural distance/suspension constraints are position-level corrections.
- Normal and tangential contact impulses are velocity-level operations on the generic rigid-body impulse module.
- Positional penetration correction in hybrid/deck code is not reported as a physical impulse.
- External traction/braking remain provisional vehicle control changes and are not an impulse-force ledger.

## Normal impulse
`impulse-contacts.ts` uses inverse mass/inertia, contact-arm cross normal terms, normal relative velocity and restitution:
`j_n = -(1+e)*v_rel,n / (invM_a + invM_b + effective rotational terms)`.
Static bodies use zero inverse mass/inertia. The normal sign convention is from body B toward body A. Impulses are applied once per contact sample in this module and opposite to bodies A/B.

## Friction
Tangential impulse is proportional to relative tangential velocity and clamped to Coulomb `mu*j_n`. It is applied opposite and with torque arms. Static/dynamic friction are currently one Coulomb coefficient, not separate stick/slip state.

## Rigid response
The generic module applies linear velocity and angular velocity changes using `r x J / I`, including off-centre arms. Chassis/wheel deck hybrid integration is still incomplete: the wheel/deck hybrid applies impulses to a proxy deck body and weighted endpoint velocity in an approximation.

## Hybrid ordering
The isolated hybrid prototype currently predicts positions/gravity, applies XPBD structural corrections, performs wheel/deck positional contact projection and a generic wheel/deck proxy impulse. It is not a simultaneous structural-contact rigid solver and still has incomplete force/momentum closure.
