import test from "node:test";
import assert from "node:assert/strict";
import { createPlanckBridgePrototype, stepPlanckBridge } from "../src/prototype/planck-bridge.ts";

function finiteSnapshot(snapshot: ReturnType<typeof stepPlanckBridge>): void {
  for (const value of [snapshot.chassis.x, snapshot.chassis.y, snapshot.chassis.vx, snapshot.chassis.vy, ...snapshot.bridge.flatMap((block) => [block.x, block.y, block.angle]), ...snapshot.wheels.flatMap((wheel) => [wheel.x, wheel.y, wheel.vx, wheel.vy, wheel.angle])]) {
    assert.ok(Number.isFinite(value), `non-finite ${value}`);
  }
}

test("Planck prototype creates bridge, vehicle and native joints", () => {
  const state = createPlanckBridgePrototype();
  assert.equal(state.bridge.length, 8);
  assert.equal(state.wheels.length, 2);
  assert.equal(state.bridgeJoints.length, 7);
});

test("Planck prototype advances at fixed 120 Hz and remains finite", () => {
  const state = createPlanckBridgePrototype();
  let snapshot;
  for (let i = 0; i < 120; i++) snapshot = stepPlanckBridge(state, 1 / 120);
  assert.ok(snapshot);
  finiteSnapshot(snapshot);
  assert.equal(snapshot.tick, 120);
});

test("Planck prototype throttle changes chassis velocity or position", () => {
  const state = createPlanckBridgePrototype();
  let snapshot = stepPlanckBridge(state, 1 / 120, { throttle: 1, speed: 18 });
  for (let i = 0; i < 60; i++) snapshot = stepPlanckBridge(state, 1 / 120, { throttle: 1, speed: 18 });
  assert.ok(Number.isFinite(snapshot.chassis.x));
  assert.ok(snapshot.chassis.x !== -11 || snapshot.chassis.vx !== 0);
});

test("Planck prototype deterministic identical runs", () => {
  const trace = () => {
    const state = createPlanckBridgePrototype();
    const rows: number[] = [];
    for (let i = 0; i < 60; i++) {
      const snapshot = stepPlanckBridge(state, 1 / 120, { throttle: 0.5, speed: 12 });
      rows.push(snapshot.chassis.x, snapshot.chassis.y, snapshot.chassis.vx, snapshot.chassis.vy);
    }
    return rows;
  };
  assert.deepEqual(trace(), trace());
});

test("Planck weak joint threshold can break under calibrated overload", () => {
  const state = createPlanckBridgePrototype({ material: "timber", weakJointForceThreshold: 800 });
  let snapshot = stepPlanckBridge(state);
  for (let i = 0; i < 900 && !snapshot.brokenWeakJoint; i++) snapshot = stepPlanckBridge(state, 1 / 120, { throttle: 1, speed: 18 });
  assert.equal(snapshot.brokenWeakJoint, true);
});

test("Planck reinforced vehicle completes crossing and remains on far road", () => {
  const state = createPlanckBridgePrototype({ material: "reinforced", weakJointForceThreshold: 1100 });
  let snapshot = stepPlanckBridge(state);
  for (let i = 0; i < 1200; i++) snapshot = stepPlanckBridge(state, 1 / 120, { throttle: i < 900 ? 1 : 0, speed: 18 });
  assert.ok(snapshot.chassis.x > 30, `chassis x ${snapshot.chassis.x}`);
  assert.ok(Math.abs(snapshot.chassis.y - 2.9534004488) < 1.5, `chassis y ${snapshot.chassis.y}`);
  assert.equal(snapshot.brokenWeakJoint, false);
});

test("Planck stronger materials survive the timber overload scenario", () => {
  for (const material of ["reinforced", "steel"] as const) {
    const state = createPlanckBridgePrototype({ material });
    let snapshot = stepPlanckBridge(state);
    for (let i = 0; i < 900; i++) snapshot = stepPlanckBridge(state, 1 / 120, { throttle: 1, speed: 18 });
    assert.equal(snapshot.brokenWeakJoint, false);
  }
});

test("Planck bridge lengths remain finite and create expected joint counts", () => {
  for (const sections of [8, 16, 32]) {
    const state = createPlanckBridgePrototype({ bridgeSections: sections });
    assert.equal(state.bridge.length, sections);
    assert.equal(state.bridgeJoints.length, sections - 1);
    let snapshot = stepPlanckBridge(state);
    for (let i = 0; i < 120; i++) snapshot = stepPlanckBridge(state, 1 / 120, { throttle: 0 });
    finiteSnapshot(snapshot);
  }
});

test("Planck braking and reverse controls remain finite", () => {
  const state = createPlanckBridgePrototype({ material: "reinforced" });
  let snapshot = stepPlanckBridge(state);
  for (let i = 0; i < 300; i++) snapshot = stepPlanckBridge(state, 1 / 120, i < 200 ? { throttle: 1, speed: 18 } : i < 260 ? { brake: true } : { throttle: -1, speed: 18 });
  finiteSnapshot(snapshot);
});
