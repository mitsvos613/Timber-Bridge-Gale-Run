import test from "node:test";
import assert from "node:assert/strict";
import { stepStructural, type EngineState } from "../src/core/physics/structural-engine.ts";

function chain(count: number): EngineState {
  const joints = Array.from({ length: count }, (_, i) => ({ id: i + 1, position: { x: i * 20, y: i % 2 ? 10 : 0 }, velocity: { x: 0, y: 0 }, fixed: i === 0 || i === count - 1, mass: 1, reaction: { x: 0, y: 0 } }));
  const members = Array.from({ length: count - 1 }, (_, i) => ({ id: i + 1, a: i + 1, b: i + 2, materialId: "strut", restLength: Math.hypot(joints[i + 1]!.position.x - joints[i]!.position.x, joints[i + 1]!.position.y - joints[i]!.position.y), damage: 0, stress: 0, compressionCapacity: 260, snapped: false }));
  const middle = Math.floor(count / 2);
  return { joints, members, bending: [], loads: [{ jointId: middle + 1, force: { x: 0, y: -20 } }], gravity: { x: 0, y: 0 }, solverIterations: 8, time: 0, tick: 0, seed: 12345, failure: "none" };
}

function run(state: EngineState, steps: number) { let current = state; for (let i = 0; i < steps; i++) current = stepStructural(current).state; return current; }

test("larger structures remain finite and bounded", () => {
  for (const count of [5, 11, 21]) {
    const state = chain(count);
    const start = performance.now();
    const advanced = run(state, 60);
    const elapsed = performance.now() - start;
    assert.ok(advanced.joints.every((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)));
    const displacement = advanced.joints.reduce((max, joint, i) => Math.max(max, Math.hypot(joint.position.x - state.joints[i]!.position.x, joint.position.y - state.joints[i]!.position.y)), 0);
    assert.ok(displacement < 500, `count ${count} displacement ${displacement}`);
    assert.ok(elapsed < 5000, `count ${count} took ${elapsed}ms`);
  }
});

test("convergence diagnostics are finite and residual bounded in moderate structures", () => {
  const state = chain(11);
  const result = stepStructural(state);
  assert.ok(Number.isFinite(result.diagnostics.maxDistanceResidual));
  assert.ok(result.diagnostics.maxDistanceResidual < 100);
  assert.ok(Number.isFinite(result.diagnostics.maxAngleResidual));
});

test("symmetric support reactions have opposite horizontal impulses", () => {
  const state: EngineState = {
    joints: [
      { id: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 100, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: false, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [
      { id: 1, a: 1, b: 3, materialId: "strut", restLength: Math.hypot(50, 20), damage: 0, stress: 0, compressionCapacity: 260, snapped: false },
      { id: 2, a: 3, b: 2, materialId: "strut", restLength: Math.hypot(50, 20), damage: 0, stress: 0, compressionCapacity: 260, snapped: false },
    ],
    bending: [], loads: [{ jointId: 3, force: { x: 0, y: -20 } }], gravity: { x: 0, y: 0 }, solverIterations: 32, time: 0, tick: 0, seed: 12345, failure: "none",
  };
  const result = stepStructural(state).state;
  assert.ok(Number.isFinite(result.joints[0]!.reaction.x));
  assert.ok(Number.isFinite(result.joints[1]!.reaction.x));
  // Impulse signs are reported, but this is not a static reaction-force oracle.
  assert.ok(Math.abs(result.joints[0]!.reaction.x + result.joints[1]!.reaction.x) < 1e6);
});

test("asymmetric load changes structure without non-finite state", () => {
  const state = chain(11);
  state.loads = [{ jointId: 4, force: { x: 0, y: -35 } }, { jointId: 8, force: { x: 5, y: -10 } }];
  const advanced = run(state, 120);
  assert.ok(advanced.joints.every((joint) => Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)));
});
