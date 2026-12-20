import { applyNormalAndFriction } from "./impulse-contacts.ts";

export const HYBRID_FIXED_DT = 1 / 120;
export interface HybridVec2 { x: number; y: number }
export interface HybridJoint { id: number; position: HybridVec2; velocity: HybridVec2; mass: number; fixed: boolean }
export interface HybridMember { id: number; a: number; b: number; restLength: number; stiffness: number; strength?: number; snapped?: boolean }
export interface HybridWheel { id: number; localOffset: HybridVec2; position: HybridVec2; velocity: HybridVec2; mass: number; inertia: number; radius: number; suspensionRest: number; suspensionStiffness: number; suspensionDamping: number; grounded: boolean }
export interface HybridChassis { position: HybridVec2; velocity: HybridVec2; mass: number; inertia: number; angle: number; angularVelocity: number }
export interface HybridSegment { a: number; b: number }
export interface HybridState {
  joints: HybridJoint[];
  members: HybridMember[];
  chassis: HybridChassis;
  wheels: [HybridWheel, HybridWheel];
  deck: HybridSegment[];
  gravity: HybridVec2;
  throttle: number;
  brake: number;
  friction: number;
  solverIterations: number;
  tick: number;
  time: number;
  seed: number;
  failure: "none" | "member-fractured";
}
export interface HybridDiagnostics { maxResidual: number; iterations: number; contacts: number; converged: boolean }
export interface HybridStepResult { state: HybridState; diagnostics: HybridDiagnostics }

const finiteVec = (v: HybridVec2) => Number.isFinite(v.x) && Number.isFinite(v.y);

export function createHybridState(): HybridState {
  return {
    joints: [
      { id: 1, position: { x: -50, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: true },
      { id: 2, position: { x: 0, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: false },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: true },
    ],
    members: [
      { id: 1, a: 1, b: 2, restLength: 50, stiffness: 90, strength: 1000, snapped: false },
      { id: 2, a: 2, b: 3, restLength: 50, stiffness: 90, strength: 1000, snapped: false },
    ],
    chassis: { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, mass: 10, inertia: 700, angle: 0, angularVelocity: 0 },
    wheels: [
      { id: 1, localOffset: { x: -20, y: 14 }, position: { x: -20, y: 14 }, velocity: { x: 0, y: 0 }, mass: 1, inertia: 1, radius: 7, suspensionRest: 14, suspensionStiffness: 100, suspensionDamping: 18, grounded: false },
      { id: 2, localOffset: { x: 20, y: 14 }, position: { x: 20, y: 14 }, velocity: { x: 0, y: 0 }, mass: 1, inertia: 1, radius: 7, suspensionRest: 14, suspensionStiffness: 100, suspensionDamping: 18, grounded: false },
    ],
    deck: [{ a: 1, b: 2 }, { a: 2, b: 3 }], gravity: { x: 0, y: 9.81 }, throttle: 0, brake: 0, friction: 0.7, solverIterations: 12, tick: 0, time: 0, seed: 12345, failure: "none",
  };
}

export function validateHybridState(state: HybridState): void {
  if (!Number.isInteger(state.tick) || state.tick < 0 || !Number.isFinite(state.time)) throw new Error("Invalid hybrid time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid hybrid seed");
  if (!Number.isInteger(state.solverIterations) || state.solverIterations < 1 || state.solverIterations > 64) throw new Error("Invalid hybrid iterations");
  if (state.chassis.mass <= 0 || state.chassis.inertia <= 0 || !finiteVec(state.chassis.position) || !finiteVec(state.chassis.velocity)) throw new Error("Invalid hybrid chassis");
  for (const joint of state.joints) if (joint.mass <= 0 || !finiteVec(joint.position) || !finiteVec(joint.velocity)) throw new Error(`Invalid hybrid joint ${joint.id}`);
  for (const wheel of state.wheels) if (wheel.mass <= 0 || wheel.inertia <= 0 || !finiteVec(wheel.position) || !finiteVec(wheel.velocity)) throw new Error(`Invalid hybrid wheel ${wheel.id}`);
}

export function chassisPoint(state: HybridState, local: HybridVec2): HybridVec2 {
  const cos = Math.cos(state.chassis.angle);
  const sin = Math.sin(state.chassis.angle);
  return { x: state.chassis.position.x + local.x * cos - local.y * sin, y: state.chassis.position.y + local.x * sin + local.y * cos };
}

function deckSegmentAndHeight(state: HybridState, x: number): { segment: HybridSegment; height: number; t: number } | undefined {
  const byId = new Map(state.joints.map((joint) => [joint.id, joint]));
  for (const segment of state.deck) {
    const a = byId.get(segment.a)!;
    const b = byId.get(segment.b)!;
    const low = Math.min(a.position.x, b.position.x);
    const high = Math.max(a.position.x, b.position.x);
    if (x < low - 1e-6 || x > high + 1e-6) continue;
    const span = b.position.x - a.position.x;
    if (Math.abs(span) < 1e-6) return { segment, height: a.position.y, t: 0 };
    const t = (x - a.position.x) / span;
    const tc = Math.max(0, Math.min(1, t));
    return { segment, height: a.position.y + (b.position.y - a.position.y) * tc, t: tc };
  }
  return undefined;
}

export function stepHybrid(state: HybridState, dt = HYBRID_FIXED_DT): HybridStepResult {
  if (!Number.isFinite(dt) || Math.abs(dt - HYBRID_FIXED_DT) > 1e-12) throw new RangeError("Hybrid timestep must be exactly 1/120 s");
  validateHybridState(state);
  const next = JSON.parse(JSON.stringify(state)) as HybridState;
  const byId = new Map(next.joints.map((joint) => [joint.id, joint]));

  for (const joint of next.joints) {
    if (joint.fixed) continue;
    joint.velocity.y += next.gravity.y * dt;
    joint.position.x += joint.velocity.x * dt;
    joint.position.y += joint.velocity.y * dt;
  }
  next.chassis.velocity.y += next.gravity.y * dt;
  const drive = (next.throttle - next.brake) * 35;
  next.chassis.velocity.x += drive * dt / next.chassis.mass;
  next.chassis.position.x += next.chassis.velocity.x * dt;
  next.chassis.position.y += next.chassis.velocity.y * dt;
  next.chassis.angle += next.chassis.angularVelocity * dt;

  for (const wheel of next.wheels) {
    wheel.velocity.y += next.gravity.y * dt;
    wheel.velocity.x += drive * dt / wheel.mass;
    wheel.position.x += wheel.velocity.x * dt;
    wheel.position.y += wheel.velocity.y * dt;
  }

  let maxResidual = 0;
  for (let iteration = 0; iteration < next.solverIterations; iteration++) {
    for (const member of next.members) {
      if (member.snapped) continue;
      const a = byId.get(member.a)!;
      const b = byId.get(member.b)!;
      const dx = b.position.x - a.position.x;
      const dy = b.position.y - a.position.y;
      const length = Math.max(1e-6, Math.hypot(dx, dy));
      const residual = length - member.restLength;
      maxResidual = Math.max(maxResidual, Math.abs(residual));
      const nx = (a.position.x - b.position.x) / length;
      const ny = (a.position.y - b.position.y) / length;
      const wa = a.fixed ? 0 : 1 / a.mass;
      const wb = b.fixed ? 0 : 1 / b.mass;
      const sum = wa + wb;
      if (!sum) continue;
      const lambda = -residual / (sum + 1 / (member.stiffness * dt * dt));
      if (!a.fixed) { a.position.x += lambda * wa * nx; a.position.y += lambda * wa * ny; }
      if (!b.fixed) { b.position.x += lambda * wb * -nx; b.position.y += lambda * wb * -ny; }
    }

    for (const wheel of next.wheels) {
      const anchor = chassisPoint(next, wheel.localOffset);
      const dx = wheel.position.x - anchor.x;
      const dy = wheel.position.y - anchor.y;
      const length = Math.max(1e-6, Math.hypot(dx, dy));
      const residual = length - wheel.suspensionRest;
      maxResidual = Math.max(maxResidual, Math.abs(residual));
      const nx = dx / length;
      const ny = dy / length;
      const force = wheel.suspensionStiffness * (wheel.suspensionRest - length) - wheel.suspensionDamping * ((wheel.velocity.x - next.chassis.velocity.x) * nx + (wheel.velocity.y - next.chassis.velocity.y) * ny);
      wheel.position.x -= nx * residual * 0.5;
      wheel.position.y -= ny * residual * 0.5;
      wheel.velocity.x += (-nx * force) * dt / wheel.mass;
      wheel.velocity.y += (-ny * force) * dt / wheel.mass;
      next.chassis.velocity.x -= ( -nx * force) * dt / next.chassis.mass;
      next.chassis.velocity.y -= ( -ny * force) * dt / next.chassis.mass;
      const r = { x: anchor.x - next.chassis.position.x, y: anchor.y - next.chassis.position.y };
      next.chassis.angularVelocity += (r.x * (-ny * force) - r.y * (-nx * force)) * dt / next.chassis.inertia;
    }

    for (const wheel of next.wheels) {
      const hit = deckSegmentAndHeight(next, wheel.position.x);
      wheel.grounded = hit !== undefined && wheel.position.y + wheel.radius >= hit.height;
      if (!wheel.grounded || !hit) continue;
      const target = hit.height - wheel.radius;
      const penetration = wheel.position.y - target;
      maxResidual = Math.max(maxResidual, Math.abs(penetration));
      const byId = new Map(next.joints.map((joint) => [joint.id, joint]));
      const a = byId.get(hit.segment.a)!;
      const b = byId.get(hit.segment.b)!;
      const span = b.position.x - a.position.x;
      const t = hit.t;
      const invA = a.fixed ? 0 : (1 - t) ** 2 / a.mass;
      const invB = b.fixed ? 0 : t ** 2 / b.mass;
      const invWheel = 1 / wheel.mass;
      const denom = invWheel + invA + invB;
      if (denom > 0 && penetration > 0) {
        const n = { x: 0, y: -1 };
        const rv = wheel.velocity.y - ((a.fixed ? 0 : a.velocity.y) * (1 - t) + (b.fixed ? 0 : b.velocity.y) * t);
        const relNormal = rv * n.y;
        const j = relNormal < 0 ? -(1.05) * relNormal / denom : 0;
        wheel.velocity.x += n.x * j / wheel.mass;
        wheel.velocity.y += n.y * j / wheel.mass;
        if (!a.fixed) a.velocity.y -= n.y * j * (1 - t) / a.mass;
        if (!b.fixed) b.velocity.y -= n.y * j * t / b.mass;
        next.chassis.velocity.y -= n.y * j * 0.5 / next.chassis.mass;
        const r = { x: wheel.position.x - next.chassis.position.x, y: wheel.position.y - next.chassis.position.y };
        next.chassis.angularVelocity += (r.x * (n.y * j * 0.5) - r.y * (n.x * j * 0.5)) / next.chassis.inertia;

        const tangent = { x: 1, y: 0 };
        const rvT = wheel.velocity.x - ((a.fixed ? 0 : a.velocity.x) * (1 - t) + (b.fixed ? 0 : b.velocity.x) * t);
        const invT = invWheel + invA + invB;
        const jt = invT > 0 ? Math.max(-next.friction * j, Math.min(next.friction * j, -rvT / invT)) : 0;
        wheel.velocity.x += jt / wheel.mass;
        if (!a.fixed) a.velocity.x -= jt * (1 - t) / a.mass;
        if (!b.fixed) b.velocity.x -= jt * t / b.mass;
      }
    }
  }

  for (const joint of next.joints) {
    if (joint.fixed) { joint.velocity = { x: 0, y: 0 }; continue; }
    joint.position.x += joint.velocity.x * dt;
    joint.position.y += joint.velocity.y * dt;
  }
  next.chassis.position.x += next.chassis.velocity.x * dt;
  next.chassis.position.y += next.chassis.velocity.y * dt;
  next.chassis.angle += next.chassis.angularVelocity * dt;
  for (const wheel of next.wheels) {
    wheel.position.x += wheel.velocity.x * dt;
    wheel.position.y += wheel.velocity.y * dt;
  }
  for (const member of next.members) {
    if (member.snapped) continue;
    const a = byId.get(member.a)!;
    const b = byId.get(member.b)!;
    const length = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    const stress = Math.abs(length - member.restLength) * member.stiffness;
    if (member.strength !== undefined && stress > member.strength) {
      member.snapped = true;
      next.failure = "member-fractured";
    }
  }
  next.tick += 1;
  next.time += dt;
  validateHybridState(next);
  const converged = maxResidual < 1e-2;
  return { state: next, diagnostics: { maxResidual, iterations: next.solverIterations, contacts: next.wheels.filter((wheel) => wheel.grounded).length, converged } };
}
