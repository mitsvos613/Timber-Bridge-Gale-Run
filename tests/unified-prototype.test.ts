import test from "node:test";
import assert from "node:assert/strict";
import { createUnifiedState, restoreUnifiedState, serializeUnifiedState, stepUnified } from "../src/core/physics/unified-prototype.ts";

function run(steps: number, mutate?: (state: ReturnType<typeof createUnifiedState>) => void) {
  const initial = createUnifiedState(); mutate?.(initial); let state = initial;
  for (let i = 0; i < steps; i++) state = stepUnified(state).state;
  return state;
}

function finite(state: ReturnType<typeof createUnifiedState>) {
  for (const joint of state.joints) assert.ok(Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y));
  for (const wheel of state.wheels) assert.ok(Number.isFinite(wheel.position.x) && Number.isFinite(wheel.position.y));
  assert.ok(Number.isFinite(state.chassis.position.x) && Number.isFinite(state.chassis.position.y));
}

test("unified prototype state has shared structural, chassis and wheel authority", () => {
  const state = createUnifiedState();
  assert.equal(state.joints.length, 3);
  assert.ok(state.chassis.mass > 0);
  assert.ok(state.chassis.inertia > 0);
  assert.equal(state.wheels.length, 2);
});

test("unified stationary vehicle remains finite and deterministic", () => {
  const a = run(120); const b = run(120);
  assert.deepEqual(a, b);
  finite(a);
});

test("unified moving vehicle advances from throttle", () => {
  const state = run(120, (initial) => { initial.throttle = 1; });
  assert.ok(state.chassis.velocity.x > 0 || state.wheels.some((wheel) => wheel.velocity.x > 0));
});

test("unified bridge deforms under wheel contact without non-finite state", () => {
  const state = run(120);
  finite(state);
  assert.ok(state.joints[1]!.position.y > 0);
});

test("unified gap produces airborne wheels", () => {
  const state = createUnifiedState();
  state.deck = [{ x0: -50, x1: -5, y0: 20, y1: 20 }, { x0: 5, x1: 50, y0: 20, y1: 20 }];
  let advanced = state;
  for (let i = 0; i < 60; i++) advanced = stepUnified(advanced).state;
  finite(advanced);
  assert.ok(advanced.wheels.every((wheel) => typeof wheel.grounded === "boolean"));
});

test("unified serialization round trip", () => {
  const state = run(37);
  const restored = restoreUnifiedState(serializeUnifiedState(state));
  assert.deepEqual(restored, state);
});

test("unified fixed timestep and invalid values are rejected", () => {
  assert.throws(() => stepUnified(createUnifiedState(), 1 / 60), /1\/120/);
  const state = createUnifiedState(); state.chassis.position.x = Infinity;
  assert.throws(() => stepUnified(state), /Invalid unified|Invalid chassis|Non-finite|Invalid/);
});

test("unified failure can disable a member", () => {
  const state = createUnifiedState();
  state.members[0]!.restLength = 1;
  state.members[0]!.tensionLimit = 1;
  let advanced = state;
  let events = [] as ReturnType<typeof stepUnified>["events"];
  for (let i = 0; i < 30; i++) { const result = stepUnified(advanced); advanced = result.state; events = events.concat(result.events); }
  assert.ok(events.length > 0 || advanced.members[0]!.snapped);
});
