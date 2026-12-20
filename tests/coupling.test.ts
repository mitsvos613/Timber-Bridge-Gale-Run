import test from "node:test";
import assert from "node:assert/strict";
import { deckSegments, transferWheelLoads } from "../src/core/physics/coupling.ts";
import { stepStructural, type EngineState } from "../src/core/physics/structural-engine.ts";
import { createFlatVehicle, stepVehicle } from "../src/core/physics/vehicle.ts";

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
    ],
    bending: [{ id: 1, a: 1, b: 2, c: 3, restAngle: Math.PI, stiffness: 24 }],
    loads: [], gravity: { x: 0, y: 9.81 }, solverIterations: 8, time: 0, tick: 0, seed: 12345, failure: "none",
  };
}

test("deck segments are derived from structural deck members", () => {
  const segments = deckSegments(bridge());
  assert.equal(segments.length, 2);
  assert.ok(segments.every((segment) => Number.isFinite(segment.y0)));
});

test("wheel loads transfer once through deck endpoint interpolation", () => {
  const vehicle = createFlatVehicle();
  vehicle.chassis.position.x = 0;
  vehicle.wheels[0]!.position.x = -20;
  vehicle.wheels[1]!.position.x = 20;
  vehicle.wheels[0]!.grounded = true;
  vehicle.wheels[1]!.grounded = true;
  const structural = bridge();
  const loaded = transferWheelLoads(structural, vehicle);
  assert.equal(loaded.loads.length, 4);
  const loadByJoint = new Map(loaded.loads.map((load) => [load.jointId, load.force.y]));
  assert.ok([...loadByJoint.values()].every((value) => Number.isFinite(value) && value > 0));
});

test("isolated stationary vehicle/bridge harness remains finite", () => {
  let structural = bridge();
  let vehicle = createFlatVehicle();
  vehicle.chassis.position.x = 0;
  vehicle.wheels[0]!.position.x = -20;
  vehicle.wheels[1]!.position.x = 20;
  vehicle.terrain = deckSegments(structural);
  for (let i = 0; i < 60; i++) {
    vehicle = stepVehicle(vehicle).state;
    vehicle.terrain = deckSegments(structural);
    const loaded = transferWheelLoads(structural, vehicle);
    structural = stepStructural(loaded).state;
  }
  assert.ok(structural.joints.every((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)));
  assert.ok(vehicle.wheels.every((wheel) => Number.isFinite(wheel.position.x)));
});

test("isolated moving vehicle can advance over deck and transfer changing loads", () => {
  let structural = bridge();
  let vehicle = createFlatVehicle();
  vehicle.chassis.position.x = 0;
  vehicle.wheels[0]!.position.x = -20;
  vehicle.wheels[1]!.position.x = 20;
  vehicle.throttle = 0.5;
  const start = vehicle.chassis.position.x;
  for (let i = 0; i < 100; i++) {
    vehicle = stepVehicle(vehicle).state;
    vehicle.terrain = deckSegments(structural);
    structural = stepStructural(transferWheelLoads(structural, vehicle)).state;
  }
  assert.ok(vehicle.chassis.position.x >= start);
  assert.ok(structural.joints.every((joint) => Number.isFinite(joint.position.y)));
});
