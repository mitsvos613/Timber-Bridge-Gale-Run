import type { ImpulseBody } from "./impulse-contacts.ts";

export interface ImpulseAccounting { linear: { x: number; y: number }; angular: number; translationalKinetic: number; rotationalKinetic: number; finite: boolean }

export function accountImpulseBodies(bodies: ImpulseBody[]): ImpulseAccounting {
  let lx = 0, ly = 0, angular = 0, translational = 0, rotational = 0;
  for (const body of bodies) {
    if (!(body.mass > 0)) continue;
    lx += body.mass * body.velocity.x;
    ly += body.mass * body.velocity.y;
    angular += body.position.x * body.mass * body.velocity.y - body.position.y * body.mass * body.velocity.x;
    rotational += 0.5 * body.inertia * body.angularVelocity * body.angularVelocity;
    translational += 0.5 * body.mass * (body.velocity.x ** 2 + body.velocity.y ** 2);
  }
  const values = [lx, ly, angular, translational, rotational];
  return { linear: { x: lx, y: ly }, angular, translationalKinetic: translational, rotationalKinetic: rotational, finite: values.every(Number.isFinite) };
}
