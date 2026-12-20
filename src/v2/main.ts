import "./styles.css";
import { V2PlanckWorld, V2_FIXED_DT } from "./world.ts";
import { V2_MATERIALS } from "./materials.ts";
import { V2Renderer } from "./renderer.ts";
import type { ConstructionState, MaterialId, WorldSnapshot } from "./types.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#v2-game")!;
const ctx = canvas.getContext("2d")!;
const renderer = new V2Renderer();

const construction: ConstructionState = {
  joints: [{ id: 1, x: -7.5, y: 0, fixed: true }, { id: 2, x: -2.5, y: 0, fixed: false }, { id: 3, x: 2.5, y: 0, fixed: false }, { id: 4, x: 7.5, y: 0, fixed: true }],
  members: [{ id: 1, a: 1, b: 2, material: "timber" }, { id: 2, a: 2, b: 3, material: "timber" }, { id: 3, a: 3, b: 4, material: "timber" }],
  budget: 100,
  spend: 0,
};

let selectedMaterial: MaterialId = "timber";
let selectedJoint: number | undefined;
let world: V2PlanckWorld | undefined;
let snapshot: WorldSnapshot | undefined;
let accumulator = 0;
let throttle = 0;
let last = performance.now();

function recalcSpend(): void {
  construction.spend = construction.members.reduce((sum, member) => {
    const a = construction.joints.find((joint) => joint.id === member.a)!;
    const b = construction.joints.find((joint) => joint.id === member.b)!;
    return sum + Math.max(1, Math.hypot(b.x - a.x, b.y - a.y) * V2_MATERIALS[member.material].costPerUnit);
  }, 0);
}
recalcSpend();

const hud = document.createElement("div");
hud.style.cssText = "position:fixed;left:12px;top:12px;color:white;font:14px sans-serif;z-index:2";
document.body.append(hud);

function updateHud(): void {
  hud.innerHTML = `<b>V2 Foundation</b><br>Material: ${V2_MATERIALS[selectedMaterial].label}<br>Spend: ${construction.spend.toFixed(1)} / ${construction.budget}<br>Click empty grid to place joint; click two joints to add member; Start to simulate.`;
}
updateHud();

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
window.addEventListener("resize", resize); resize();

function worldToScreen(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const zoom = 55;
  return { x: (event.clientX - rect.left - rect.width / 2) / zoom, y: -(event.clientY - rect.top - rect.height * 0.72) / zoom };
}

canvas.addEventListener("pointerdown", (event) => {
  if (world) return;
  const point = worldToScreen(event);
  const nearest = construction.joints
    .map((joint) => ({ joint, distance: Math.hypot(joint.x - point.x, joint.y - point.y) }))
    .sort((a, b) => a.distance - b.distance)[0];
  if (nearest && nearest.distance < 0.5) {
    if (selectedJoint === undefined) selectedJoint = nearest.joint.id;
    else if (selectedJoint !== nearest.joint.id) {
      const exists = construction.members.some((member) => (member.a === selectedJoint && member.b === nearest.joint.id) || (member.b === selectedJoint && member.a === nearest.joint.id));
      if (!exists) construction.members.push({ id: construction.members.reduce((max, member) => Math.max(max, member.id), 0) + 1, a: selectedJoint, b: nearest.joint.id, material: selectedMaterial });
      selectedJoint = undefined;
      recalcSpend(); updateHud();
    }
    return;
  }
  const id = construction.joints.reduce((max, joint) => Math.max(max, joint.id), 0) + 1;
  construction.joints.push({ id, x: Math.round(point.x), y: Math.round(point.y), fixed: false });
  updateHud();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "1") selectedMaterial = "timber";
  if (event.key === "2") selectedMaterial = "reinforced";
  if (event.key === "3") selectedMaterial = "steel";
  if (event.key === "ArrowRight") throttle = 1;
  if (event.key === "ArrowLeft") throttle = -1;
  if (event.key.toLowerCase() === "r") { world = undefined; snapshot = undefined; throttle = 0; }
  updateHud();
});
window.addEventListener("keyup", (event) => { if (event.key === "ArrowRight" || event.key === "ArrowLeft") throttle = 0; });

const controls = document.createElement("div");
controls.style.cssText = "position:fixed;right:12px;top:12px;z-index:2";
controls.innerHTML = '<button id="start-v2">Start</button><button id="reset-v2">Reset</button><button id="timber-v2">Timber</button><button id="reinforced-v2">Reinforced</button><button id="steel-v2">Steel</button>';
document.body.append(controls);
controls.querySelector("#start-v2")!.addEventListener("click", () => { if (!world) world = new V2PlanckWorld(construction); });
controls.querySelector("#reset-v2")!.addEventListener("click", () => { world = undefined; snapshot = undefined; throttle = 0; });
controls.querySelector("#timber-v2")!.addEventListener("click", () => { selectedMaterial = "timber"; updateHud(); });
controls.querySelector("#reinforced-v2")!.addEventListener("click", () => { selectedMaterial = "reinforced"; updateHud(); });
controls.querySelector("#steel-v2")!.addEventListener("click", () => { selectedMaterial = "steel"; updateHud(); });

function frame(now: number): void {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  if (world) {
    accumulator = Math.min(0.1, accumulator + dt);
    while (accumulator >= V2_FIXED_DT) {
      world.setThrottle(throttle);
      world.step(V2_FIXED_DT);
      accumulator -= V2_FIXED_DT;
    }
    snapshot = world.snapshot();
  }
  renderer.draw(ctx, construction, snapshot);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
