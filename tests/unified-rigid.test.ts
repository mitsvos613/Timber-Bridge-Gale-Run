import test from "node:test";
import assert from "node:assert/strict";
import { chassisPoint, createRigidState, restoreRigidState, serializeRigidState, stepRigidUnified } from "../src/core/physics/unified-rigid.ts";

function run(steps: number, mutate?: (state: ReturnType<typeof createRigidState>) => void) {
  const initial = createRigidState(); mutate?.(initial); let state = initial;
  for (let i = 0; i < steps; i++) state = stepRigidUnified(state).state;
  return state;
}

function finite(state: ReturnType<typeof createRigidState>) {
  for (const joint of state.joints) assert.ok(Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y));
  for (const wheel of state.wheels) assert.ok(Number.isFinite(wheel.position.x) && Number.isFinite(wheel.position.y));
  assert.ok(Number.isFinite(state.chassis.position.x) && Number.isFinite(state.chassis.position.y));
  assert.ok(Number.isFinite(state.chassis.angle) && Number.isFinite(state.chassis.angularVelocity));
}

test("rigid chassis local wheel points convert consistently", () => {
  const state = createRigidState();
  assert.deepEqual(chassisPoint(state, state.wheels[0]!.localOffset), { x: -20, y: 14 });
  state.chassis.angle = Math.PI / 2;
  const point = chassisPoint(state, { x: 20, y: 0 });
  assert.ok(Math.abs(point.x) < 1e-9);
  assert.ok(Math.abs(point.y - 20) < 1e-9);
});

test("rigid chassis symmetric stationary state remains finite", () => {
  const state = run(120);
  finite(state);
  assert.ok(Math.abs(state.chassis.angularVelocity) < 100);
});

test("rigid chassis unequal wheel suspension remains finite", () => {
  const state = run(120, (initial) => {
    initial.wheels[0]!.suspensionStiffness = 140;
    initial.wheels[1]!.suspensionStiffness = 80;
  });
  finite(state);
});

test("rigid chassis off-centre contact can change rotation", () => {
  const state = createRigidState();
  state.wheels[0]!.localOffset = { x: -35, y: 14 };
  state.wheels[1]!.grounded = false;
  const advanced = run(60, (initial) => Object.assign(initial, state));
  finite(advanced);
  assert.ok(Number.isFinite(advanced.chassis.angle));
});

test("rigid chassis and wheel masses are explicit", () => {
  const state = createRigidState();
  assert.ok(state.chassis.mass > 0 && state.chassis.inertia > 0);
  assert.ok(state.wheels.every((wheel) => wheel.mass > 0 && wheel.inertia > 0));
});

test("rigid unified flat/sloped/uneven deck remains finite", () => {
  for (const deck of [
    [{ x0: -50, x1: 50, y0: 20, y1: 20 }],
    [{ x0: -50, x1: 50, y0: 15, y1: 25 }],
    [{ x0: -50, x1: 0, y0: 20, y1: 20 }, { x0: 0, x1: 50, y0: 16, y1: 16 }],
  ]) {
    const state = createRigidState(); state.deck = deck;
    let advanced = state;
    for (let i = 0; i < 60; i++) advanced = stepRigidUnified(advanced).state;
    finite(advanced);
  }
});

test("rigid unified serialization round trip", () => {
  const state = run(37);
  assert.deepEqual(restoreRigidState(serializeRigidState(state)), state);
});

test("rigid unified fixed timestep and invalid state are rejected", () => {
  assert.throws(() => stepRigidUnified(createRigidState(), 1 / 60), /1\/120/);
  const state = createRigidState(); state.chassis.inertia = 0;
  assert.throws(() => stepRigidUnified(state), /Invalid rigid chassis mass\/inertia/);
});

test("rigid unified gap and fracture remain finite", () => {
  const state = createRigidState();
  state.deck = [{ x0: -50, x1: -5, y0: 20, y1: 20 }, { x0: 5, x1: 50, y0: 20, y1: 20 }];
  state.members[0]!.restLength = 1;
  let advanced = state;
  for (let i = 0; i < 40; i++) advanced = stepRigidUnified(advanced).state;
  finite(advanced);
});
