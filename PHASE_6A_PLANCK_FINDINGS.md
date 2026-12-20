# Phase 6A Planck evaluation

## Package
- `planck` 1.5.1 (current package; `planck-js` was not used).
- TypeScript declarations and Vite/Node imports verified locally.

## Prototype
- Isolated [src/prototype/planck-bridge.ts](src/prototype/planck-bridge.ts) uses Planck `World`, dynamic bridge blocks, native `RevoluteJoint`, chassis, circles and `WheelJoint` suspension/motor.
- 8-section throttle trace reached from about x=-11 toward the right bank and beyond bridge extent, with chassis/bridge remaining finite for a 1200-step run. It fell/off-span after leaving the bridge; this is not a demonstrated complete reset/landing.
- A weak joint threshold of 900 did not break in the tested crossing. A threshold of 1 broke after 7 stationary steps, indicating threshold use may represent initial/static loading and is not a calibrated load failure mechanism.
- Bridge flexes because dynamic blocks and native joints move; no bridge deformation animation is used.

## Structural failure
Planck exposes `getReactionForce(inv_dt)` and `getReactionTorque(inv_dt)`. The prototype uses their magnitudes against a threshold. This is exposed solver reaction data, but it is a selected gameplay policy, not calibrated structural strength. Low thresholds can break immediately; tested realistic threshold did not break under the 1200-step trace.

## Browser preview
[planck-preview.html](planck-preview.html) and [src/prototype/planck-preview.ts](src/prototype/planck-preview.ts) are isolated. It was not browser-tested in this phase.

## Performance
Node-only 120-step samples:
- 8 sections/7 joints: 56.246 ms, 0.469 ms/step.
- 50 sections/49 joints: 141.953 ms, 1.183 ms/step.
- 200 sections/199 joints: 130.520 ms, 1.087 ms/step (noisy/non-monotonic sample).
Node values are not browser performance.

## Comparison
| Area | Existing hybrid | Planck prototype |
|---|---|---|
| Vehicle stability | unstable/unreliable crossing in 5D | Native rigid chassis/wheels moved across/open span in trace |
| Wheel contact | proxy/custom | native fixtures/WheelJoint/contact solver |
| Suspension | custom/ad hoc | native WheelJoint spring/damper/motor |
| Bridge deformation | custom approximation | dynamic rigid sections + revolute joints |
| Structural failure | ad hoc thresholds | reaction-force/torque threshold policy; not calibrated |
| Determinism | mostly isolated replay, with known instability | fixed dt and identical trace in tests |
| Performance | custom samples varied | Planck Node samples above |
| Complexity | high/custom coupling | lower for vehicle/contact; bridge/joint tuning still needed |

## Decision
**CONDITIONAL.** Planck/native vehicle-and-bridge contact is substantially more credible than the custom hybrid and should be the candidate for controlled integration planning, but Phase 6A exit criteria are not fully met: reliable complete crossing/landing, believable weak-joint load failure and uneven/different-layout speed evidence need further prototype work. Browser preview was not tested.
