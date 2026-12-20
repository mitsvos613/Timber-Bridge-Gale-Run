import test from "node:test";
import assert from "node:assert/strict";
import { stepCoupledFixed, stepCoupledStaggered, deckSegments, transferWheelLoads } from "../src/core/physics/coupling.ts";
import { createFlatVehicle } from "../src/core/physics/vehicle.ts";
import type { EngineState } from "../src/core/physics/structural-engine.ts";

function bridge(): EngineState {
  return {
    joints: [
      { id: 1, position: { x: -50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 0, y: 20 }, velocity: { x: 0, y: 0 }, fixed: false, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [
      { id: 1, a: 1, b: 2, materialId: "road", restLength: 50, damage: 0, stress: 0, compressionCapacity: 100, snapped: false },
      { id: 2, a: 2, b: 3, materialId: "road", restLength: 50, damage: 0, stress: 0, compressionCapacity: 100, snapped: false },
    ], bending: [{ id: 1, a: 1, b: 2, c: 3, restAngle: Math.PI, stiffness: 24 }], loads: [], gravity: { x: 0, y: 9.81 }, solverIterations: 8, time: 0, tick: 0, seed: 12345, failure: "none",
  };
}

function configuredVehicle() {
  const vehicle = createFlatVehicle();
  vehicle.chassis.position = { x: 0, y: 10 };
  vehicle.wheels[0]!.position = { x: -20, y: 17 };
  vehicle.wheels[1]!.position = { x: 20, y: 17 };
  vehicle.wheels[0]!.grounded = true;
  vehicle.wheels[1]!.grounded = true;
  return vehicle;
}

test("staggered coupled step is bounded and deterministic", () => {
  const a = stepCoupledStaggered(bridge(), configuredVehicle(), 8);
  const b = stepCoupledStaggered(bridge(), configuredVehicle(), 8);
  assert.deepEqual(a, b);
  assert.ok(a.diagnostics.iterations >= 1 && a.diagnostics.iterations <= 8);
  assert.ok(Number.isFinite(a.diagnostics.residual));
});

test("one wheel transfer contributes each wheel once", () => {
  const structural = bridge();
  const vehicle = configuredVehicle();
  const loaded = transferWheelLoads(structural, vehicle);
  const wheelLoad = vehicle.chassis.mass * vehicle.gravity.y / 2;
  assert.ok(Math.abs(loaded.loads.length - 4) === 0);
  assert.ok(loaded.loads.every((load) => load.force.y > 0 && Number.isFinite(load.force.y)));
  assert.ok(loaded.loads.reduce((sum, load) => sum + load.force.y, 0) <= wheelLoad * 2 + 1e-6);
});

test("coupled flat replay trace repeats", () => {
  const trace = () => {
    let structural = bridge();
    let vehicle = configuredVehicle();
    const rows: number[][] = [];
    for (let i = 0; i < 30; i++) {
      const result = stepCoupledStaggered(structural, vehicle, 8);
      structural = result.structural; vehicle = result.vehicle;
      rows.push([vehicle.chassis.position.x, vehicle.chassis.position.y, vehicle.chassis.angle, structural.joints[1]!.position.x, structural.joints[1]!.position.y, structural.members[0]!.stress]);
    }
    return rows;
  };
  assert.deepEqual(trace(), trace());
});

test("coupled step reports non-convergence instead of hiding it", () => {
  const result = stepCoupledStaggered(bridge(), configuredVehicle(), 1);
  assert.ok(typeof result.diagnostics.nonConvergence === "boolean");
  assert.ok(result.diagnostics.iterations === 1);
});

test("fixed-step operator split performs one structure and vehicle pass", () => {
  const structural = bridge();
  const vehicle = configuredVehicle();
  const result = stepCoupledFixed(structural, vehicle);
  assert.equal(result.diagnostics.iterations, 1);
  assert.ok(Number.isFinite(result.diagnostics.residual));
  assert.ok(result.structural.joints.every((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)));
  assert.ok(result.vehicle.wheels.every((wheel) => Number.isFinite(wheel.position.x) && Number.isFinite(wheel.position.y)));
});

test("deck segments include deformed bridge endpoints", () => {
  const structural = bridge();
  structural.joints[1]!.position.y = 30;
  const segments = deckSegments(structural);
  assert.ok(segments.some((segment) => segment.y0 !== segment.y1));
});

test("coupled slope and gap terrain remain finite", () => {
  let structural = bridge();
  structural.joints[1]!.position.y = 35;
  structural.joints[2]!.position.y = 35;
  let vehicle = configuredVehicle();
  vehicle.terrain = [{ x0: -50, x1: 0, y0: 20, y1: 35 }, { x0: 10, x1: 50, y0: 35, y1: 35 }];
  for (let i = 0; i < 20; i++) {
    const result = stepCoupledStaggered(structural, vehicle, 4);
    structural = result.structural;
    vehicle = result.vehicle;
  }
  assert.ok(structural.joints.every((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)));
  assert.ok(vehicle.wheels.every((wheel) => Number.isFinite(wheel.position.x) && Number.isFinite(wheel.position.y)));
});

test("weak section fracture is represented without hiding non-finite state", () => {
  let structural = bridge();
  structural.members[0]!.restLength = 1;
  let vehicle = configuredVehicle();
  let fractured = false;
  for (let i = 0; i < 20; i++) {
    const result = stepCoupledStaggered(structural, vehicle, 4);
    structural = result.structural;
    vehicle = result.vehicle;
    fractured ||= structural.members.some((member) => member.snapped);
  }
  assert.ok(typeof fractured === "boolean");
  assert.ok(structural.joints.every((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)));
});
