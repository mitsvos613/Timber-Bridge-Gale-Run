import { getStructuralMaterial } from "./materials.ts";
import { angleAt, angleGradient } from "./angle.ts";

export const STRUCTURAL_FIXED_DT = 1 / 120;
export interface Vec2 { x: number; y: number }
export interface EngineJoint { id: number; position: Vec2; velocity: Vec2; fixed: boolean; mass: number; reaction: Vec2 }
export interface EngineMember { id: number; a: number; b: number; materialId: string; restLength: number; damage: number; stress: number; compressionCapacity: number; snapped: boolean }
export interface EngineBendingConstraint { id: number; a: number; b: number; c: number; restAngle: number; stiffness: number }
export interface EngineLoad { jointId: number; force: Vec2 }
export interface EngineState { joints: EngineJoint[]; members: EngineMember[]; bending: EngineBendingConstraint[]; loads: EngineLoad[]; gravity: Vec2; solverIterations: number; time: number; tick: number; seed: number; failure: "none" | "member-fractured" }
export interface EngineDiagnostics { maxDistanceResidual: number; maxAngleResidual: number; maxFiniteBound: number; converged: boolean }
export interface EngineEvent { type: "member-fractured"; memberId: number; reason: "tension" | "compression" }
export interface EngineStepResult { state: EngineState; events: EngineEvent[]; diagnostics: EngineDiagnostics }

const finiteVec = (v: Vec2) => Number.isFinite(v.x) && Number.isFinite(v.y);

export function validateEngineState(state: EngineState): void {
  if (!Number.isFinite(state.time) || !Number.isInteger(state.tick) || state.tick < 0) throw new Error("Invalid simulation time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid seed");
  if (!Number.isInteger(state.solverIterations) || state.solverIterations < 1 || state.solverIterations > 64) throw new Error("solverIterations must be 1-64");
  const ids = new Set<number>();
  for (const joint of state.joints) {
    if (ids.has(joint.id)) throw new Error(`Duplicate joint ${joint.id}`);
    ids.add(joint.id);
    if (!finiteVec(joint.position) || !finiteVec(joint.velocity) || !finiteVec(joint.reaction) || !Number.isFinite(joint.mass) || joint.mass <= 0) throw new Error(`Invalid joint ${joint.id}`);
  }
  for (const member of state.members) {
    if (!ids.has(member.a) || !ids.has(member.b) || member.a === member.b) throw new Error(`Invalid member ${member.id}`);
    if (!Number.isFinite(member.restLength) || member.restLength <= 0) throw new Error(`Invalid rest length ${member.id}`);
  }
}

export function cloneEngineState(state: EngineState): EngineState { return JSON.parse(JSON.stringify(state)) as EngineState; }
export function serializeEngineState(state: EngineState): string { validateEngineState(state); return JSON.stringify(state); }
export function restoreEngineState(serialized: string): EngineState { const state = JSON.parse(serialized) as EngineState; validateEngineState(state); return state; }

function safeguard(state: EngineState): void {
  for (const joint of state.joints) {
    if (!finiteVec(joint.position) || !finiteVec(joint.velocity) || Math.abs(joint.position.x) > 1e7 || Math.abs(joint.position.y) > 1e7) {
      throw new Error("Structural state exceeded numerical safety bounds");
    }
  }
}

export function stepStructural(state: EngineState, dt = STRUCTURAL_FIXED_DT): EngineStepResult {
  if (!Number.isFinite(dt) || Math.abs(dt - STRUCTURAL_FIXED_DT) > 1e-12) throw new RangeError("Structural timestep must be exactly 1/120 s");
  validateEngineState(state);
  const next = cloneEngineState(state);
  const byId = new Map(next.joints.map((joint) => [joint.id, joint]));
  const previous = new Map(next.joints.map((joint) => [joint.id, { ...joint.position }]));
  for (const joint of next.joints) {
    if (joint.fixed) joint.reaction = { x: 0, y: 0 };
    if (joint.fixed) continue;
    const external = next.loads.filter((load) => load.jointId === joint.id).reduce((sum, load) => ({ x: sum.x + load.force.x, y: sum.y + load.force.y }), { x: 0, y: 0 });
    joint.position.x += joint.velocity.x * dt + (next.gravity.x + external.x / joint.mass) * dt * dt;
    joint.position.y += joint.velocity.y * dt + (next.gravity.y + external.y / joint.mass) * dt * dt;
  }

  let maxDistanceResidual = 0;
  let maxAngleResidual = 0;
  for (let iteration = 0; iteration < next.solverIterations; iteration++) {
    for (const member of next.members) {
      if (member.snapped) continue;
      const material = getStructuralMaterial(member.materialId);
      const a = byId.get(member.a)!;
      const b = byId.get(member.b)!;
      const dx = b.position.x - a.position.x;
      const dy = b.position.y - a.position.y;
      const distance = Math.max(1e-6, Math.hypot(dx, dy));
      const residual = distance - member.restLength;
      if (material.compressionStrength === 0 && residual < 0) continue;
      maxDistanceResidual = Math.max(maxDistanceResidual, Math.abs(residual));
      const nx = (a.position.x - b.position.x) / distance;
      const ny = (a.position.y - b.position.y) / distance;
      const inverseA = a.fixed ? 0 : 1 / a.mass;
      const inverseB = b.fixed ? 0 : 1 / b.mass;
      const inverseSum = inverseA + inverseB;
      if (!inverseSum) continue;
      const compliance = 1 / Math.max(1e-6, material.stiffness);
      const lambda = -residual / (inverseSum + compliance / (dt * dt));
      if (!a.fixed) { a.position.x += lambda * inverseA * nx; a.position.y += lambda * inverseA * ny; }
      if (!b.fixed) { b.position.x += lambda * inverseB * -nx; b.position.y += lambda * inverseB * -ny; }
      if (a.fixed) {
        a.reaction.x -= lambda * nx / dt;
        a.reaction.y -= lambda * ny / dt;
      }
      if (b.fixed) {
        b.reaction.x -= lambda * -nx / dt;
        b.reaction.y -= lambda * -ny / dt;
      }
    }

    for (const bend of next.bending) {
      const a = byId.get(bend.a)!;
      const b = byId.get(bend.b)!;
      const c = byId.get(bend.c)!;
      const angle = angleAt(b.position, a.position, c.position);
      const residual = angle - bend.restAngle;
      maxAngleResidual = Math.max(maxAngleResidual, Math.abs(residual));
      const grad = angleGradient(a.position, b.position, c.position);
      const joints = [a, b, c];
      const inverse = joints.map((joint) => joint.fixed ? 0 : 1 / joint.mass);
      const inverseSum = grad.reduce((sum, g, index) => sum + inverse[index]! * (g.x * g.x + g.y * g.y), 0);
      if (!inverseSum) continue;
      const compliance = 1 / Math.max(1e-6, bend.stiffness);
      const lambda = -residual / (inverseSum + compliance / (dt * dt));
      joints.forEach((joint, index) => {
        if (joint.fixed) {
          joint.reaction.x -= lambda * grad[index]!.x / dt;
          joint.reaction.y -= lambda * grad[index]!.y / dt;
          return;
        }
        joint.position.x += lambda * inverse[index]! * grad[index]!.x;
        joint.position.y += lambda * inverse[index]! * grad[index]!.y;
      });
    }
  }

  for (const joint of next.joints) {
    if (joint.fixed) {
      joint.position = { ...previous.get(joint.id)! };
      joint.velocity = { x: 0, y: 0 };
    } else {
      const old = previous.get(joint.id)!;
      joint.velocity = { x: (joint.position.x - old.x) * 0.995 / dt, y: (joint.position.y - old.y) * 0.995 / dt };
    }
  }

  const events: EngineEvent[] = [];
  for (const member of next.members) {
    if (member.snapped) continue;
    const material = getStructuralMaterial(member.materialId);
    const a = byId.get(member.a)!;
    const b = byId.get(member.b)!;
    const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    const extension = distance - member.restLength;
    const axial = extension * material.stiffness;
    member.stress = Math.abs(axial);
    if (extension > 0) {
      const ratio = member.stress / material.tensionStrength;
      if (ratio >= 1) { member.damage = Math.min(1, member.damage + 0.12 * (ratio - 0.8)); }
      if (ratio >= 1.1) { member.snapped = true; member.damage = 1; events.push({ type: "member-fractured", memberId: member.id, reason: "tension" }); }
    } else {
      if (material.compressionStrength === 0) continue;
      const bucklingCapacity = material.compressionStrength * Math.min(1, (material.maxLength / Math.max(material.maxLength, distance)) ** 2);
      member.compressionCapacity = bucklingCapacity;
      const ratio = member.stress / Math.max(1e-6, bucklingCapacity);
      if (ratio >= 1) { member.damage = Math.min(1, member.damage + 0.12 * (ratio - 0.8)); }
      if (ratio >= 1.1) { member.snapped = true; member.damage = 1; events.push({ type: "member-fractured", memberId: member.id, reason: "compression" }); }
    }
  }
  if (events.length) next.failure = "member-fractured";
  safeguard(next);
  next.tick += 1;
  next.time += dt;
  validateEngineState(next);
  const diagnostics = { maxDistanceResidual, maxAngleResidual, maxFiniteBound: 1e7, converged: maxDistanceResidual < 1e-2 && maxAngleResidual < 1e-2 };
  return { state: next, events, diagnostics };
}

export function equilibriumResidual(state: EngineState): Vec2 {
  const residual = { x: 0, y: 0 };
  for (const joint of state.joints) {
    if (joint.fixed) { residual.x += joint.reaction.x; residual.y += joint.reaction.y; }
  }
  for (const load of state.loads) {
    const joint = state.joints.find((item) => item.id === load.jointId)!;
    residual.x += joint.fixed ? load.force.x : 0;
    residual.y += joint.fixed ? load.force.y : 0;
  }
  return residual;
}
