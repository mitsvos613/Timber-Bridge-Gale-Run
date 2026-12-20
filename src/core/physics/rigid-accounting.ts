import type { RigidState } from "./unified-rigid.ts";

export interface RigidAccounting {
  linearMomentum: { x: number; y: number };
  angularMomentum: number;
  kineticEnergy: number;
  gravitationalPotential: number;
  finite: boolean;
}

export function rigidAccounting(state: RigidState): RigidAccounting {
  const linear = { x: state.chassis.mass * state.chassis.velocity.x, y: state.chassis.mass * state.chassis.velocity.y };
  let angular = state.chassis.inertia * state.chassis.angularVelocity;
  angular += (state.chassis.position.x * state.chassis.mass * state.chassis.velocity.y - state.chassis.position.y * state.chassis.mass * state.chassis.velocity.x);
  let kinetic = 0.5 * state.chassis.mass * (state.chassis.velocity.x ** 2 + state.chassis.velocity.y ** 2) + 0.5 * state.chassis.inertia * state.chassis.angularVelocity ** 2;
  let potential = state.chassis.mass * state.gravity.y * state.chassis.position.y;
  for (const wheel of state.wheels) {
    linear.x += wheel.mass * wheel.velocity.x;
    linear.y += wheel.mass * wheel.velocity.y;
    angular += wheel.inertia * 0 + (wheel.position.x * wheel.mass * wheel.velocity.y - wheel.position.y * wheel.mass * wheel.velocity.x);
    kinetic += 0.5 * wheel.mass * (wheel.velocity.x ** 2 + wheel.velocity.y ** 2);
    potential += wheel.mass * state.gravity.y * wheel.position.y;
  }
  for (const joint of state.joints) {
    linear.x += joint.mass * joint.velocity.x;
    linear.y += joint.mass * joint.velocity.y;
    angular += joint.position.x * joint.mass * joint.velocity.y - joint.position.y * joint.mass * joint.velocity.x;
    kinetic += 0.5 * joint.mass * (joint.velocity.x ** 2 + joint.velocity.y ** 2);
    potential += joint.mass * state.gravity.y * joint.position.y;
  }
  const values = [linear.x, linear.y, angular, kinetic, potential];
  return { linearMomentum: linear, angularMomentum: angular, kineticEnergy: kinetic, gravitationalPotential: potential, finite: values.every(Number.isFinite) };
}
