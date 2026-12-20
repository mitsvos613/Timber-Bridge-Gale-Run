export const DEMO_FIXED_DT = 1 / 120;
export interface DemoVec2 { x: number; y: number }
export interface DemoJoint { id: number; position: DemoVec2; velocity: DemoVec2; mass: number; fixed: boolean }
export interface DemoMember { id: number; a: number; b: number; restLength: number; stiffness: number; strength: number; snapped: boolean }
export interface DemoWheel { id: number; localOffset: number; position: DemoVec2; velocity: DemoVec2; mass: number; inertia: number; radius: number; suspensionRest: number; suspensionStiffness: number; suspensionDamping: number; grounded: boolean }
export interface DemoChassis { position: DemoVec2; velocity: DemoVec2; mass: number; inertia: number; angle: number; angularVelocity: number }
export interface DemoState {
  joints: DemoJoint[];
  members: DemoMember[];
  chassis: DemoChassis;
  wheels: [DemoWheel, DemoWheel];
  gravity: DemoVec2;
  throttle: number;
  brake: number;
  friction: number;
  time: number;
  tick: number;
  seed: number;
  failure: "none" | "member-fractured";
}
export interface DemoDiagnostics { contacts: number; snapped: number; maxSpeed: number; finite: boolean }
export interface DemoStepResult { state: DemoState; diagnostics: DemoDiagnostics }

const finiteVec = (v: DemoVec2) => Number.isFinite(v.x) && Number.isFinite(v.y);

export function validateDemoState(state: DemoState): void {
  if (!Number.isFinite(state.time) || !Number.isInteger(state.tick) || state.tick < 0) throw new Error("Invalid demo time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid demo seed");
  if (state.chassis.mass <= 0 || state.chassis.inertia <= 0 || !finiteVec(state.chassis.position) || !finiteVec(state.chassis.velocity)) throw new Error("Invalid demo chassis");
  for (const joint of state.joints) if (joint.mass <= 0 || !finiteVec(joint.position) || !finiteVec(joint.velocity)) throw new Error(`Invalid demo joint ${joint.id}`);
  for (const wheel of state.wheels) if (wheel.mass <= 0 || !finiteVec(wheel.position) || !finiteVec(wheel.velocity)) throw new Error(`Invalid demo wheel ${wheel.id}`);
}

export function createBridgeDemoState(): DemoState {
  const xs = [-50, -25, 0, 25, 50];
  const joints = xs.map((x, i): DemoJoint => ({ id: i + 1, position: { x, y: 20 }, velocity: { x: 0, y: 0 }, mass: 1, fixed: i === 0 || i === xs.length - 1 }));
  const members: DemoMember[] = [];
  for (let i = 0; i < joints.length - 1; i++) {
    members.push({ id: i + 1, a: joints[i]!.id, b: joints[i + 1]!.id, restLength: 25, stiffness: 90, strength: i === 2 ? 260 : 1000, snapped: false });
  }
  return {
    joints, members,
    chassis: { position: { x: -20, y: 0 }, velocity: { x: 0, y: 0 }, mass: 10, inertia: 700, angle: 0, angularVelocity: 0 },
    wheels: [
      { id: 1, localOffset: -20, position: { x: -40, y: 13 }, velocity: { x: 0, y: 0 }, mass: 1, inertia: 1, radius: 7, suspensionRest: 1, suspensionStiffness: 80, suspensionDamping: 12, grounded: false },
      { id: 2, localOffset: 20, position: { x: 0, y: 13 }, velocity: { x: 0, y: 0 }, mass: 1, inertia: 1, radius: 7, suspensionRest: 1, suspensionStiffness: 80, suspensionDamping: 12, grounded: false },
    ],
    gravity: { x: 0, y: 9.81 }, throttle: 0, brake: 0, friction: 0.6, time: 0, tick: 0, seed: 12345, failure: "none",
  };
}

export function cloneDemoState(state: DemoState): DemoState { return JSON.parse(JSON.stringify(state)) as DemoState; }
export function serializeDemoState(state: DemoState): string { validateDemoState(state); return JSON.stringify(state); }
export function restoreDemoState(serialized: string): DemoState { const state = JSON.parse(serialized) as DemoState; validateDemoState(state); return state; }

function chassisAnchor(state: DemoState, wheel: DemoWheel): DemoVec2 {
  const cos = Math.cos(state.chassis.angle);
  const sin = Math.sin(state.chassis.angle);
  return { x: state.chassis.position.x + wheel.localOffset * cos, y: state.chassis.position.y + 14 * cos + wheel.localOffset * sin };
}

function deckHeight(state: DemoState, x: number): { y: number; a: number; b: number; t: number } | undefined {
  const byId = new Map(state.joints.map((joint) => [joint.id, joint]));
  for (let i = 0; i < state.members.length; i++) {
    const member = state.members[i]!;
    if (member.snapped) continue;
    const a = byId.get(member.a)!;
    const b = byId.get(member.b)!;
    const low = Math.min(a.position.x, b.position.x);
    const high = Math.max(a.position.x, b.position.x);
    if (x < low - 1e-6 || x > high + 1e-6) continue;
    const span = b.position.x - a.position.x;
    if (Math.abs(span) < 1e-6) return { y: a.position.y, a: a.id, b: b.id, t: 0 };
    const t = Math.max(0, Math.min(1, (x - a.position.x) / span));
    return { y: a.position.y + (b.position.y - a.position.y) * t, a: a.id, b: b.id, t };
  }
  return undefined;
}

export function stepBridgeDemo(state: DemoState, dt = DEMO_FIXED_DT): DemoStepResult {
  if (!Number.isFinite(dt) || Math.abs(dt - DEMO_FIXED_DT) > 1e-12) throw new RangeError("Bridge demo timestep must be exactly 1/120 s");
  validateDemoState(state);
  const next = cloneDemoState(state);
  const byId = new Map(next.joints.map((joint) => [joint.id, joint]));
  const forces = new Map(next.joints.map((joint) => [joint.id, { x: 0, y: joint.fixed ? 0 : joint.mass * next.gravity.y }]));

  for (const member of next.members) {
    if (member.snapped) continue;
    const a = byId.get(member.a)!;
    const b = byId.get(member.b)!;
    const dx = b.position.x - a.position.x;
    const dy = b.position.y - a.position.y;
    const length = Math.max(1e-6, Math.hypot(dx, dy));
    const nx = dx / length;
    const ny = dy / length;
    const relative = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
    const axial = (length - member.restLength) * member.stiffness + relative * 2.4;
    if (!a.fixed) { forces.get(a.id)!.x += nx * axial; forces.get(a.id)!.y += ny * axial; }
    if (!b.fixed) { forces.get(b.id)!.x -= nx * axial; forces.get(b.id)!.y -= ny * axial; }
  }

  for (const joint of next.joints) {
    if (joint.fixed) continue;
    const force = forces.get(joint.id)!;
    joint.velocity.x += force.x / joint.mass * dt;
    joint.velocity.y += force.y / joint.mass * dt;
    joint.position.x += joint.velocity.x * dt;
    joint.position.y += joint.velocity.y * dt;
  }

  const drive = (next.throttle - next.brake) * 35;
  next.chassis.velocity.y += next.gravity.y * dt;
  next.chassis.velocity.x += drive * dt / next.chassis.mass;

  for (const wheel of next.wheels) {
    const anchor = chassisAnchor(next, wheel);
    const dx = wheel.position.x - anchor.x;
    const dy = wheel.position.y - anchor.y;
    const length = Math.max(1e-6, Math.hypot(dx, dy));
    const nx = dx / length;
    const ny = dy / length;
    const anchorVelocity = next.chassis.velocity;
    const relative = (wheel.velocity.x - anchorVelocity.x) * nx + (wheel.velocity.y - anchorVelocity.y) * ny;
    const force = wheel.suspensionStiffness * (length - wheel.suspensionRest) + wheel.suspensionDamping * relative;
    wheel.velocity.x += (-nx * force) * dt / wheel.mass;
    wheel.velocity.y += (-ny * force) * dt / wheel.mass;
    wheel.velocity.x += next.gravity.x * dt;
    wheel.velocity.y += next.gravity.y * dt;

    const hit = deckHeight(next, wheel.position.x);
    wheel.grounded = hit !== undefined && wheel.position.y + wheel.radius >= hit.y;
    if (hit && wheel.grounded) {        let normalForce = 0;      const target = hit.y - wheel.radius;
      const penetration = wheel.position.y - target;
      if (penetration > 0) {
        wheel.position.y = target;
        normalForce = Math.max(0, 220 * penetration - 18 * wheel.velocity.y);
        wheel.velocity.y -= normalForce * dt / wheel.mass;
        const a = byId.get(hit.a)!;
        const b = byId.get(hit.b)!;
        const load = normalForce;
        if (!a.fixed) a.velocity.y += load * (1 - hit.t) * dt / a.mass;
        if (!b.fixed) b.velocity.y += load * hit.t * dt / b.mass;
      }
      const deckPointVelocity = ((byId.get(hit.a)?.velocity.x ?? 0) * (1 - hit.t) + (byId.get(hit.b)?.velocity.x ?? 0) * hit.t);
      const tangentRelative = wheel.velocity.x - deckPointVelocity;
      const friction = Math.max(-next.friction * Math.max(1, normalForce ?? 1), Math.min(next.friction * Math.max(1, normalForce ?? 1), tangentRelative * wheel.mass / dt));
      wheel.velocity.x -= friction * dt / wheel.mass;
    }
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
    if (stress > member.strength) {
      member.snapped = true;
      next.failure = "member-fractured";
    }
  }

  next.tick += 1;
  next.time += dt;
  validateDemoState(next);
  const values = [next.chassis.position.x, next.chassis.position.y, next.chassis.velocity.x, next.chassis.velocity.y, ...next.wheels.flatMap((wheel) => [wheel.position.x, wheel.position.y, wheel.velocity.x, wheel.velocity.y])];
  const maxSpeed = Math.max(...next.wheels.map((wheel) => Math.hypot(wheel.velocity.x, wheel.velocity.y)), Math.hypot(next.chassis.velocity.x, next.chassis.velocity.y));
  return { state: next, diagnostics: { contacts: next.wheels.filter((wheel) => wheel.grounded).length, snapped: next.members.filter((member) => member.snapped).length, maxSpeed, finite: values.every(Number.isFinite) } };
}
