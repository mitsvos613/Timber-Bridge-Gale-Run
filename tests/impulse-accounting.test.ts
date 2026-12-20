import test from "node:test";
import assert from "node:assert/strict";
import { accountImpulseBodies } from "../src/core/physics/impulse-accounting.ts";
import { applyNormalAndFriction } from "../src/core/physics/impulse-contacts.ts";

test("elastic central impulse exchanges momentum and remains finite", () => {
  const a = { mass: 1, inertia: 1, position: { x: 0, y: 0 }, velocity: { x: 10, y: 0 }, angularVelocity: 0 };
  const b = { mass: 1, inertia: 1, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, angularVelocity: 0 };
  applyNormalAndFriction({ a, b, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: -1, y: 0 }, restitution: 1, friction: 0 });
  const accounting = accountImpulseBodies([a, b]);
  assert.equal(accounting.finite, true);
  assert.ok(Math.abs(accounting.linear.x - 10) < 1e-8);
});

test("friction dissipates tangential kinetic rather than increasing finite accounting", () => {
  const a = { mass: 2, inertia: 1, position: { x: 0, y: 0 }, velocity: { x: 5, y: 10 }, angularVelocity: 0 };
  const before = accountImpulseBodies([a]);
  applyNormalAndFriction({ a, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: 0, y: -1 }, restitution: 0, friction: 0.5 });
  const after = accountImpulseBodies([a]);
  assert.equal(after.finite, true);
  assert.ok(after.translationalKinetic <= before.translationalKinetic + 1e-8);
});
