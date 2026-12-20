import test from "node:test";
import assert from "node:assert/strict";
import { applyNormalAndFriction, normalImpulse, relativeNormalVelocity } from "../src/core/physics/impulse-contacts.ts";

const close = (a: number, b: number, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("falling body normal impulse removes downward speed against static surface", () => {
  const body = { mass: 2, inertia: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 10 }, angularVelocity: 0 };
  const contact = { a: body, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: 0, y: -1 }, restitution: 0, friction: 0 };
  close(normalImpulse(contact), 20);
  applyNormalAndFriction(contact);
  close(body.velocity.y, 0);
});

test("separating body receives no normal impulse", () => {
  const body = { mass: 2, inertia: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: -5 }, angularVelocity: 0 };
  const contact = { a: body, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: 0, y: -1 }, restitution: 0.5, friction: 0 };
  assert.equal(normalImpulse(contact), 0);
});

test("central equal masses elastic impact momentum is exchanged", () => {
  const a = { mass: 1, inertia: 1, position: { x: 0, y: 0 }, velocity: { x: 10, y: 0 }, angularVelocity: 0 };
  const b = { mass: 1, inertia: 1, position: { x: 1, y: 0 }, velocity: { x: 0, y: 0 }, angularVelocity: 0 };
  const contact = { a, b, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: -1, y: 0 }, restitution: 1, friction: 0 };
  close(relativeNormalVelocity(contact), -10);
  applyNormalAndFriction(contact);
  close(a.velocity.x, 0); close(b.velocity.x, 10);
});

test("off-centre normal impulse produces opposing angular velocity", () => {
  const a = { mass: 2, inertia: 2, position: { x: 0, y: 0 }, velocity: { x: 0, y: 10 }, angularVelocity: 0 };
  const contact = { a, ra: { x: 2, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: 0, y: -1 }, restitution: 0, friction: 0 };
  applyNormalAndFriction(contact);
  assert.ok(a.angularVelocity !== 0);
});

test("friction impulse opposes tangential relative velocity and is bounded", () => {
  const a = { mass: 2, inertia: 2, position: { x: 0, y: 0 }, velocity: { x: 5, y: 10 }, angularVelocity: 0 };
  const b = { mass: 2, inertia: 2, position: { x: 0, y: 1 }, velocity: { x: 0, y: 0 }, angularVelocity: 0 };
  const contact = { a, b, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: 0, y: -1 }, restitution: 0, friction: 0.5 };
  const result = applyNormalAndFriction(contact);
  assert.ok(Math.abs(result.tangent) <= 0.5 * result.normal + 1e-8);
  assert.ok(a.velocity.x >= -1e-8);
});

test("frictionless contact tangent impulse is zero", () => {
  const a = { mass: 2, inertia: 2, position: { x: 0, y: 0 }, velocity: { x: 5, y: 10 }, angularVelocity: 0 };
  const contact = { a, ra: { x: 0, y: 0 }, rb: { x: 0, y: 0 }, normal: { x: 0, y: -1 }, restitution: 0, friction: 0 };
  const result = applyNormalAndFriction(contact);
  close(result.tangent, 0);
});
