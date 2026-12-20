import test from "node:test";
import assert from "node:assert/strict";
import { createHybridState, stepHybrid } from "../src/core/physics/hybrid-rigid.ts";

function finite(state: ReturnType<typeof createHybridState>) {
  for (const joint of state.joints) assert.ok(Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y));
  for (const wheel of state.wheels) assert.ok(Number.isFinite(wheel.position.x) && Number.isFinite(wheel.position.y));
  assert.ok(Number.isFinite(state.chassis.position.x) && Number.isFinite(state.chassis.position.y));
}

test("hybrid fixed-step one structure/contact pass remains finite", () => {
  let state = createHybridState();
  for (let i = 0; i < 120; i++) state = stepHybrid(state).state;
  finite(state);
});

test("hybrid deterministic replay", () => {
  const trace = () => {
    let state = createHybridState(); const rows: number[] = [];
    for (let i = 0; i < 60; i++) { state = stepHybrid(state).state; rows.push(state.wheels[0]!.position.x, state.wheels[0]!.position.y, state.joints[1]!.position.y); }
    return rows;
  };
  assert.deepEqual(trace(), trace());
});

test("hybrid contact loss gap remains finite", () => {
  let state = createHybridState();
  state.deck = [{ a: 1, b: 2 }, { a: 2, b: 3 }];
  state.joints[1]!.position.x = 100;
  for (let i = 0; i < 60; i++) state = stepHybrid(state).state;
  finite(state);
});

test("hybrid structural fracture remains finite", () => {
  let state = createHybridState();
  state.members[0]!.restLength = 1;
  for (let i = 0; i < 30; i++) state = stepHybrid(state).state;
  finite(state);
});

test("hybrid iteration counts remain bounded", () => {
  for (const iterations of [4, 12, 32]) {
    let state = createHybridState(); state.solverIterations = iterations;
    for (let i = 0; i < 60; i++) state = stepHybrid(state).state;
    finite(state);
  }
});
