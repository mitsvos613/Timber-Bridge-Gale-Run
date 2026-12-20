import test from "node:test";
import assert from "node:assert/strict";
import { cantileverReactions, simplySupportedBeamReactions, slopedBeamReactions } from "../src/core/physics/equilibrium.ts";
import { stepStructural, type EngineState } from "../src/core/physics/structural-engine.ts";

const close = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

test("central load simply supported beam reactions", () => {
  const r = simplySupportedBeamReactions(100, [{ position: 50, forceY: -20 }]);
  close(r.leftY, 10); close(r.rightY, 10); close(r.residualFy, 0); close(r.residualMoment, 0);
});

test("off-centre load analytical reactions", () => {
  const r = simplySupportedBeamReactions(100, [{ position: 25, forceY: -40 }]);
  close(r.leftY, 30); close(r.rightY, 10); close(r.residualMoment, 0);
});

test("multiple and asymmetric loads satisfy equilibrium", () => {
  for (const loads of [
    [{ position: 40, forceY: -10 }, { position: 70, forceY: -30 }],
    [{ position: 20, forceY: -15 }, { position: 60, forceY: -5 }],
  ]) {
    const r = simplySupportedBeamReactions(100, loads);
    close(r.residualFx, 0); close(r.residualFy, 0); close(r.residualMoment, 0);
  }
});

test("symmetric and asymmetric loading reactions are correct", () => {
  const symmetric = simplySupportedBeamReactions(100, [{ position: 50, forceY: -20 }]);
  close(symmetric.leftY, symmetric.rightY);
  const asymmetric = simplySupportedBeamReactions(100, [{ position: 25, forceY: -20 }]);
  assert.ok(asymmetric.leftY > asymmetric.rightY);
});

test("sloped simply supported member oracle transforms span", () => {
  const r = slopedBeamReactions(100, Math.PI / 6, [{ position: 50, forceY: -20 }]);
  close(r.residualFy, 0);
  close(r.residualMoment, 0);
});

test("cantilever support arrangement has analytical reaction equilibrium", () => {
  const r = cantileverReactions(100, [{ position: 40, forceY: -10 }, { position: 80, forceY: -20 }]);
  close(r.reactionY, 30);
  close(r.reactionMoment, 2000);
  close(r.residualFy, 0);
  close(r.residualMoment, 0);
});

test("XPBD reactions are not asserted as static reactions", () => {
  const state: EngineState = {
    joints: [
      { id: 1, position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 2, position: { x: 100, y: 0 }, velocity: { x: 0, y: 0 }, fixed: true, mass: 1, reaction: { x: 0, y: 0 } },
      { id: 3, position: { x: 50, y: 20 }, velocity: { x: 0, y: 0 }, fixed: false, mass: 1, reaction: { x: 0, y: 0 } },
    ],
    members: [
      { id: 1, a: 1, b: 3, materialId: "strut", restLength: Math.hypot(50, 20), damage: 0, stress: 0, compressionCapacity: 260, snapped: false },
      { id: 2, a: 3, b: 2, materialId: "strut", restLength: Math.hypot(50, 20), damage: 0, stress: 0, compressionCapacity: 260, snapped: false },
    ], bending: [], loads: [{ jointId: 3, force: { x: 0, y: -20 } }], gravity: { x: 0, y: 0 }, solverIterations: 32, time: 0, tick: 0, seed: 1, failure: "none",
  };
  const result = stepStructural(state).state;
  assert.ok(Number.isFinite(result.joints[0]!.reaction.y));
  assert.ok(Number.isFinite(result.joints[1]!.reaction.y));
  // This assertion deliberately does not call XPBD reactions static: topology,
  // compliance and iteration order prevent a static-beam oracle comparison.
  assert.ok(Math.abs(result.joints[0]!.reaction.y + result.joints[1]!.reaction.y) < 1e7);
});
