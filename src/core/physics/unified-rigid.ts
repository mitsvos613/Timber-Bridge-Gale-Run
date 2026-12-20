export const RIGID_FIXED_DT = 1 / 120;
export interface RigidVec2 { x: number; y: number }
export interface RigidJoint { id: number; position: RigidVec2; velocity: RigidVec2; mass: number; fixed: boolean }
export interface RigidMember { id: number; a: number; b: number; restLength: number; stiffness: number; tensionLimit: number; compressionLimit: number; damage: number; stress: number; snapped: boolean }
export interface RigidChassis { position: RigidVec2; velocity: RigidVec2; mass: number; inertia: number; angle: number; angularVelocity: number }
export interface RigidWheel { id: number; localOffset: RigidVec2; position: RigidVec2; velocity: RigidVec2; mass: number; inertia: number; radius: number; suspensionRest: number; suspensionStiffness: number; suspensionDamping: number; grounded: boolean }
export interface RigidDeckSegment { x0: number; x1: number; y0: number; y1: number }
export interface RigidState {
  joints: RigidJoint[];
  members: RigidMember[];
  chassis: RigidChassis;
  wheels: [RigidWheel, RigidWheel];
  deck: RigidDeckSegment[];
  gravity: RigidVec2;
  throttle: number;
  brake: number;
  solverIterations: number;
  tick: number;
  time: number;
  seed: number;
  failure: "none" | "member-fractured";
}
export interface RigidDiagnostics { maxResidual: number; iterations: number; converged: boolean }
export interface RigidEvent { type: "member-fractured"; memberId: number }
export interface RigidStepResult { state: RigidState; events: RigidEvent[]; diagnostics: RigidDiagnostics }

const finite = (v: RigidVec2) => Number.isFinite(v.x) && Number.isFinite(v.y);
export function validateRigidState(state: RigidState): void {
  if (!Number.isInteger(state.tick) || state.tick < 0 || !Number.isFinite(state.time)) throw new Error("Invalid rigid time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid rigid seed");
  if (!Number.isInteger(state.solverIterations) || state.solverIterations < 1 || state.solverIterations > 64) throw new Error("solverIterations must be 1-64");
  if (state.chassis.mass <= 0 || state.chassis.inertia <= 0) throw new Error("Invalid rigid chassis mass/inertia");
  if (!finite(state.chassis.position) || !finite(state.chassis.velocity)) throw new Error("Invalid rigid chassis");
  for (const joint of state.joints) if (joint.mass <= 0 || !finite(joint.position) || !finite(joint.velocity)) throw new Error(`Invalid rigid joint ${joint.id}`);
  for (const wheel of state.wheels) if (wheel.mass <= 0 || wheel.inertia <= 0 || !finite(wheel.position) || !finite(wheel.velocity)) throw new Error(`Invalid rigid wheel ${wheel.id}`);
}
export function cloneRigidState(state: RigidState): RigidState { return JSON.parse(JSON.stringify(state)) as RigidState; }
export function serializeRigidState(state: RigidState): string { validateRigidState(state); return JSON.stringify(state); }
export function restoreRigidState(serialized: string): RigidState { const state = JSON.parse(serialized) as RigidState; validateRigidState(state); return state; }

export function createRigidState(): RigidState {
  const joints: RigidJoint[] = [
    { id: 1, position: { x: -50, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: true },
    { id: 2, position: { x: 0, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: false },
    { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: true },
  ];
  return {
    joints,
    members: [
      { id: 1, a: 1, b: 2, restLength: 50, stiffness: 90, tensionLimit: 1000, compressionLimit: 1000, damage: 0, stress: 0, snapped: false },
      { id: 2, a: 2, b: 3, restLength: 50, stiffness: 90, tensionLimit: 1000, compressionLimit: 1000, damage: 0, stress: 0, snapped: false },
    ],
    chassis: { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, mass: 10, inertia: 700, angle: 0, angularVelocity: 0 },
    wheels: [
      { id: 1, localOffset: { x: -20, y: 14 }, position: { x: -20, y: 14 }, velocity: { x: 0, y: 0 }, mass: 1, inertia: 1, radius: 7, suspensionRest: 14, suspensionStiffness: 100, suspensionDamping: 18, grounded: false },
      { id: 2, localOffset: { x: 20, y: 14 }, position: { x: 20, y: 14 }, velocity: { x: 0, y: 0 }, mass: 1, inertia: 1, radius: 7, suspensionRest: 14, suspensionStiffness: 100, suspensionDamping: 18, grounded: false },
    ],
    deck: [{ x0: -50, x1: 0, y0: 20, y1: 20 }, { x0: 0, x1: 50, y0: 20, y1: 20 }],
    gravity: { x: 0, y: 9.81 }, throttle: 0, brake: 0, solverIterations: 12, tick: 0, time: 0, seed: 12345, failure: "none",
  };
}

export function chassisPoint(state: RigidState, local: RigidVec2): RigidVec2 {
  const cos = Math.cos(state.chassis.angle);
  const sin = Math.sin(state.chassis.angle);
  return { x: state.chassis.position.x + local.x * cos - local.y * sin, y: state.chassis.position.y + local.x * sin + local.y * cos };
}

function deckHeight(state: RigidState, x: number): number | undefined {
  for (const segment of state.deck) {
    if (x >= Math.min(segment.x0, segment.x1) - 1e-6 && x <= Math.max(segment.x0, segment.x1) + 1e-6) {
      const span = segment.x1 - segment.x0;
      if (Math.abs(span) < 1e-6) return segment.y0;
      const t = (x - segment.x0) / span;
      return segment.y0 + (segment.y1 - segment.y0) * t;
    }
  }
  return undefined;
}

export function stepRigidUnified(state: RigidState, dt = RIGID_FIXED_DT): RigidStepResult {
  if (!Number.isFinite(dt) || Math.abs(dt - RIGID_FIXED_DT) > 1e-12) throw new RangeError("Rigid unified timestep must be exactly 1/120 s");
  validateRigidState(state);
  const next = cloneRigidState(state);
  const jointById = new Map(next.joints.map((joint) => [joint.id, joint]));
  const previousJoint = new Map(next.joints.map((joint) => [joint.id, { ...joint.position }]));

  for (const joint of next.joints) {
    if (joint.fixed) continue;
    joint.position.x += joint.velocity.x * dt + next.gravity.x * dt * dt;
    joint.position.y += joint.velocity.y * dt + next.gravity.y * dt * dt;
  }
  next.chassis.position.x += next.chassis.velocity.x * dt + next.gravity.x * dt * dt;
  next.chassis.position.y += next.chassis.velocity.y * dt + next.gravity.y * dt * dt;
  const drive = (next.throttle - next.brake) * 35;
  next.chassis.velocity.x += drive * dt / next.chassis.mass;
  for (const wheel of next.wheels) {
    wheel.position.x += wheel.velocity.x * dt;
    wheel.position.y += wheel.velocity.y * dt + next.gravity.y * dt * dt;
  }

  let maxResidual = 0;
  for (let iteration = 0; iteration < next.solverIterations; iteration++) {
    for (const member of next.members) {
      if (member.snapped) continue;
      const a = jointById.get(member.a)!;
      const b = jointById.get(member.b)!;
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
      const r = { x: anchor.x - next.chassis.position.x, y: anchor.y - next.chassis.position.y };
      const cross = r.x * ny - r.y * nx;
      const inverseChassis = 1 / next.chassis.mass + cross * cross / next.chassis.inertia;
      const inverseWheel = 1 / wheel.mass;
      const lambda = -residual / (inverseChassis + inverseWheel + 1 / (wheel.suspensionStiffness * dt * dt));
      next.chassis.position.x += lambda * (1 / next.chassis.mass) * nx;
      next.chassis.position.y += lambda * (1 / next.chassis.mass) * ny;
      next.chassis.angularVelocity += lambda * cross / next.chassis.inertia;
      next.chassis.angle += next.chassis.angularVelocity * dt;
      wheel.position.x += lambda * inverseWheel * -nx;
      wheel.position.y += lambda * inverseWheel * -ny;
    }

    for (const wheel of next.wheels) {
      const surface = deckHeight(next, wheel.position.x);
      wheel.grounded = surface !== undefined && wheel.position.y + wheel.radius >= surface;
      if (!wheel.grounded || surface === undefined) continue;
      const target = surface - wheel.radius;
      const correction = target - wheel.position.y;
      maxResidual = Math.max(maxResidual, Math.abs(correction));
      wheel.position.y = target;

      const segment = next.deck.find((item) => wheel.position.x >= Math.min(item.x0, item.x1) - 1e-6 && wheel.position.x <= Math.max(item.x0, item.x1) + 1e-6);
      if (!segment) continue;
      const span = segment.x1 - segment.x0;
      const t = Math.abs(span) < 1e-6 ? 0 : Math.max(0, Math.min(1, (wheel.position.x - segment.x0) / span));
      const left = next.joints.find((joint) => joint.position.x <= segment.x0 + 1e-3);
      const right = next.joints.find((joint) => joint.position.x >= segment.x1 - 1e-3);
      if (left && !left.fixed) left.position.y += correction * (1 - t);
      if (right && !right.fixed) right.position.y += correction * t;
    }
  }

  for (const joint of next.joints) {
    if (joint.fixed) {
      const old = previousJoint.get(joint.id)!;
      joint.position = { ...old };
      joint.velocity = { x: 0, y: 0 };
    } else {
      const old = previousJoint.get(joint.id)!;
      joint.velocity = { x: (joint.position.x - old.x) * 0.995 / dt, y: (joint.position.y - old.y) * 0.995 / dt };
    }
  }
  const events: RigidEvent[] = [];
  for (const member of next.members) {
    if (member.snapped) continue;
    const a = jointById.get(member.a)!;
    const b = jointById.get(member.b)!;
    const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    const extension = distance - member.restLength;
    member.stress = Math.abs(extension) * member.stiffness;
    if ((extension > 0 && member.stress > member.tensionLimit) || (extension < 0 && member.stress > member.compressionLimit)) {
      member.damage = 1;
      member.snapped = true;
      next.failure = "member-fractured";
      events.push({ type: "member-fractured", memberId: member.id });
    }
  }
  for (const wheel of next.wheels) wheel.velocity = { x: wheel.velocity.x, y: wheel.velocity.y };
  next.tick += 1;
  next.time += dt;
  validateRigidState(next);
  const converged = maxResidual < 1e-2;
  return { state: next, events, diagnostics: { maxResidual, iterations: next.solverIterations, converged } };
}
