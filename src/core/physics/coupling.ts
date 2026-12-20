import type { EngineState } from "./structural-engine.ts";
import { stepStructural } from "./structural-engine.ts";
import type { VehicleState } from "./vehicle.ts";
import { stepVehicle } from "./vehicle.ts";

export function deckSegments(state: EngineState): Array<{ x0: number; x1: number; y0: number; y1: number }> {
  const byId = new Map(state.joints.map((joint) => [joint.id, joint]));
  return state.members
    .filter((member) => !member.snapped && ["road", "deck", "reinforced"].includes(member.materialId))
    .map((member) => {
      const a = byId.get(member.a)!;
      const b = byId.get(member.b)!;
      return { x0: a.position.x, x1: b.position.x, y0: a.position.y, y1: b.position.y };
    })
    .sort((a, b) => a.x0 - b.x0);
}

export function transferWheelLoads(structural: EngineState, vehicle: VehicleState): EngineState {
  const next = JSON.parse(JSON.stringify(structural)) as EngineState;
  const byId = new Map(next.joints.map((joint) => [joint.id, joint]));
  const deck = next.members.filter((member) => !member.snapped && ["road", "deck", "reinforced"].includes(member.materialId));
  const wheelLoad = vehicle.chassis.mass * vehicle.gravity.y / 2;
  for (const wheel of vehicle.wheels) {
    if (!wheel.grounded) continue;
    let chosen: typeof deck[number] | undefined;
    let fraction = 0;
    let minDistance = Infinity;
    for (const member of deck) {
      const a = byId.get(member.a)!;
      const b = byId.get(member.b)!;
      const low = Math.min(a.position.x, b.position.x);
      const high = Math.max(a.position.x, b.position.x);
      if (wheel.position.x < low - 1 || wheel.position.x > high + 1) continue;
      const span = b.position.x - a.position.x;
      if (Math.abs(span) < 1e-6) continue;
      const t = (wheel.position.x - a.position.x) / span;
      const distance = Math.abs(t);
      if (distance < minDistance) { chosen = member; fraction = Math.max(0, Math.min(1, t)); minDistance = distance; }
    }
    if (!chosen) continue;
    const a = byId.get(chosen.a)!;
    const b = byId.get(chosen.b)!;
    const loadA = wheelLoad * (1 - fraction);
    const loadB = wheelLoad * fraction;
    next.loads.push({ jointId: a.id, force: { x: 0, y: loadA } }, { jointId: b.id, force: { x: 0, y: loadB } });
  }
  return next;
}

export interface CoupledStepDiagnostics {
  iterations: number;
  converged: boolean;
  residual: number;
  nonConvergence: boolean;
}

export interface CoupledStepResult {
  structural: EngineState;
  vehicle: VehicleState;
  diagnostics: CoupledStepDiagnostics;
}

// Staggered Gauss-Seidel-style isolated prototype, not a simultaneous solve:
// 1) wheel loads -> structure step, 2) deformed deck -> vehicle step, repeat.
// State tick/time are restored to the outer fixed-step boundary after each diagnostic subiteration.
export function stepCoupledStaggered(structural: EngineState, vehicle: VehicleState, maxIterations = 8): CoupledStepResult {
  if (!Number.isInteger(maxIterations) || maxIterations < 1 || maxIterations > 32) throw new Error("Coupled iterations must be 1-32");
  let structureCurrent = JSON.parse(JSON.stringify(structural)) as EngineState;
  let vehicleCurrent = JSON.parse(JSON.stringify(vehicle)) as VehicleState;
  const baseLoads = JSON.parse(JSON.stringify(structural.loads));
  let residual = Infinity;
  let iterations = 0;
  for (let i = 0; i < maxIterations; i++) {
    iterations = i + 1;
    const previousStructure = structureCurrent;
    const previousVehicle = vehicleCurrent;
    structureCurrent.loads = JSON.parse(JSON.stringify(baseLoads));
    const loaded = transferWheelLoads(structureCurrent, vehicleCurrent);
    const structureResult = stepStructural(loaded);
    structureCurrent = structureResult.state;
    structureCurrent.tick = structural.tick;
    structureCurrent.time = structural.time;

    vehicleCurrent.terrain = deckSegments(structureCurrent);
    const vehicleResult = stepVehicle(vehicleCurrent);
    vehicleCurrent = vehicleResult.state;
    vehicleCurrent.tick = vehicle.tick;
    vehicleCurrent.time = vehicle.time;

    residual = 0;
    for (let i = 0; i < structureCurrent.joints.length; i++) {
      const joint = structureCurrent.joints[i]!;
      const old = previousStructure.joints[i]!;
      residual = Math.max(residual, Math.hypot(joint.position.x - old.position.x, joint.position.y - old.position.y));
    }
    residual = Math.max(residual, Math.hypot(vehicleCurrent.chassis.position.x - previousVehicle.chassis.position.x, vehicleCurrent.chassis.position.y - previousVehicle.chassis.position.y));
    if (residual < 1e-3) break;
  }
  structureCurrent.loads = transferWheelLoads({ ...structureCurrent, loads: JSON.parse(JSON.stringify(baseLoads)) }, vehicleCurrent).loads;
  structureCurrent.tick = structural.tick + 1;
  structureCurrent.time = structural.time + 1 / 120;
  vehicleCurrent.tick = vehicle.tick + 1;
  vehicleCurrent.time = vehicle.time + 1 / 120;
  const converged = residual < 1e-3;
  return { structural: structureCurrent, vehicle: vehicleCurrent, diagnostics: { iterations, converged, residual, nonConvergence: !converged } };
}

// Fixed-step operator split: one structure pass and one vehicle pass per 1/120 s.
// It is coupled by ordered load/terrain exchange, not a simultaneous solve.
export function stepCoupledFixed(structural: EngineState, vehicle: VehicleState): CoupledStepResult {
  const baseLoads = JSON.parse(JSON.stringify(structural.loads));
  const structureInput = transferWheelLoads({ ...JSON.parse(JSON.stringify(structural)), loads: baseLoads }, vehicle);
  const structureResult = stepStructural(structureInput);
  let structureCurrent = structureResult.state;
  let vehicleCurrent = JSON.parse(JSON.stringify(vehicle)) as VehicleState;
  vehicleCurrent.terrain = deckSegments(structureCurrent);
  const vehicleResult = stepVehicle(vehicleCurrent);
  vehicleCurrent = vehicleResult.state;
  const residual = Math.max(
    ...structureCurrent.joints.map((joint, index) => Math.hypot(joint.position.x - structural.joints[index]!.position.x, joint.position.y - structural.joints[index]!.position.y)),
    Math.hypot(vehicleCurrent.chassis.position.x - vehicle.chassis.position.x, vehicleCurrent.chassis.position.y - vehicle.chassis.position.y),
  );
  structureCurrent.loads = transferWheelLoads({ ...structureCurrent, loads: baseLoads }, vehicleCurrent).loads;
  structureCurrent.tick = structural.tick + 1;
  structureCurrent.time = structural.time + 1 / 120;
  vehicleCurrent.tick = vehicle.tick + 1;
  vehicleCurrent.time = vehicle.time + 1 / 120;
  return { structural: structureCurrent, vehicle: vehicleCurrent, diagnostics: { iterations: 1, converged: Number.isFinite(residual), residual, nonConvergence: !Number.isFinite(residual) } };
}
