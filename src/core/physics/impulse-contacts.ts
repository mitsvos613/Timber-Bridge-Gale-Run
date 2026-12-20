export interface ImpulseVec2 { x: number; y: number }
export interface ImpulseBody {
  mass: number;
  inertia: number;
  position: ImpulseVec2;
  velocity: ImpulseVec2;
  angularVelocity: number;
}

export interface ContactPointState {
  a: ImpulseBody;
  b?: ImpulseBody;
  ra: ImpulseVec2;
  rb: ImpulseVec2;
  normal: ImpulseVec2;
  restitution: number;
  friction: number;
}

export function cross(r: ImpulseVec2, v: ImpulseVec2): number { return r.x * v.y - r.y * v.x; }

export function pointVelocity(body: ImpulseBody, r: ImpulseVec2): ImpulseVec2 {
  return { x: body.velocity.x - body.angularVelocity * r.y, y: body.velocity.y + body.angularVelocity * r.x };
}

export function inverseMass(body: ImpulseBody): number { return body.mass > 0 ? 1 / body.mass : 0; }
export function inverseInertia(body: ImpulseBody): number { return body.inertia > 0 ? 1 / body.inertia : 0; }

export function effectiveInverseMass(body: ImpulseBody, r: ImpulseVec2, normal: ImpulseVec2): number {
  const invM = inverseMass(body);
  const invI = inverseInertia(body);
  const armCrossNormal = cross(r, normal);
  return invM + armCrossNormal * armCrossNormal * invI;
}

export function relativeNormalVelocity(contact: ContactPointState): number {
  const va = pointVelocity(contact.a, contact.ra);
  const vb = contact.b ? pointVelocity(contact.b, contact.rb) : { x: 0, y: 0 };
  return (va.x - vb.x) * contact.normal.x + (va.y - vb.y) * contact.normal.y;
}

export function normalImpulse(contact: ContactPointState): number {
  const rvn = relativeNormalVelocity(contact);
  if (rvn >= 0) return 0;
  const invA = effectiveInverseMass(contact.a, contact.ra, contact.normal);
  const invB = contact.b ? effectiveInverseMass(contact.b, contact.rb, contact.normal) : 0;
  const denominator = invA + invB;
  if (denominator <= 0) return 0;
  return Math.max(0, -(1 + contact.restitution) * rvn / denominator);
}

export function applyImpulse(body: ImpulseBody, r: ImpulseVec2, impulse: ImpulseVec2): void {
  const invM = inverseMass(body);
  const invI = inverseInertia(body);
  body.velocity.x += impulse.x * invM;
  body.velocity.y += impulse.y * invM;
  body.angularVelocity += cross(r, impulse) * invI;
}

export function applyNormalAndFriction(contact: ContactPointState): { normal: number; tangent: number } {
  const jn = normalImpulse(contact);
  if (jn > 0) {
    applyImpulse(contact.a, contact.ra, { x: contact.normal.x * jn, y: contact.normal.y * jn });
    if (contact.b) applyImpulse(contact.b, contact.rb, { x: -contact.normal.x * jn, y: -contact.normal.y * jn });
  }

  const va = pointVelocity(contact.a, contact.ra);
  const vb = contact.b ? pointVelocity(contact.b, contact.rb) : { x: 0, y: 0 };
  const tangent = { x: -contact.normal.y, y: contact.normal.x };
  const rv = { x: va.x - vb.x, y: va.y - vb.y };
  const rvt = rv.x * tangent.x + rv.y * tangent.y;
  const invA = effectiveInverseMass(contact.a, contact.ra, tangent);
  const invB = contact.b ? effectiveInverseMass(contact.b, contact.rb, tangent) : 0;
  const denominator = invA + invB;
  if (denominator <= 0) return { normal: jn, tangent: 0 };
  let jt = -rvt / denominator;
  const max = contact.friction * jn;
  jt = Math.max(-max, Math.min(max, jt));
  if (Math.abs(jt) > 0) {
    applyImpulse(contact.a, contact.ra, { x: tangent.x * jt, y: tangent.y * jt });
    if (contact.b) applyImpulse(contact.b, contact.rb, { x: -tangent.x * jt, y: -tangent.y * jt });
  }
  return { normal: jn, tangent: jt };
}
