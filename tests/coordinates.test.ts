import test from "node:test";
import assert from "node:assert/strict";
import { chassisLocalToWorld, legacyWorldToStandalone, standaloneToLegacyWorld, wheelContactPoint } from "../src/core/physics/coordinates.ts";

const close = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test("legacy and standalone world coordinates are identical y-down world units", () => {
  const world = { x: 250, y: 360 };
  assert.deepEqual(legacyWorldToStandalone(world), world);
  assert.deepEqual(standaloneToLegacyWorld(world), world);
});

test("chassis local wheel offsets convert correctly at zero and quarter turn", () => {
  const chassis = { x: 100, y: 200 };
  assert.deepEqual(chassisLocalToWorld(chassis, 0, { x: 20, y: 0 }), { x: 120, y: 200 });
  const quarter = chassisLocalToWorld(chassis, Math.PI / 2, { x: 20, y: 0 });
  close(quarter.x, 100); close(quarter.y, 220);
});

test("wheel contact point uses downward positive normal", () => {
  const point = wheelContactPoint({ x: 100, y: 50 }, 7.5);
  assert.deepEqual(point, { x: 100, y: 57.5 });
});
