import test from "node:test";
import assert from "node:assert/strict";
import { angleAt, angleGradient } from "../src/core/physics/angle.ts";

const close = (a: number, b: number, tol = 2e-5) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

function finiteDifference(points: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }], index: number, axis: "x" | "y") {
  const h = 1e-5;
  const plus = points.map((point) => ({ ...point }));
  const minus = points.map((point) => ({ ...point }));
  plus[index]![axis] += h;
  minus[index]![axis] -= h;
  return (angleAt(plus[1]!, plus[0]!, plus[2]!) - angleAt(minus[1]!, minus[0]!, minus[2]!)) / (2 * h);
}

test("angle gradients match finite differences horizontal", () => {
  const points = [{ x: -50, y: 0 }, { x: 0, y: 0 }, { x: 50, y: 30 }] as const;
  const mutable = points.map((p) => ({ ...p })) as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
  const grad = angleGradient(mutable[0]!, mutable[1]!, mutable[2]!);
  for (let i = 0; i < 3; i++) for (const axis of ["x", "y"] as const) close(grad[i]![axis], finiteDifference(mutable, i, axis));
});

test("angle gradients match finite differences diagonal and asymmetric", () => {
  const points = [{ x: -37, y: 41 }, { x: 8, y: -13 }, { x: 91, y: 23 }] as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
  const grad = angleGradient(points[0]!, points[1]!, points[2]!);
  for (let i = 0; i < 3; i++) for (const axis of ["x", "y"] as const) close(grad[i]![axis], finiteDifference(points, i, axis));
});

test("reversing endpoints changes only endpoint gradient assignment consistently", () => {
  const a = { x: -30, y: 10 }, b = { x: 0, y: 0 }, c = { x: 40, y: 20 };
  const forward = angleGradient(a, b, c);
  const reversed = angleGradient(c, b, a);
  close(forward[0]!.x, reversed[2]!.x);
  close(forward[0]!.y, reversed[2]!.y);
  close(forward[2]!.x, reversed[0]!.x);
  close(forward[2]!.y, reversed[0]!.y);
});
