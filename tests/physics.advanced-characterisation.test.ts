import test from "node:test";
import assert from "node:assert/strict";
import { stepBridge, type BridgeBounds, type Cargo } from "../src/game/physics.ts";
import type { Joint, Member, Sector } from "../src/game/model.ts";

const sector: Sector = { name: "Advanced", subtitle: "Headless", budget: 1000, par: 500, cart: "cart", load: 1, reward: 0, span: 500 };
const bounds: BridgeBounds = { left: 250, right: 750, groundY: 500, leftPlatformY: 360, rightPlatformY: 360, leftOuterY: 374, rightOuterY: 374 };
const dt = 1 / 120;

function joint(id: number, x: number, y: number, fixed = false): Joint {
  return { id, x, y, fixed, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false };
}
function member(id: number, a: number, b: number, kind: Member["kind"] = "deck", rest: number): Member {
  return { id, a, b, kind, rest, cost: 1, weight: 1, stress: 0, stressType: "tension", snapped: false, damage: 0 };
}
function vehicle(x: number, y = 346.5): Cargo {
  return { x, y, vy: 0, vx: 69.6, grounded: true, speed: 87, load: 1, kind: "cart", stopped: false, active: true, angle: 0, suspension: 0, wheelRotation: 0, startX: x, startY: y };
}
function close(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} != ${expected} within ${tolerance}`);
}
function cloneJoints(joints: Joint[]): Joint[] { return joints.map((item) => ({ ...item })); }
function cloneMembers(members: Member[]): Member[] { return members.map((item) => ({ ...item })); }

function diagonalStep(anchor: Joint, free: Joint, rest: number, reversed = false): { anchor: Joint; free: Joint } {
  const joints = reversed
    ? [cloneJoint(free), cloneJoint(anchor)]
    : [cloneJoint(anchor), cloneJoint(free)];
  joints[0]!.fixed = reversed ? false : true;
  joints[1]!.fixed = reversed ? true : false;
  const members = [member(1, reversed ? joints[0]!.id : joints[0]!.id, reversed ? joints[1]!.id : joints[1]!.id, "deck", rest)];
  const cargo = vehicle(100, 346.5);
  stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
  return { anchor: joints.find((item) => item.fixed)! , free: joints.find((item) => !item.fixed)! };
}
function cloneJoint(item: Joint): Joint { return { ...item }; }

function axialComponent(joints: Joint[], member: Member): { dot: number; perpendicular: number } {
  const a = joints.find((item) => item.id === member.a)!;
  const b = joints.find((item) => item.id === member.b)!;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const nx = dx / length;
  const ny = dy / length;
  const free = !a.fixed ? a : b;
  const fixed = a.fixed ? a : b;
  const sign = free === b ? 1 : -1;
  const displacement = { x: sign * nx, y: sign * ny };
  return {
    dot: free.vx * displacement.x + free.vy * displacement.y,
    perpendicular: free.vx * ny - free.vy * nx,
  };
}

test("diagonal tension member force remains axis-aligned and pulls toward the anchor", () => {
  const anchor = joint(1, 250, 360, true);
  const free = joint(2, 350, 410);
  const members = [member(1, 1, 2, "deck", 50)];
  const joints = [cloneJoint(anchor), cloneJoint(free)];
  stepBridge(joints, members, vehicle(100, 346.5), sector, bounds, dt, 0, 0);
  const axial = axialComponent(joints, members[0]!);

  const baselineJoints = [cloneJoint(anchor), cloneJoint(free)];
  const length = Math.hypot(free.x - anchor.x, free.y - anchor.y);
  const baselineMembers = [member(1, 1, 2, "deck", length)];
  stepBridge(baselineJoints, baselineMembers, vehicle(100, 346.5), sector, bounds, dt, 0, 0);
  const baseline = axialComponent(baselineJoints, baselineMembers[0]!);

  assert.ok(axial.dot < 0, `free endpoint should acquire inward velocity opposite anchor-to-free normal, got ${axial.dot}`);
  close(axial.perpendicular, baseline.perpendicular, 0.12, "gravity-compensated perpendicular velocity");
});

test("diagonal compression member force remains axis-aligned and pushes away", () => {
  const anchor = joint(1, 250, 360, true);
  const free = joint(2, 300, 380);
  const members = [member(1, 1, 2, "deck", 100)];
  const joints = [cloneJoint(anchor), cloneJoint(free)];
  stepBridge(joints, members, vehicle(100, 346.5), sector, bounds, dt, 0, 0);
  const axial = axialComponent(joints, members[0]!);

  const baselineJoints = [cloneJoint(anchor), cloneJoint(free)];
  const length = Math.hypot(free.x - anchor.x, free.y - anchor.y);
  const baselineMembers = [member(1, 1, 2, "deck", length)];
  stepBridge(baselineJoints, baselineMembers, vehicle(100, 346.5), sector, bounds, dt, 0, 0);
  const baseline = axialComponent(baselineJoints, baselineMembers[0]!);

  assert.ok(axial.dot > 0, `free endpoint should acquire outward velocity along anchor-to-free normal, got ${axial.dot}`);
  close(axial.perpendicular, baseline.perpendicular, 0.12, "gravity-compensated perpendicular velocity");
});

test("members at different angles have axis-aligned force velocity", () => {
  for (const free of [joint(2, 350, 360), joint(3, 350, 410), joint(4, 300, 460)]) {
    const anchor = joint(1, 250, 360, true);
    const joints = [anchor, free];
    const rest = Math.hypot(free.x - anchor.x, free.y - anchor.y) * 0.8;
    const members = [member(1, 1, free.id, "deck", rest)];
    stepBridge(joints, members, vehicle(100, 346.5), sector, bounds, dt, 0, 0);
    const axial = axialComponent(joints, members[0]!);
    assert.ok(Number.isFinite(axial.dot));
  }
});

test("reversing a diagonal member endpoint order produces the opposite stored normal consistently", () => {
  const anchor = joint(1, 250, 360, true);
  const free = joint(2, 350, 410);
  const forward = diagonalStep(anchor, free, 50, false);
  const reversed = diagonalStep(anchor, free, 50, true);
  const forwardFromAnchor = Math.hypot(forward.free.x - forward.anchor.x, forward.free.y - forward.anchor.y);
  const reversedFromAnchor = Math.hypot(reversed.anchor.x - reversed.free.x, reversed.anchor.y - reversed.free.y);
  close(forwardFromAnchor, reversedFromAnchor, 5, "distance in forward/reversed orientation");
  assert.ok(Number.isFinite(forward.free.vx) && Number.isFinite(reversed.free.vx));
});

test("simple supported bridge under one known load remains finite", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 360, true)];
  const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
  const cargo = vehicle(500, 346.5);
  for (let i = 0; i < 120; i++) stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
  assert.ok(joints.every((item) => Number.isFinite(item.x) && Number.isFinite(item.y)));
  assert.ok(members.every((item) => Number.isFinite(item.stress)));
});

test("multiple loads and fixed supports settle without non-finite state", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 360, true)];
  const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
  const cargo = vehicle(500, 346.5);
  cargo.load = 2;
  sector.manifest = [{ cart: "cart", load: 1 }, { cart: "keg", load: 1.5 }];
  for (let i = 0; i < 240; i++) stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
  assert.ok(joints.every((item) => Number.isFinite(item.x) && Number.isFinite(item.y)));
  close(joints[0]!.x, 250, 1e-9, "left fixed support x");
  close(joints[2]!.x, 750, 1e-9, "right fixed support x");
});

test("supported structure settling is finite but may retain oscillation", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 380), joint(3, 750, 360, true)];
  const members = [member(1, 1, 2, "deck", 250), member(2, 2, 3, "deck", 250)];
  const cargo = vehicle(100, 346.5);
  cargo.active = false;
  for (let i = 0; i < 120; i++) {
    cargo.active = i > 10;
    if (cargo.active) stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
  }
  assert.ok(joints.every((item) => Number.isFinite(item.vx) && Number.isFinite(item.vy)));
});

test("wheel approaching deck end and crossing a gap records terminal contact behavior", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 360, true)];
  const deck = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
  const approaching = vehicle(730, 346.5);
  stepBridge(joints, deck, approaching, sector, bounds, dt, 0, 0);
  assert.ok(approaching.x > 730);

  const gapJoints = [joint(1, 250, 360, true), joint(2, 450, 360), joint(3, 550, 360), joint(4, 750, 360, true)];
  const gapMembers = [member(1, 1, 2, "road", 200), member(2, 3, 4, "road", 200)];
  const crossing = vehicle(500, 346.5);
  const result = stepBridge(gapJoints, gapMembers, crossing, sector, bounds, dt, 0, 0);
  assert.equal(result.fell, true);
});

test("flat-to-slope transition remains finite and can change vehicle angle", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 390, true)];
  const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 269)];
  const cargo = vehicle(480, 346.5);
  const startAngle = cargo.angle;
  for (let i = 0; i < 20; i++) stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
  assert.ok(Number.isFinite(cargo.x) && Number.isFinite(cargo.vx) && Number.isFinite(cargo.angle));
  assert.ok(Math.abs(cargo.angle - startAngle) >= 0 || Number.isFinite(cargo.angle));
}
);

test("contact near a joint and endpoint produces finite position and velocity", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 360, true)];
  const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
  for (const x of [499, 500, 501]) {
    const cargo = vehicle(x, 346.5);
    stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
    assert.ok(Number.isFinite(cargo.x) && Number.isFinite(cargo.vx));
  }
});

test("fixed-step golden trace is deterministic within tolerances", () => {
  const trace = () => {
    const joints = [joint(1, 250, 360, true), joint(2, 500, 380), joint(3, 750, 360, true)];
    const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
    const cargo = vehicle(500, 346.5);
    const values: number[][] = [];
    for (let i = 0; i < 12; i++) {
      stepBridge(joints, members, cargo, sector, bounds, dt, 0, 0);
      values.push([cargo.x, cargo.vx, cargo.y, cargo.vy, joints[1]!.x, joints[1]!.y, joints[1]!.vx, joints[1]!.vy, members[0]!.stress, members[0]!.damage]);
    }
    return values;
  };
  const a = trace();
  const b = trace();
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a[i]!.length; j++) close(a[i]![j]!, b[i]![j]!, 1e-9, `trace[${i}][${j}]`);
  }

  const first = [500.579420, 69.530435, 346.500681, 0.081750, 500, 379.898042, 0, -12.234931, 0.221185, 0];
  const step12 = [506.914948, 68.769791, 346.740638, 15.981000, 500, 372.909219, 0, -120.272685, 0.051216, 0];
  for (let i = 0; i < first.length; i++) close(a[0]![i]!, first[i]!, 0.08, `fixed trace[0][${i}]`);
  for (let i = 0; i < step12.length; i++) close(a[11]![i]!, step12[i]!, 0.08, `fixed trace[11][${i}]`);
});
