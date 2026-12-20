import test from "node:test";
import assert from "node:assert/strict";
import type { Joint, Member } from "../src/game/model.ts";
import type { Cargo } from "../src/game/physics.ts";
import { legacyStructureToEngine, engineStateToRenderer, legacyCargoToVehicle } from "../src/core/physics/integration.ts";
import { resolvePhysicsEngine } from "../src/core/physics/engine-switch.ts";

function joints(): Joint[] { return [
  { id: 1, x: 250, y: 360, fixed: true, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
  { id: 2, x: 500, y: 380, fixed: false, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
  { id: 3, x: 750, y: 360, fixed: true, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
]; }
function members(): Member[] { return [
  { id: 10, a: 1, b: 2, kind: "road", rest: 251, cost: 20, weight: 1, stress: 0.2, stressType: "tension", snapped: false, damage: 0.1 },
  { id: 11, a: 2, b: 3, kind: "twinCable", rest: 251, cost: 30, weight: 1, stress: 0.1, stressType: "tension", snapped: false, damage: 0 },
]; }
function cargo(): Cargo { return { x: 500, y: 346.5, vy: 0, vx: 69.6, grounded: true, speed: 87, load: 1, kind: "cart", stopped: false, active: true, angle: 0, suspension: 0, wheelRotation: 0, startX: 500, startY: 346.5 }; }

test("legacy structure converts to standalone state with identities and supports", () => {
  const result = legacyStructureToEngine({ joints: joints(), members: members() });
  assert.equal(result.diagnostics.supported, true);
  assert.deepEqual(result.state.joints.map((joint) => [joint.id, joint.fixed, joint.position]), [[1, true, { x: 250, y: 360 }], [2, false, { x: 500, y: 380 }], [3, true, { x: 750, y: 360 }]]);
  assert.deepEqual(result.state.members.map((member) => [member.id, member.a, member.b, member.materialId]), [[10, 1, 2, "road"], [11, 2, 3, "twinCable"]]);
});

test("invalid structure conversion reports missing endpoints", () => {
  const membersSnapshot = members(); membersSnapshot[0]!.b = 99;
  const result = legacyStructureToEngine({ joints: joints(), members: membersSnapshot });
  assert.equal(result.diagnostics.supported, false);
  assert.ok(result.diagnostics.warnings.some((warning) => warning.includes("missing joint")));
});

test("standalone state converts safely to renderer positions", () => {
  const converted = legacyStructureToEngine({ joints: joints(), members: members() }).state;
  converted.joints[1]!.position = { x: 501, y: 379 };
  converted.members[1]!.snapped = true;
  assert.deepEqual(engineStateToRenderer(converted).joints.find((joint) => joint.id === 2)?.position, { x: 501, y: 379 });
  assert.deepEqual(engineStateToRenderer(converted).snappedMemberIds, [11]);
});

test("legacy cargo converts to standalone vehicle", () => {
  const vehicle = legacyCargoToVehicle(cargo());
  assert.equal(vehicle.chassis.position.x, 500);
  assert.deepEqual(vehicle.wheels.map((wheel) => wheel.position.x), [481, 519]);
  assert.ok(vehicle.wheels.every((wheel) => Number.isFinite(wheel.position.y)));
});

test("physics engine switch defaults to legacy and blocks unvalidated standalone live use", () => {
  assert.deepEqual(resolvePhysicsEngine({ development: false, search: "", couplingValidated: true }), { requested: "legacy", active: "legacy" });
  assert.equal(resolvePhysicsEngine({ development: true, search: "?physics=standalone", couplingValidated: false }).active, "legacy");
  assert.equal(resolvePhysicsEngine({ development: true, search: "?physics=standalone", couplingValidated: true }).active, "standalone");
});

test("Planck is dev-only and requires explicit coupling validation", () => {
  assert.equal(resolvePhysicsEngine({ development: false, search: "?physics=planck", couplingValidated: true }).active, "legacy");
  assert.equal(resolvePhysicsEngine({ development: true, search: "?physics=planck", couplingValidated: false }).active, "legacy");
  assert.equal(resolvePhysicsEngine({ development: true, search: "?physics=planck", couplingValidated: true }).active, "planck");
});

test("CartGame Planck activation is disabled until adapter authority is proven", () => {
  assert.equal(resolvePhysicsEngine({ development: true, search: "?physics=planck", couplingValidated: false }).active, "legacy");
});

test("engine switching reset is explicit in cart game contract", () => {
  const first = resolvePhysicsEngine({ development: true, search: "", couplingValidated: false });
  const second = resolvePhysicsEngine({ development: true, search: "?physics=standalone", couplingValidated: false });
  assert.notDeepEqual(first, second);
  assert.equal(second.active, "legacy");
});
