import { createPlanckBridgePrototype, stepPlanckBridge, type PlanckPrototypeState } from "./planck-bridge";

const canvas = document.querySelector<HTMLCanvasElement>("#preview")!;
const context = canvas.getContext("2d")!;
const status = document.querySelector<HTMLSpanElement>("#status")!;
let state: PlanckPrototypeState = createPlanckBridgePrototype();
const materialSelect = document.querySelector<HTMLSelectElement>("#material")!;
const sectionsSelect = document.querySelector<HTMLSelectElement>("#sections")!;

function resetPrototype(): void {
  state = createPlanckBridgePrototype({
    material: materialSelect.value as "timber" | "reinforced" | "steel",
    bridgeSections: Number(sectionsSelect.value),
  });
}
let throttle = 0;
let braking = false;

document.querySelector("#drive")!.addEventListener("pointerdown", () => { throttle = 1; });
document.querySelector("#drive")!.addEventListener("pointerup", () => { throttle = 0; });
document.querySelector("#brake")!.addEventListener("pointerdown", () => { braking = true; });
document.querySelector("#brake")!.addEventListener("pointerup", () => { braking = false; });
document.querySelector("#reset")!.addEventListener("click", resetPrototype);
materialSelect.addEventListener("change", resetPrototype);
sectionsSelect.addEventListener("change", resetPrototype);

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

function screen(position: { x: number; y: number }): { x: number; y: number } {
  const scale = Math.min(canvas.width / 32, canvas.height / 18);
  return { x: canvas.width / 2 + position.x * scale, y: canvas.height * 0.72 - position.y * scale };
}

function frame(): void {
  const snapshot = stepPlanckBridge(state, 1 / 120, { throttle, brake: braking, speed: 18 });
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#111827";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#9ca3af";
  context.lineWidth = 3;
  context.beginPath();
  for (const block of snapshot.bridge) {
    const p = screen(block);
    context.moveTo(p.x - 22, p.y);
    context.lineTo(p.x + 22, p.y);
  }
  context.stroke();
  context.fillStyle = "#d97706";
  for (const block of snapshot.bridge) {
    const p = screen(block);
    context.save(); context.translate(p.x, p.y); context.rotate(-block.angle);
    context.fillRect(-22, -3, 44, 6); context.restore();
  }
  context.fillStyle = "#60a5fa";
  for (const wheel of snapshot.wheels) {
    const p = screen(wheel);
    context.beginPath(); context.arc(p.x, p.y, 10, 0, Math.PI * 2); context.fill();
  }
  const chassis = screen(snapshot.chassis);
  context.fillStyle = "#ef4444";
  context.fillRect(chassis.x - 18, chassis.y - 8, 36, 16);
  status.textContent = snapshot.brokenWeakJoint ? "Weak joint broken" : `tick ${snapshot.tick}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
