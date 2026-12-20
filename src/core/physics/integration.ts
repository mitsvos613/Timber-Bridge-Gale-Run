import type { Joint, Member, MaterialKind, Point } from "../../game/model.ts";
import type { Cargo } from "../../game/physics.ts";
import type { EngineState } from "./structural-engine.ts";
import type { VehicleState } from "./vehicle.ts";

export interface LegacyStructureSnapshot {
  joints: Joint[];
  members: Member[];
}

export interface StructureConversionDiagnostics {
  supported: boolean;
  warnings: string[];
}

const materialMap: Record<MaterialKind, string> = {
  road: "road",
  deck: "deck",
  reinforced: "reinforced",
  strut: "strut",
  cable: "cable",
  twinCable: "twinCable",
};

export function legacyStructureToEngine(snapshot: LegacyStructureSnapshot): { state: EngineState; diagnostics: StructureConversionDiagnostics } {
  const warnings: string[] = [];
  if (!snapshot.joints.length) return {
    state: emptyEngineState(),
    diagnostics: { supported: false, warnings: ["Structure has no joints"] },
  };
  const jointIds = new Set(snapshot.joints.map((joint) => joint.id));
  const duplicateIds = snapshot.joints.filter((joint, index) => snapshot.joints.findIndex((other) => other.id === joint.id) !== index);
  if (duplicateIds.length) warnings.push("Duplicate joint ids were found");
  const members = snapshot.members.map((member) => {
    if (!jointIds.has(member.a) || !jointIds.has(member.b)) warnings.push(`Member ${member.id} references a missing joint`);
    const a = snapshot.joints.find((joint) => joint.id === member.a);
    const b = snapshot.joints.find((joint) => joint.id === member.b);
    const restLength = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : member.rest;
    return {
      id: member.id,
      a: member.a,
      b: member.b,
      materialId: materialMap[member.kind] ?? member.kind,
      restLength: Number.isFinite(restLength) && restLength > 0 ? restLength : member.rest,
      damage: member.damage,
      stress: member.stress,
      compressionCapacity: 260,
      snapped: member.snapped,
    };
  });
  const joints = snapshot.joints.map((joint) => ({
    id: joint.id,
    position: { x: joint.x, y: joint.y },
    velocity: { x: joint.vx, y: joint.vy },
    fixed: joint.fixed,
    mass: 1,
    reaction: { x: 0, y: 0 },
  }));
  return {
    state: {
      joints,
      members,
      bending: [],
      loads: [],
      gravity: { x: 0, y: 9.81 },
      solverIterations: 8,
      time: 0,
      tick: 0,
      seed: 12345,
      failure: "none",
    },
    diagnostics: { supported: !warnings.length && members.every((member) => jointIds.has(member.a) && jointIds.has(member.b)), warnings },
  };
}

export function engineStateToRenderer(snapshot: EngineState): { joints: Array<{ id: number; position: Point }>; snappedMemberIds: number[] } {
  return {
    joints: snapshot.joints.filter((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y))
      .map((joint) => ({ id: joint.id, position: { x: joint.position.x, y: joint.position.y } })),
    snappedMemberIds: snapshot.members.filter((member) => member.snapped).map((member) => member.id),
  };
}

export function legacyCargoToVehicle(cargo: Cargo, deckSegments: Array<{ x0: number; x1: number; y0: number; y1: number }> = []): VehicleState {
  const wheelY = cargo.y;
  const terrain = deckSegments.length ? deckSegments : [{ x0: cargo.x - 1000, x1: cargo.x + 1000, y0: cargo.y + 40, y1: cargo.y + 40 }];
  return {
    chassis: { position: { x: cargo.x, y: cargo.y }, velocity: { x: cargo.vx, y: cargo.vy }, angle: cargo.angle, angularVelocity: 0, mass: 10, inertia: 700 },
    wheels: [
      { id: 1, position: { x: cargo.x - 19, y: wheelY }, velocity: { x: cargo.vx, y: cargo.vy }, radius: 7.5, suspensionRest: 14, compression: 0, grounded: cargo.grounded, mass: 0 },
      { id: 2, position: { x: cargo.x + 19, y: wheelY }, velocity: { x: cargo.vx, y: cargo.vy }, radius: 7.5, suspensionRest: 14, compression: 0, grounded: cargo.grounded, mass: 0 },
    ],
    gravity: { x: 0, y: 9.81 },
    terrain,
    throttle: cargo.speed > 0 ? 1 : 0,
    brake: 0,
    time: 0,
    tick: 0,
    seed: 12345,
  };
}

export function emptyEngineState(): EngineState {
  return { joints: [], members: [], bending: [], loads: [], gravity: { x: 0, y: 9.81 }, solverIterations: 8, time: 0, tick: 0, seed: 12345, failure: "none" };
}
