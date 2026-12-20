export const UNIFIED_FIXED_DT = 1 / 120;

export interface UnifiedVec2 { x: number; y: number }
export interface UnifiedJoint { id: number; position: UnifiedVec2; velocity: UnifiedVec2; mass: number; fixed: boolean }
export interface UnifiedMember { id: number; a: number; b: number; restLength: number; stiffness: number; tensionLimit: number; compressionLimit: number; damage: number; stress: number; snapped: boolean }
export interface UnifiedChassis { position: UnifiedVec2; velocity: UnifiedVec2; mass: number; inertia: number; angle: number; angularVelocity: number }
export interface UnifiedWheel { id: number; position: UnifiedVec2; velocity: UnifiedVec2; mass: number; radius: number; grounded: boolean }
export interface UnifiedDeckSegment { x0: number; x1: number; y0: number; y1: number }
export interface UnifiedState {
  joints: UnifiedJoint[];
  members: UnifiedMember[];
  chassis: UnifiedChassis;
  wheels: [UnifiedWheel, UnifiedWheel];
  deck: UnifiedDeckSegment[];
  gravity: UnifiedVec2;
  throttle: number;
  brake: number;
  solverIterations: number;
  tick: number;
  time: number;
  seed: number;
  failure: "none" | "member-fractured";
}
export interface UnifiedDiagnostics { maxResidual: number; iterations: number; converged: boolean }
export interface UnifiedEvent { type: "member-fractured"; memberId: number }
export interface UnifiedStepResult { state: UnifiedState; events: UnifiedEvent[]; diagnostics: UnifiedDiagnostics }

const finite = (v: UnifiedVec2) => Number.isFinite(v.x) && Number.isFinite(v.y);

export function validateUnifiedState(state: UnifiedState): void {
  if (!Number.isFinite(state.time) || !Number.isInteger(state.tick) || state.tick < 0) throw new Error("Invalid unified time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid unified seed");
  if (!Number.isInteger(state.solverIterations) || state.solverIterations < 1 || state.solverIterations > 64) throw new Error("solverIterations must be 1-64");
  if (state.chassis.mass <= 0 || state.chassis.inertia <= 0) throw new Error("Invalid chassis mass/inertia");
  if (!finite(state.chassis.position) || !finite(state.chassis.velocity)) throw new Error("Invalid chassis state");
  for (const joint of state.joints) {
    if (joint.mass <= 0 || !finite(joint.position) || !finite(joint.velocity)) throw new Error(`Invalid joint ${joint.id}`);
  }
  for (const wheel of state.wheels) {
    if (wheel.mass <= 0 || !finite(wheel.position) || !finite(wheel.velocity)) throw new Error(`Invalid wheel ${wheel.id}`);
  }
}

export function cloneUnifiedState(state: UnifiedState): UnifiedState { return JSON.parse(JSON.stringify(state)) as UnifiedState; }
export function serializeUnifiedState(state: UnifiedState): string { validateUnifiedState(state); return JSON.stringify(state); }
export function restoreUnifiedState(serialized: string): UnifiedState { const state = JSON.parse(serialized) as UnifiedState; validateUnifiedState(state); return state; }

export function createUnifiedState(): UnifiedState {
  const joints: UnifiedJoint[] = [
    { id: 1, position: { x: -50, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: true },
    { id: 2, position: { x: 0, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: false },
    { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: true },
  ];
  const members: UnifiedMember[] = [
    { id: 1, a: 1, b: 2, restLength: 50, stiffness: 90, tensionLimit: 1000, compressionLimit: 1000, damage: 0, stress: 0, snapped: false },
    { id: 2, a: 2, b: 3, restLength: 50, stiffness: 90, tensionLimit: 1000, compressionLimit: 1000, damage: 0, stress: 0, snapped: false },
  ];
  return {
    joints, members,
    chassis: { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, mass: 10, inertia: 700, angle: 0, angularVelocity: 0 },
    wheels: [
      { id: 1, position: { x: -20, y: 14 }, velocity: { x: 0, y: 0 }, mass: 1, radius: 7, grounded: true },
      { id: 2, position: { x: 20, y: 14 }, velocity: { x: 0, y: 0 }, mass: 1, radius: 7, grounded: true },
    ],
    deck: [{ x0: -50, x1: 0, y0: 20, y1: 20 }, { x0: 0, x1: 50, y0: 20, y1: 20 }],
    gravity: { x: 0, y: 9.81 }, throttle: 0, brake: 0, solverIterations: 12, tick: 0, time: 0, seed: 12345, failure: "none",
  };
}

function deckHeight(state: UnifiedState, x: number): number | undefined {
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

function projectDistance(a: UnifiedJoint, b: UnifiedJoint, rest: number, stiffness: number, dt: number): number {
  const dx = b.position.x - a.position.x;
  const dy = b.position.y - a.position.y;
  const distance = Math.max(1e-6, Math.hypot(dx, dy));
  const residual = distance - rest;
  const nx = (a.position.x - b.position.x) / distance;
  const ny = (a.position.y - b.position.y) / distance;
  const wa = a.fixed ? 0 : 1 / a.mass;
  const wb = b.fixed ? 0 : 1 / b.mass;
  const sum = wa + wb;
  if (sum === 0) return Math.abs(residual);
  const lambda = -residual / (sum + 1 / (Math.max(1e-6, stiffness) * dt * dt));
  if (!a.fixed) { a.position.x += lambda * wa * nx; a.position.y += lambda * wa * ny; }
  if (!b.fixed) { b.position.x += lambda * wb * -nx; b.position.y += lambda * wb * -ny; }
  return Math.abs(residual);
}

export function stepUnified(state: UnifiedState, dt = UNIFIED_FIXED_DT): UnifiedStepResult {
  if (!Number.isFinite(dt) || Math.abs(dt - UNIFIED_FIXED_DT) > 1e-12) throw new RangeError("Unified timestep must be exactly 1/120 s");
  validateUnifiedState(state);
  const next = cloneUnifiedState(state);
  const jointById = new Map(next.joints.map((joint) => [joint.id, joint]));
  const previous = new Map(next.joints.map((joint) => [joint.id, { ...joint.position }]));
  const wheelPrevious = next.wheels.map((wheel) => ({ ...wheel.position }));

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
    wheel.velocity.x += drive * dt / wheel.mass;
  }

  let maxResidual = 0;
  for (let iteration = 0; iteration < next.solverIterations; iteration++) {
    for (const member of next.members) {
      if (member.snapped) continue;
      maxResidual = Math.max(maxResidual, projectDistance(jointById.get(member.a)!, jointById.get(member.b)!, member.restLength, member.stiffness, dt));
    }

    const cos = Math.cos(next.chassis.angle);
    const sin = Math.sin(next.chassis.angle);
    const offsets = [{ x: -20, y: 14 }, { x: 20, y: 14 }];
    for (let i = 0; i < next.wheels.length; i++) {
      const wheel = next.wheels[i]!;
      const anchor = { x: next.chassis.position.x + offsets[i]!.x * cos - offsets[i]!.y * sin, y: next.chassis.position.y + offsets[i]!.x * sin + offsets[i]!.y * cos };
      const dx = wheel.position.x - anchor.x;
      const dy = wheel.position.y - anchor.y;
      const length = Math.max(1e-6, Math.hypot(dx, dy));
      const rest = 24.413;
      const residual = length - rest;
      maxResidual = Math.max(maxResidual, Math.abs(residual));
      const nx = dx / length;
      const ny = dy / length;
      const wc = 1 / next.chassis.mass;
      const ww = 1 / wheel.mass;
      const sum = wc + ww;
      const lambda = -residual / (sum + 1 / (100 * dt * dt));
      next.chassis.position.x += lambda * wc * nx;
      next.chassis.position.y += lambda * wc * ny;
      wheel.position.x += lambda * ww * -nx;
      wheel.position.y += lambda * ww * -ny;
    }

    for (let i = 0; i < next.wheels.length; i++) {
      const wheel = next.wheels[i]!;
      const surface = deckHeight(next, wheel.position.x);
      if (surface === undefined) {
        wheel.grounded = false;
        continue;
      }
      const target = surface - wheel.radius;
      const overlap = wheel.position.y - target;
      if (overlap > -1e-3) {
        wheel.grounded = true;
        const correction = target - wheel.position.y;
        maxResidual = Math.max(maxResidual, Math.abs(overlap));
        wheel.position.y = target;

        const candidates = next.deck.filter((segment) => wheel.position.x >= Math.min(segment.x0, segment.x1) - 1e-6 && wheel.position.x <= Math.max(segment.x0, segment.x1) + 1e-6);
        const segment = candidates[0];
        if (segment) {
          const span = segment.x1 - segment.x0;
          const t = Math.abs(span) < 1e-6 ? 0 : Math.max(0, Math.min(1, (wheel.position.x - segment.x0) / span));
          const leftJoint = next.joints.find((joint) => joint.position.x <= segment.x0 + 1e-3 && joint.fixed) ?? next.joints.find((joint) => joint.position.x <= segment.x0 + 1e-3);
          const rightJoint = next.joints.find((joint) => joint.position.x >= segment.x1 - 1e-3);
          if (leftJoint && rightJoint) {
            if (!leftJoint.fixed) leftJoint.position.y -= correction * (1 - t) * 0.5;
            if (!rightJoint.fixed) rightJoint.position.y -= correction * t * 0.5;
          }
        }
      } else {
        wheel.grounded = false;
      }
    }
  }

  for (const joint of next.joints) {
    if (joint.fixed) {
      const old = previous.get(joint.id)!;
      joint.position = { ...old };
      joint.velocity = { x: 0, y: 0 };
    } else {
      const old = previous.get(joint.id)!;
      joint.velocity = { x: (joint.position.x - old.x) * 0.995 / dt, y: (joint.position.y - old.y) * 0.995 / dt };
    }
  }
  const events: UnifiedEvent[] = [];
  for (const member of next.members) {
    if (member.snapped) continue;
    const a = jointById.get(member.a)!;
    const b = jointById.get(member.b)!;
    const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    const extension = distance - member.restLength;
    member.stress = Math.abs(extension) * member.stiffness;
    if (extension > 0 && member.stress > member.tensionLimit || extension < 0 && member.stress > member.compressionLimit) {
      member.damage = 1;
      member.snapped = true;
      next.failure = "member-fractured";
      events.push({ type: "member-fractured", memberId: member.id });
    }
  }
  for (let i = 0; i < next.wheels.length; i++) {
    const wheel = next.wheels[i]!;
    const old = wheelPrevious[i]!;
    wheel.velocity = { x: (wheel.position.x - old.x) * 0.995 / dt, y: (wheel.position.y - old.y) * 0.995 / dt };
  }
  next.chassis.velocity = { x: next.chassis.velocity.x, y: next.chassis.velocity.y };
  next.chassis.angle += next.chassis.angularVelocity * dt;
  next.tick += 1;
  next.time += dt;
  validateUnifiedState(next);
  const converged = maxResidual < 1e-2;
  return { state: next, events, diagnostics: { maxResidual, iterations: next.solverIterations, converged } };
}
