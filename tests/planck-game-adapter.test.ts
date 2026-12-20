import test from "node:test";
import assert from "node:assert/strict";
import { PlanckGameAdapter } from "../src/core/physics/planck-game-adapter.ts";
import type { Joint, Member } from "../src/game/model.ts";
import type { Cargo } from "../src/game/physics.ts";

function fixture() {
  const joints: Joint[] = [
    { id: 1, x: 250, y: 360, fixed: true, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
    { id: 2, x: 500, y: 360, fixed: false, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
    { id: 3, x: 750, y: 360, fixed: true, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
  ];
  const members: Member[] = [
    { id: 10, a: 1, b: 2, kind: "road", rest: 250, cost: 100, weight: 22, stress: 0, stressType: "tension", snapped: false, damage: 0 },
    { id: 11, a: 2, b: 3, kind: "road", rest: 250, cost: 100, weight: 22, stress: 0, stressType: "tension", snapped: false, damage: 0 },
  ];
  const cargo: Cargo = { x: 208, y: 346.5, vy: 0, vx: 0, grounded: true, speed: 87, load: 1, kind: "cart", stopped: false, active: true, angle: 0, suspension: 0, wheelRotation: 0, startX: 208, startY: 346.5 };
  return { joints, members, cargo };
}

test("Planck game adapter initializes and steps isolated live-like state", () => {
  const { joints, members, cargo } = fixture();
  const adapter = new PlanckGameAdapter(joints, members, cargo, { bridgeY: 360, left: 250, right: 750, groundY: 510 });
  adapter.setThrottle(1);
  for (let i = 0; i < 60; i++) adapter.step(1 / 120);
  assert.ok(Number.isFinite(cargo.x) && Number.isFinite(cargo.y));
  assert.ok(joints.every((joint) => Number.isFinite(joint.x) && Number.isFinite(joint.y)));
});

test("Planck game adapter reset/recreate has independent worlds", () => {
  const a = fixture();
  const b = fixture();
  const first = new PlanckGameAdapter(a.joints, a.members, a.cargo, { bridgeY: 360, left: 250, right: 750, groundY: 510 });
  const second = new PlanckGameAdapter(b.joints, b.members, b.cargo, { bridgeY: 360, left: 250, right: 750, groundY: 510 });
  first.step(1 / 120);
  second.step(1 / 120);
  assert.notEqual(first.world, second.world);
  assert.ok(Number.isFinite(a.cargo.x) && Number.isFinite(b.cargo.x));
});
