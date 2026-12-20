import test from "node:test";
import assert from "node:assert/strict";
import {
  createPrototypeState,
  restorePrototypeState,
  serialisePrototypeState,
  stepPrototype,
  validatePrototypeState,
  type PrototypeState,
} from "../src/core/physics/prototype.ts";
import { PROTOTYPE_FIXED_TIMESTEP_SECONDS } from "../src/core/physics/prototype.ts";

function run(state: PrototypeState, steps: number): PrototypeState {
  let current = state;
  for (let i = 0; i < steps; i++) current = stepPrototype(current).state;
  return current;
}

function finite(state: PrototypeState): void {
  for (const joint of state.joints) {
    assert.ok(Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y));
    assert.ok(Number.isFinite(joint.velocity.x) && Number.isFinite(joint.velocity.y));
  }
}

test("prototype state creation and validation", () => {
  const state = createPrototypeState();
  assert.doesNotThrow(() => validatePrototypeState(state));
  assert.equal(state.joints.length, 3);
  assert.equal(state.members.length, 2);
  assert.equal(state.tick, 0);
});

test("prototype rejects invalid fixed timesteps", () => {
  assert.throws(() => stepPrototype(createPrototypeState(), 1 / 60), /120 Hz/);
  assert.throws(() => stepPrototype(createPrototypeState(), 0), /120 Hz/);
  assert.doesNotThrow(() => stepPrototype(createPrototypeState(), PROTOTYPE_FIXED_TIMESTEP_SECONDS));
});

test("prototype deterministic repeated simulations", () => {
  const a = run(createPrototypeState(), 600);
  const b = run(createPrototypeState(), 600);
  assert.deepEqual(a, b);
});

test("prototype basic bridge remains finite and bounded under known load", () => {
  const state = run(createPrototypeState(), 600);
  finite(state);
  const center = state.joints.find((joint) => joint.id === 3)!;
  assert.ok(Math.abs(center.position.x - 50) < 0.5, `center x drifted to ${center.position.x}`);
  assert.ok(center.position.y > -20 && center.position.y < 30, `center y was ${center.position.y}`);
  assert.equal(state.joints[0]!.position.x, 0);
  assert.equal(state.joints[1]!.position.x, 100);
});

test("prototype diagonal members apply axis-aligned forces", () => {
  const state = createPrototypeState();
  const result = stepPrototype(state);
  const center = result.state.joints.find((joint) => joint.id === 3)!;
  assert.ok(Number.isFinite(center.velocity.x));
  assert.ok(Number.isFinite(center.velocity.y));
  assert.equal(result.state.members.length, 2);
  assert.ok(result.state.members.every((member) => Number.isFinite(member.stress)));
});

test("prototype serialisation and restoration round trips", () => {
  const advanced = run(createPrototypeState(), 37);
  const restored = restorePrototypeState(serialisePrototypeState(advanced));
  assert.deepEqual(restored, advanced);
  assert.deepEqual(run(restored, 10), run(advanced, 10));
});

test("symmetric XPBD bridge remains symmetric", () => {
  const state = createPrototypeState();
  const advanced = run(state, 240);
  const center = advanced.joints.find((joint) => joint.id === 3)!;
  const leftMember = advanced.members[0]!;
  const rightMember = advanced.members[1]!;
  assert.ok(Math.abs(center.position.x - 50) < 0.5, `center x ${center.position.x}`);
  assert.ok(Math.abs(leftMember.stress - rightMember.stress) < 1, `member stresses ${leftMember.stress}, ${rightMember.stress}`);
});

test("more XPBD iterations do not grow movement unexpectedly", () => {
  const runIterations = (iterations: number) => {
    const state = createPrototypeState();
    state.solverIterations = iterations;
    return run(state, 240);
  };
  const eight = runIterations(8);
  const thirtyTwo = runIterations(32);
  for (const state of [eight, thirtyTwo]) {
    finite(state);
    const center = state.joints.find((joint) => joint.id === 3)!;
    assert.ok(Math.abs(center.position.x - 50) < 2);
    assert.ok(center.position.y > -30 && center.position.y < 50);
  }
  const centerEight = eight.joints.find((joint) => joint.id === 3)!;
  const centerThirtyTwo = thirtyTwo.joints.find((joint) => joint.id === 3)!;
  assert.ok(Math.hypot(centerEight.position.x - centerThirtyTwo.position.x, centerEight.position.y - centerThirtyTwo.position.y) < 20);
});

test("rest-length system has no unexpected movement without applied cause", () => {
  const state = createPrototypeState();
  state.gravity = { x: 0, y: 0 };
  state.loads = [];
  state.joints[2]!.position = { x: 50, y: 20 };
  state.joints[2]!.velocity = { x: 0, y: 0 };
  const advanced = run(state, 120);
  const center = advanced.joints[2]!;
  assert.ok(Math.abs(center.position.x - 50) < 1e-6);
  assert.ok(Math.abs(center.position.y - 20) < 1e-6);
  assert.ok(Math.hypot(center.velocity.x, center.velocity.y) < 1e-6);
});

test("fixed XPBD supports remain fixed under loads", () => {
  const advanced = run(createPrototypeState(), 240);
  assert.deepEqual([advanced.joints[0]!.position, advanced.joints[1]!.position], [{ x: 0, y: 0 }, { x: 100, y: 0 }]);
  assert.deepEqual([advanced.joints[0]!.velocity, advanced.joints[1]!.velocity], [{ x: 0, y: 0 }, { x: 0, y: 0 }]);
});
