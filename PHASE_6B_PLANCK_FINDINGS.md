# Phase 6B Planck calibration findings

## Decision
**CONDITIONAL / not complete for integration planning.** Native Planck vehicle and bridge contact is credible enough to continue, but complete crossing/landing/failure/layout evidence is incomplete.

## Crossing
- 8-section reinforced prototype: a 1200-step throttle trace reached x > 30 and remained finite on the far road in the automated test.
- The test asserts x > 30 and approximate chassis y, not an independently verified landing/contact state.
- Brake/reverse controls remain finite in the test, but braking distance/reverse behavior are not analytically validated.

## Failure calibration
- Measured weak-joint reaction baseline (120 Hz, current geometry): static approximately 751 maximum and throttled approximately 828 maximum in 900-step samples.
- Timber weak threshold 800 broke in a throttle trace at approximately step 149/x=-6.66.
- Reinforced 1100 and steel 1500 did not break in 900 throttle steps.
- This is gameplay calibration against Planck reaction-force output, not SI strength or a validated engineering model.
- Reaction force depends on timestep, geometry and load history; torque was zero in the tested RevoluteJoint samples.

## Materials
- Timber density 1.2, weak 800, normal 900, cost 1.
- Reinforced density 1.55, weak 1100, normal 1400, cost 1.45.
- Steel density 2.1, weak 1500, normal 1800, cost 2.2.
- These are tunable game values, not real engineering properties.

## Layout coverage
- 8/16/32-section prototypes are finite and have expected joint counts.
- Additional piers, triangular bracing and deliberately weak extra layout variants are not implemented as distinct tested prototype configurations.
- Unequal loading/braking/sloped layout have limited existing coverage and need a focused scenario harness.

## Browser
- `planck-preview.html` is served and the available browser was launched, but visual rendering/interactions were not inspected; browser verification remains UNVERIFIED.
- Manual checklist: `MANUAL_PLANCK_PREVIEW_CHECKLIST.md`.

## Performance
Node-only 120-step 8/50/200-section samples:
- 8 sections: 45.157 ms, 0.376 ms/step (12 bodies: ground + 8 bridge + chassis + 2 wheels).
- 50 sections: 168.236 ms, 1.402 ms/step (54 bodies).
- 200 sections: 442.671 ms, 3.689 ms/step (204 bodies).
Counts include ground, bridge sections, chassis and wheels; 2 supports plus bridge joints are additional constraints.

## Remaining blockers
- Complete landing/contact assertions need stronger telemetry.
- Failure model needs every joint policy, accumulated damage and calibrated moving loads.
- Layout/truss/pier variants are incomplete.
- Browser visual verification is not complete.
- 200-section performance is superlinear/noisy and needs browser/solver settings investigation.
