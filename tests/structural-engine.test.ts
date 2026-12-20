import test from "node:test";
import assert from "node:assert/strict";
import { stepStructural, serializeEngineState, restoreEngineState, type EngineState } from "../src/core/physics/structural-engine.ts";

function bridge(): EngineState {
  return {
    joints: [
      { id: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 100, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: false, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [
      { id: 1, a: 1, b: 3, materialId: "strut", restLength: Math.hypot(50, 20), damage: 0, stress: 0, compressionCapacity: 260, snapped: false },
      { id: 2, a: 3, b: 2, materialId: "strut", restLength: Math.hypot(50, 20), damage: 0, stress: 0, compressionCapacity: 260, snapped: false },
    ],
    bending: [{ id: 1, a: 1, b: 3, c: 2, restAngle: Math.PI / 2, stiffness: 140 }],
    loads: [{ jointId: 3, force: { x: 0, y: -12 } }],
    gravity: { x: 0, y: 9.81 },
    solverIterations: 8,
    time: 0,
    tick: 0,
    seed: 12345,
    failure: "none",
  };
}

function run(state: EngineState, steps: number) { let current = state; for (let i = 0; i < steps; i++) current = stepStructural(current).state; return current; }
function finiteState(state: EngineState) { for (const joint of state.joints) assert.ok(Number.isFinite(joint.position.x) && Number.isFinite(joint.position.y)); }

test("standalone engine validates and deterministically steps", () => {
  const a = run(bridge(), 120);
  const b = run(bridge(), 120);
  assert.deepEqual(a, b);
  finiteState(a);
});

test("fixed timestep is enforced", () => {
  assert.throws(() => stepStructural(bridge(), 1 / 60), /1\/120/);
  assert.doesNotThrow(() => stepStructural(bridge()));
});

test("fixed supports remain fixed under loads", () => {
  const state = run(bridge(), 240);
  assert.deepEqual(state.joints[0]!.position, { x: 0, y: 0 });
  assert.deepEqual(state.joints[1]!.position, { x: 100, y: 0 });
  assert.deepEqual(state.joints[0]!.velocity, { x: 0, y: 0 });
  assert.deepEqual(state.joints[1]!.velocity, { x: 0, y: 0 });
});

test("symmetric bridge remains symmetric", () => {
  const state = run(bridge(), 240);
  const center = state.joints[2]!;
  assert.ok(Math.abs(center.position.x - 50) < 2);
  assert.ok(Math.abs(state.members[0]!.stress - state.members[1]!.stress) < 5);
});

test("multiple loads produce finite predictable changes", () => {
  const one = bridge();
  const two = bridge();
  two.loads.push({ jointId: 3, force: { x: 0, y: -20 } });
  const a = run(one, 120);
  const b = run(two, 120);
  finiteState(a); finiteState(b);
  assert.ok(Number.isFinite(b.joints[2]!.position.y));
  assert.notDeepEqual(a.joints[2]!.position, b.joints[2]!.position);
});

test("iteration counts remain finite and bounded", () => {
  for (const iterations of [4, 8, 32]) {
    const state = bridge(); state.solverIterations = iterations;
    const advanced = run(state, 240);
    finiteState(advanced);
    const center = advanced.joints[2]!;
    assert.ok(center.position.x > -20 && center.position.x < 120);
    assert.ok(center.position.y > -100 && center.position.y < 150);
  }
});

test("bending and distance residual diagnostics are finite", () => {
  const result = stepStructural(bridge());
  assert.ok(Number.isFinite(result.diagnostics.maxDistanceResidual));
  assert.ok(Number.isFinite(result.diagnostics.maxAngleResidual));
  assert.ok(result.diagnostics.maxFiniteBound === 1e7);
});

test("serialization round trip restores exact state", () => {
  const advanced = run(bridge(), 37);
  const restored = restoreEngineState(serializeEngineState(advanced));
  assert.deepEqual(restored, advanced);
  assert.deepEqual(run(restored, 10), run(advanced, 10));
});

test("engine rejects extreme or non-finite state", () => {
  const state = bridge();
  state.joints[2]!.position.x = 1e8;
  assert.throws(() => stepStructural(state), /numerical safety|safety bounds|Invalid/);
});

test("tension fracture disables a member and remains stable", () => {
  const state = bridge();
  state.members[0]!.restLength = 1;
  state.loads = [{ jointId: 3, force: { x: 0, y: -1000 } }];
  let advanced = state;
  let events = [] as ReturnType<typeof stepStructural>["events"];
  for (let i = 0; i < 20; i++) { const result = stepStructural(advanced); advanced = result.state; events = events.concat(result.events); }
  assert.ok(events.some((event) => event.reason === "tension"));
  assert.ok(advanced.members[0]!.snapped);
  finiteState(advanced);
});

test("compression instability distinguishes compression fracture", () => {
  const state: EngineState = {
    joints: [
      { id: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 50, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [{ id: 1, a: 1, b: 2, materialId: "strut", restLength: 150, damage: 0, stress: 0, compressionCapacity: 260, snapped: false }],
    bending: [], loads: [], gravity: { x: 0, y: 0 }, solverIterations: 8, time: 0, tick: 0, seed: 12345, failure: "none",
  };
  const result = stepStructural(state);
  assert.ok(result.events.some((event) => event.reason === "compression"));
  assert.equal(result.state.members[0]!.snapped, true);
  finiteState(result.state);
});
