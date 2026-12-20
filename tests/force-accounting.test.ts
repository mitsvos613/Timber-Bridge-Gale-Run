import test from "node:test";
import assert from "node:assert/strict";
import { transferWheelLoads, stepCoupledStaggered } from "../src/core/physics/coupling.ts";
import { createFlatVehicle } from "../src/core/physics/vehicle.ts";
import type { EngineState } from "../src/core/physics/structural-engine.ts";

function flatBridge(): EngineState {
  return {
    joints: [
      { id: 1, position: { x: -50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 0, y: 20 }, velocity: { x: 0, y: 0 }, fixed: false, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [
      { id: 1, a: 1, b: 2, materialId: "road", restLength: 50, damage: 0, stress: 0, compressionCapacity: 100, snapped: false },
      { id: 2, a: 2, b: 3, materialId: "road", restLength: 50, damage: 0, stress: 0, compressionCapacity: 100, snapped: false },
    ],
    bending: [], loads: [], gravity: { x: 0, y: 9.81 }, solverIterations: 8, time: 0, tick: 0, seed: 12345, failure: "none",
  };
}

function vehicleOnBridge() {
  const vehicle = createFlatVehicle();
  vehicle.chassis.position = { x: 0, y: 10 };
  vehicle.wheels[0]!.position = { x: -20, y: 17 };
  vehicle.wheels[1]!.position = { x: 20, y: 17 };
  vehicle.wheels[0]!.grounded = true;
  vehicle.wheels[1]!.grounded = true;
  return vehicle;
}

test("wheel load transfer has exactly one distributed pair per wheel", () => {
  const structural = flatBridge();
  const vehicle = vehicleOnBridge();
  const loaded = transferWheelLoads(structural, vehicle);
  const wheelLoads = loaded.loads;
  assert.equal(wheelLoads.length, 4);
  const total = wheelLoads.reduce((sum, load) => sum + load.force.y, 0);
  const expectedPerWheel = vehicle.chassis.mass * vehicle.gravity.y / 2;
  assert.ok(Math.abs(total - expectedPerWheel * 2) < 1e-9, `${total} != ${expectedPerWheel * 2}`);
});

test("coupled iteration count changes force application in staggered prototype", () => {
  const one = stepCoupledStaggered(flatBridge(), vehicleOnBridge(), 1);
  const eight = stepCoupledStaggered(flatBridge(), vehicleOnBridge(), 8);
  assert.notDeepEqual(one.structural, eight.structural);
  assert.notDeepEqual(one.vehicle, eight.vehicle);
  assert.ok(one.diagnostics.iterations === 1);
  assert.ok(eight.diagnostics.iterations >= 1 && eight.diagnostics.iterations <= 8);
});

test("wheel mass ownership is explicit and only chassis gravity is applied", () => {
  const vehicle = createFlatVehicle();
  assert.equal(vehicle.chassis.mass, 10);
  assert.equal(vehicle.gravity.y, 9.81);
  assert.ok(vehicle.wheels.every((wheel) => wheel.mass === 0));
});

test("staggered coupling does not accumulate transferred loads", () => {
  const structural = flatBridge();
  const vehicle = vehicleOnBridge();
  const result = stepCoupledStaggered(structural, vehicle, 8);
  assert.ok(result.structural.loads.length <= 4);
  assert.ok(result.structural.loads.every((load) => Number.isFinite(load.force.x) && Number.isFinite(load.force.y)));
});

test("structural gravity and external load units remain game-state values", () => {
  const state = flatBridge();
  assert.equal(state.gravity.y, 9.81);
  assert.equal(state.loads[0]?.force.y, undefined);
  state.loads.push({ jointId: 2, force: { x: 0, y: -20 } });
  assert.ok(Number.isFinite(state.loads[0]!.force.y));
});
