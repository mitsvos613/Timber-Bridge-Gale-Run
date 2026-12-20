import test from "node:test";
import assert from "node:assert/strict";
import {
  stepBridge,
  type BridgeBounds,
  type Cargo,
} from "../src/game/physics.ts";
import type { Joint, Member, Sector } from "../src/game/model.ts";

const sector: Sector = {
  name: "Characterisation",
  subtitle: "Headless physics fixture",
  budget: 1000,
  par: 500,
  cart: "cart",
  load: 1,
  reward: 0,
  span: 500,
};

const bounds: BridgeBounds = {
  left: 250,
  right: 750,
  groundY: 500,
  leftPlatformY: 360,
  rightPlatformY: 360,
  leftOuterY: 374,
  rightOuterY: 374,
};

function joint(id: number, x: number, y: number, fixed = false): Joint {
  return { id, x, y, fixed, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false };
}

function member(id: number, a: number, b: number, kind: Member["kind"] = "deck", rest = 100): Member {
  return { id, a, b, kind, rest, cost: 1, weight: 1, stress: 0, stressType: "tension", snapped: false, damage: 0 };
}

function cargo(x = 500, y = 346.5): Cargo {
  return {
    x,
    y,
    vy: 0,
    vx: 69.6,
    grounded: true,
    speed: 87,
    load: 1,
    kind: "cart",
    stopped: false,
    active: true,
    angle: 0,
    suspension: 0,
    wheelRotation: 0,
    startX: x,
    startY: y,
  };
}

function assertFiniteState(joints: Joint[], members: Member[], vehicle: Cargo): void {
  for (const point of [...joints, vehicle]) {
    for (const value of [point.x, point.y]) assert.ok(Number.isFinite(value), `non-finite position ${value}`);
  }
  for (const item of members) {
    assert.ok(Number.isFinite(item.stress), `non-finite stress ${item.stress}`);
  }
}

test("two fixed anchors connected by a member remain fixed", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 750, 360, true)];
  const members = [member(1, 1, 2, "deck", 500)];
  const vehicle = cargo();

  for (let i = 0; i < 120; i++) {
    stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);
  }

  assert.deepEqual(joints.map(({ x, y }) => [x, y]), [[250, 360], [750, 360]]);
  assert.ok(joints.every((item) => item.fixed));
  assertFiniteState(joints, members, vehicle);
});

test("tension force direction pulls a free endpoint toward an anchor", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 350, 360, false)];
  const members = [member(1, 1, 2, "deck", 50)];
  const vehicle = cargo(100, 346.5);

  stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);

  assert.ok(joints[1]!.vx < 0, `expected leftward tension velocity, got ${joints[1]!.vx}`);
  assert.ok(joints[1]!.vy > 0, "gravity should remain part of the isolated fixture");
});

test("compression force direction pushes a free endpoint away from an anchor", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 300, 360, false)];
  const members = [member(1, 1, 2, "deck", 100)];
  const vehicle = cargo(100, 346.5);

  stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);

  assert.ok(joints[1]!.vx > 0, `expected rightward compression velocity, got ${joints[1]!.vx}`);
});

test("simple deck bridge with fixed anchors accepts a known cargo load", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 360, true)];
  const members = [
    member(1, 1, 2, "road", 250),
    member(2, 2, 3, "road", 250),
  ];
  const vehicle = cargo(500, 346.5);

  for (let i = 0; i < 30; i++) {
    stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);
  }

  assert.ok(joints.every((item) => Number.isFinite(item.x) && Number.isFinite(item.y)));
  assert.ok(members.every((item) => Number.isFinite(item.stress)));
  assert.ok(vehicle.x > 500);
});

test("vehicle wheels travel across a flat deck", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 500, 360), joint(3, 750, 360, true)];
  const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
  const vehicle = cargo(500, 346.5);

  stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);

  assert.ok(Math.abs(vehicle.angle) < 0.01, `flat deck angle should remain near zero, got ${vehicle.angle}`);
  assert.ok(vehicle.x > 500);
  assertFiniteState(joints, members, vehicle);
});

test("vehicle wheels travel across a sloped deck", () => {
  const joints = [joint(1, 250, 350, true), joint(2, 500, 350), joint(3, 750, 370, true)];
  const members = [member(1, 1, 2, "road", 250), member(2, 2, 3, "road", 250)];
  const vehicle = cargo(500, 336.5);

  stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);

  assert.ok(Number.isFinite(vehicle.angle));
  assert.ok(vehicle.x > 500);
  assertFiniteState(joints, members, vehicle);
});

test("vehicle encountering a gap reports a fall", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 450, 360), joint(3, 550, 360), joint(4, 750, 360, true)];
  const members = [member(1, 1, 2, "road", 200), member(2, 3, 4, "road", 200)];
  const vehicle = cargo(500, 346.5);

  const result = stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);

  assert.equal(result.fell, true);
  assert.equal(vehicle.stopped, true);
});

test("member exceeding its failure limit becomes snapped", () => {
  const joints = [joint(1, 250, 360, true), joint(2, 350, 360, true)];
  const members = [member(1, 1, 2, "road", 50)];
  const vehicle = cargo(100, 346.5);

  let result;
  for (let i = 0; i < 60 && !vehicle.stopped; i++) {
    result = stepBridge(joints, members, vehicle, sector, bounds, 1 / 120, 0, 0);
  }

  assert.ok(result);
  assert.equal(members[0]!.snapped, true, "over-limit member should snap in the fixture");
  assertFiniteState(joints, members, vehicle);
});
