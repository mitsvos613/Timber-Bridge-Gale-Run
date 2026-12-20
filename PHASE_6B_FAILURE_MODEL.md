# Phase 6B Planck failure model

## Measured Planck reaction baseline
The prototype calls `RevoluteJoint.getReactionForce(1/dt)` and `getReactionTorque(1/dt)` after fixed 120 Hz steps. Reaction-force magnitude is used because 2D reaction torque was zero in the tested weak joint.

With the isolated 8-section timber setup:
- no-throttle/static: measured weak-joint force maximum approximately 751 in the 900-step sample;
- throttled crossing: approximately 828 in the 900-step sample.
These are Planck solver reaction values in engine-provided units and are not SI Newtons or validated engineering forces.

## Gameplay threshold policy
The initial Phase 6A default 900 is close enough to the current peak not to break under the tested throttle crossing, while 300/100/30 are near or below normal loading and break inappropriately. Phase 6B uses:
- timber weak joint 800;
- reinforced weak joint 1100;
- steel weak joint 1500;
- normal joints keep a material normal limit and are not actively broken by the weak-joint-only prototype policy.

The timber 800 threshold breaks at step 149 in the tested throttle crossing (around x=-6.66). Reinforced 1100 and steel 1500 did not break in 900 tested throttle steps. This is a gameplay calibration for the current geometry/vehicle/speed, not a real strength model.

## Why this is not simply arbitrary tuning
Thresholds are calibrated against measured static and moving samples for the same 8-section geometry and 120 Hz fixed step. They are compared across materials and require the weak joint to remain below threshold in static/self-load sampling while a timber overload can exceed it under movement. The threshold 1/30/100/300 examples remain rejected because they are below or near normal loading behavior and can break too early.

## Limitations
- Reaction force depends on fixed timestep and joint/section geometry.
- The prototype only checks one weak joint and does not currently check every joint for normal strength.
- Torque was zero in the tested revolute joint, so torque is not yet a useful calibrated failure axis.
- No accumulated damage or repeated-load model is implemented.
- Material stiffness is represented through density and intended gameplay limits; stiffness/damage/cost are not independently calibrated.
- The 900 threshold and 800/1100/1500 model should be re-baselined after vehicle geometry, bridge layout or fixed-step changes.
