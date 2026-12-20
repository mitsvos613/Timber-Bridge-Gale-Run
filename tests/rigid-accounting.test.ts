import test from "node:test";
import assert from "node:assert/strict";
import { rigidAccounting } from "../src/core/physics/rigid-accounting.ts";
import { createRigidState, stepRigidUnified } from "../src/core/physics/unified-rigid.ts";

test("rigid accounting snapshot is finite", () => {
  const accounting = rigidAccounting(createRigidState());
  assert.equal(accounting.finite, true);
  assert.ok(Number.isFinite(accounting.linearMomentum.x));
  assert.ok(Number.isFinite(accounting.angularMomentum));
});

test("rigid accounting energy changes are finite over long stationary run", () => {
  let state = createRigidState();
  let previous = rigidAccounting(state);
  for (let i = 0; i < 600; i++) {
    state = stepRigidUnified(state).state;
    const accounting = rigidAccounting(state);
    assert.equal(accounting.finite, true);
    assert.ok(accounting.kineticEnergy < 1e8);
    assert.ok(Number.isFinite(accounting.gravitationalPotential));
    previous = accounting;
  }
  assert.ok(Number.isFinite(previous.kineticEnergy));
});

test("rigid replay from identical state is deterministic", () => {
  const trace = () => {
    let state = createRigidState(); state.throttle = 1;
    const rows: number[] = [];
    for (let i = 0; i < 120; i++) { state = stepRigidUnified(state).state; rows.push(state.chassis.position.x, state.chassis.position.y, state.chassis.angle); }
    return rows;
  };
  assert.deepEqual(trace(), trace());
});

test("different rigid solver iterations remain finite", () => {
  for (const iterations of [4, 12, 32]) {
    let state = createRigidState(); state.solverIterations = iterations;
    for (let i = 0; i < 180; i++) state = stepRigidUnified(state).state;
    assert.equal(rigidAccounting(state).finite, true);
  }
});
