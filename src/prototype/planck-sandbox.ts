import { createPlanckBridgePrototype, stepPlanckBridge } from "./planck-bridge";

const canvas = document.querySelector<HTMLCanvasElement>("#sandbox")!;
const context = canvas.getContext("2d")!;
const status = document.querySelector<HTMLSpanElement>("#status")!;
let state = createPlanckBridgePrototype({ bridgeSections: 8, weakJointForceThreshold: 800 });
let throttle = 0;
let braking = false;

document.querySelector("#drive")!.addEventListener("pointerdown", () => { throttle = 1; });
document.querySelector("#drive")!.addEventListener("pointerup", () => { throttle = 0; });
document.querySelector("#brake")!.addEventListener("pointerdown", () => { braking = true; });
document.querySelector("#brake")!.addEventListener("pointerup", () => { braking = false; });
document.querySelector("#reset")!.addEventListener("click", () => { state = createPlanckBridgePrototype({ bridgeSections: 8, weakJointForceThreshold: 800 }); });

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
}
window.addEventListener("resize", resize); resize();

function screen(x: number, y: number): { x: number; y: number } {
  const scale = Math.min(canvas.width / 38, canvas.height / 18);
  return { x: canvas.width / 2 + x * scale, y: canvas.height * 0.68 - y * scale };
}

function frame(): void {
  const snapshot = stepPlanckBridge(state, 1 / 120, { throttle, brake: braking, speed: 18 });
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#172033"; context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#a16207";
  for (const block of snapshot.bridge) {
    const p = screen(block.x, block.y);
    context.save(); context.translate(p.x, p.y); context.rotate(-block.angle);
    context.fillRect(-16, -4, 32, 8); context.restore();
  }
  context.fillStyle = "#60a5fa";
  for (const wheel of snapshot.wheels) {
    const p = screen(wheel.x, wheel.y);
    context.beginPath(); context.arc(p.x, p.y, 8, 0, Math.PI * 2); context.fill();
  }
  const chassis = screen(snapshot.chassis.x, snapshot.chassis.y);
  context.fillStyle = "#ef4444"; context.fillRect(chassis.x - 18, chassis.y - 8, 36, 16);
  status.textContent = snapshot.brokenWeakJoint ? "Weak joint broken" : `tick ${snapshot.tick}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
