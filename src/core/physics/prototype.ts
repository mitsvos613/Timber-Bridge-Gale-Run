export const PROTOTYPE_FIXED_TIMESTEP_SECONDS = 1 / 120;

export interface PrototypeVec2 {
  x: number;
  y: number;
}

export interface PrototypeJoint {
  id: number;
  position: PrototypeVec2;
  velocity: PrototypeVec2;
  fixed: boolean;
  mass: number;
  reaction: PrototypeVec2;
}

export interface PrototypeMember {
  id: number;
  a: number;
  b: number;
  restLength: number;
  stiffness: number;
  damping: number;
  tensionLimit: number;
  compressionLimit: number;
  damage: number;
  stress: number;
  snapped: boolean;
}

export interface PrototypeAppliedLoad {
  jointId: number;
  force: PrototypeVec2;
}

export interface PrototypeState {
  joints: PrototypeJoint[];
  members: PrototypeMember[];
  loads: PrototypeAppliedLoad[];
  gravity: PrototypeVec2;
  solverIterations: number;
  time: number;
  tick: number;
  seed: number;
  failure: "none" | "member-snapped";
}

export interface PrototypeStepEvent {
  type: "member-snapped";
  memberId: number;
}

export interface PrototypeStepResult {
  state: PrototypeState;
  events: PrototypeStepEvent[];
}

export function createPrototypeState(): PrototypeState {
  return {
    joints: [
      { id: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 100, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: false, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [
      { id: 1, a: 1, b: 3, restLength: Math.sqrt(50 * 50 + 20 * 20), stiffness: 90, damping: 8, tensionLimit: 1000, compressionLimit: 1000, damage: 0, stress: 0, snapped: false },
      { id: 2, a: 3, b: 2, restLength: Math.sqrt(50 * 50 + 20 * 20), stiffness: 90, damping: 8, tensionLimit: 1000, compressionLimit: 1000, damage: 0, stress: 0, snapped: false },
    ],
    loads: [{ jointId: 3, force: { x: 0, y: -12 } }],
    gravity: { x: 0, y: 9.81 },
    solverIterations: 8,
    time: 0,
    tick: 0,
    seed: 12345,
    failure: "none",
  };
}

export function validateFixedTimestep(dtSeconds: number): void {
  if (!Number.isFinite(dtSeconds) || Math.abs(dtSeconds - PROTOTYPE_FIXED_TIMESTEP_SECONDS) > 1e-12) {
    throw new RangeError(`Prototype timestep must be exactly ${PROTOTYPE_FIXED_TIMESTEP_SECONDS}s (120 Hz)`);
  }
}

export function clonePrototypeState(state: PrototypeState): PrototypeState {
  return JSON.parse(JSON.stringify(state)) as PrototypeState;
}

export function serialisePrototypeState(state: PrototypeState): string {
  return JSON.stringify(state);
}

export function restorePrototypeState(serialised: string): PrototypeState {
  const state = JSON.parse(serialised) as PrototypeState;
  validatePrototypeState(state);
  return state;
}

export function validatePrototypeState(state: PrototypeState): void {
  if (!Number.isFinite(state.time) || !Number.isInteger(state.tick) || state.tick < 0) throw new Error("Invalid prototype simulation time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid prototype seed");
  const ids = new Set<number>();
  for (const joint of state.joints) {
    if (ids.has(joint.id)) throw new Error(`Duplicate joint id ${joint.id}`);
    ids.add(joint.id);
    if (![joint.position.x, joint.position.y, joint.velocity.x, joint.velocity.y].every(Number.isFinite)) throw new Error(`Non-finite joint ${joint.id}`);
  }
  for (const member of state.members) {
    if (!ids.has(member.a) || !ids.has(member.b)) throw new Error(`Member ${member.id} references missing joint`);
  }
}

export function stepPrototype(state: PrototypeState, dtSeconds = PROTOTYPE_FIXED_TIMESTEP_SECONDS): PrototypeStepResult {
  validateFixedTimestep(dtSeconds);
  validatePrototypeState(state);
  if (!Number.isInteger(state.solverIterations) || state.solverIterations < 1 || state.solverIterations > 64) {
    throw new Error("solverIterations must be an integer from 1 to 64");
  }
  const next = clonePrototypeState(state);
  const byId = new Map(next.joints.map((joint) => [joint.id, joint]));
  const previousPosition = new Map(next.joints.map((joint) => [joint.id, { ...joint.position }]));

  for (const joint of next.joints) {
    if (joint.fixed) continue;
    const acceleration = {
      x: next.gravity.x + (next.loads.filter((load) => load.jointId === joint.id).reduce((sum, load) => sum + load.force.x, 0)) / joint.mass,
      y: next.gravity.y + (next.loads.filter((load) => load.jointId === joint.id).reduce((sum, load) => sum + load.force.y, 0)) / joint.mass,
    };
    joint.position.x += joint.velocity.x * dtSeconds + acceleration.x * dtSeconds * dtSeconds;
    joint.position.y += joint.velocity.y * dtSeconds + acceleration.y * dtSeconds * dtSeconds;
  }

  for (let iteration = 0; iteration < next.solverIterations; iteration++) {
    for (const member of next.members) {
      if (member.snapped) continue;
      const a = byId.get(member.a)!;
      const b = byId.get(member.b)!;
      const dx = b.position.x - a.position.x;
      const dy = b.position.y - a.position.y;
      const distance = Math.max(1e-6, Math.hypot(dx, dy));
      const nx = (a.position.x - b.position.x) / distance;
      const ny = (a.position.y - b.position.y) / distance;
      const inverseA = a.fixed ? 0 : 1 / Math.max(1e-6, a.mass);
      const inverseB = b.fixed ? 0 : 1 / Math.max(1e-6, b.mass);
      const inverseSum = inverseA + inverseB;
      if (inverseSum === 0) continue;
      const correction = (distance - member.restLength);
      const compliance = 1 / Math.max(1e-6, member.stiffness);
      const lambda = -correction / (inverseSum + compliance / (dtSeconds * dtSeconds));
      if (!a.fixed) {
        a.position.x += lambda * inverseA * nx;
        a.position.y += lambda * inverseA * ny;
      }
      if (!b.fixed) {
        b.position.x += lambda * inverseB * (-nx);
        b.position.y += lambda * inverseB * (-ny);
      }
    }
  }

  for (const joint of next.joints) {
    if (joint.fixed) {
      const original = previousPosition.get(joint.id)!;
      joint.position.x = original.x;
      joint.position.y = original.y;
      joint.velocity.x = 0;
      joint.velocity.y = 0;
      continue;
    }
    const previous = previousPosition.get(joint.id)!;
    joint.velocity.x = (joint.position.x - previous.x) * 0.995 / dtSeconds;
    joint.velocity.y = (joint.position.y - previous.y) * 0.995 / dtSeconds;
  }

  const events: PrototypeStepEvent[] = [];
  for (const member of next.members) {
    if (member.snapped) continue;
    const a = byId.get(member.a)!;
    const b = byId.get(member.b)!;
    const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    const extension = distance - member.restLength;
    member.stress = Math.abs(extension) * member.stiffness;
    if (extension > 0 && member.stress > member.tensionLimit || extension < 0 && member.stress > member.compressionLimit) {
      member.damage = 1;
      member.snapped = true;
      events.push({ type: "member-snapped", memberId: member.id });
      next.failure = "member-snapped";
    }
  }
  next.tick += 1;
  next.time += dtSeconds;
  validatePrototypeState(next);
  return { state: next, events };
}
