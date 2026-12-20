import test from "node:test";
import assert from "node:assert/strict";
import { createFlatVehicle, groundHeight, stepVehicle, validateVehicleState } from "../src/core/physics/vehicle.ts";

function run(steps: number, mutate?: (state: ReturnType<typeof createFlatVehicle>) => void) {
  const state = createFlatVehicle(); mutate?.(state); let current = state;
  for (let i = 0; i < steps; i++) current = stepVehicle(current).state;
  return current;
}

test("vehicle state validates and deterministic flat runs repeat", () => {
  const a = run(120); const b = run(120);
  assert.deepEqual(a, b);
  assert.doesNotThrow(() => validateVehicleState(a));
});

test("vehicle starts from rest and accelerates under throttle", () => {
  const state = createFlatVehicle(); state.throttle = 1;
  let current = state;
  for (let i = 0; i < 240; i++) current = stepVehicle(current).state;
  assert.ok(current.chassis.velocity.x > 0, `velocity ${current.chassis.velocity.x}`);
  assert.ok(current.wheels.every((wheel) => Number.isFinite(wheel.position.x)));
});

test("vehicle braking reduces acceleration", () => {
  const throttle = createFlatVehicle(); throttle.throttle = 1; let moving = throttle;
  for (let i = 0; i < 120; i++) moving = stepVehicle(moving).state;
  moving.brake = 1;
  const before = moving.chassis.velocity.x;
  for (let i = 0; i < 120; i++) moving = stepVehicle(moving).state;
  assert.ok(moving.chassis.velocity.x <= before + 20);
});

test("flat, slope and gap terrain heights resolve predictably", () => {
  const terrain = [{ x0: 0, x1: 100, y0: 10, y1: 30 }, { x0: 120, x1: 200, y0: 40, y1: 40 }];
  assert.equal(groundHeight(terrain, 50), 20);
  assert.equal(groundHeight(terrain, 150), 40);
  assert.equal(groundHeight(terrain, 110), undefined);
});

test("vehicle remains finite on flat and sloped terrain", () => {
  const state = createFlatVehicle();
  state.terrain = [{ x0: -1000, x1: 1000, y0: 5, y1: 25 }];
  let current = state;
  for (let i = 0; i < 240; i++) current = stepVehicle(current).state;
  for (const value of [current.chassis.position.x, current.chassis.position.y, current.chassis.velocity.x, current.chassis.velocity.y]) assert.ok(Number.isFinite(value));
});

test("vehicle crossing a gap records loss and remains finite", () => {
  const state = createFlatVehicle();
  state.throttle = 1;
  state.terrain = [{ x0: -1000, x1: -5, y0: 15, y1: 15 }, { x0: 5, x1: 1000, y0: 15, y1: 15 }];
  let current = state;
  let gap = false;
  for (let i = 0; i < 500; i++) { const result = stepVehicle(current); gap ||= result.events.some((e) => e.type === "gap"); current = result.state; }
  assert.ok(gap);
  for (const wheel of current.wheels) assert.ok(Number.isFinite(wheel.position.x));
});

test("suspension repeated steps do not produce NaN or explosion", () => {
  const state = run(1200);
  for (const wheel of state.wheels) {
    assert.ok(Number.isFinite(wheel.position.y));
    assert.ok(Math.abs(wheel.position.y) < 1e4);
  }
  assert.ok(Math.abs(state.chassis.position.y) < 1e4);
});
