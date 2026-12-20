import test from "node:test";
import assert from "node:assert/strict";
import { V2PlanckWorld, V2_FIXED_DT } from "../src/v2/world.ts";
import type { ConstructionState } from "../src/v2/types.ts";

function construction(): ConstructionState {
  return {
    joints: [{ id: 1, x: -7.5, y: 0, fixed: true }, { id: 2, x: 0, y: 0, fixed: false }, { id: 3, x: 7.5, y: 0, fixed: true }],
    members: [{ id: 1, a: 1, b: 2, material: "timber" }, { id: 2, a: 2, b: 3, material: "reinforced" }],
    budget: 100,
    spend: 20,
  };
}

test("V2 construction creates a Planck world with members and vehicle", () => {
  const state = construction();
  const world = new V2PlanckWorld(state);
  assert.ok(world.world.getBodyCount() >= 5);
  assert.equal(world.snapshot().members.length, 2);
  assert.equal(world.snapshot().wheels.length, 2);
});

test("V2 world fixed step remains finite and deterministic", () => {
  const run = () => {
    const world = new V2PlanckWorld(construction());
    for (let i = 0; i < 120; i++) world.step(V2_FIXED_DT);
    return world.snapshot();
  };
  const a = run();
  const b = run();
  assert.deepEqual(a, b);
  assert.ok([...a.joints, ...a.members, ...a.wheels, a.chassis].every((body) => Number.isFinite(body.x) && Number.isFinite(body.y)));
});

test("V2 world invalid construction cannot create member with missing joint", () => {
  const state = construction();
  state.members.push({ id: 3, a: 1, b: 99, material: "steel" });
  const world = new V2PlanckWorld(state);
  assert.equal(world.snapshot().members.length, 2);
});
