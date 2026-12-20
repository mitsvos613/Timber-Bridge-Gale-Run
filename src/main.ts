import "./styles.css";
import { Foley } from "./game/audio";
import { CartGame } from "./game/game";
import { GameRenderer } from "./game/render";
import { SaveStore } from "./game/persistence";
import { CrazyGamesPlatform } from "./platform/crazygames";
import { ScoreAdapter } from "./platform/score-adapter";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
const status = document.querySelector<HTMLDivElement>("#a11y-status");
if (!canvas || !status) throw new Error("The game canvas or accessibility status element is missing.");

const context = canvas.getContext("2d", { alpha: false });
if (!context) throw new Error("This browser does not support the Canvas 2D API.");

const platform = new CrazyGamesPlatform();
const store = new SaveStore();
const foley = new Foley();
foley.setMuted(store.data.muted);
const scoreConfig = window.TIMBER_BRIDGE_SCORE_CONFIG;
const scores = new ScoreAdapter({
  enabled: scoreConfig?.enabled === true,
  leaderboardName: scoreConfig?.leaderboardName ?? "Timber Bridge Savings",
  board: () => window.CrazyGames?.SDK?.leaderboards,
  encrypt: scoreConfig?.encrypt,
});
const game = new CartGame(store, foley, platform, scores);
const renderer = new GameRenderer();

let scale = 1;
let lastFrame = 0;
let lastMessage = "";
let loading = true;
let pressedButton: string | undefined;

platform.loading(true);
platform.initialize();

function resize(): void {
  const bounds = canvas!.getBoundingClientRect();
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  canvas!.width = Math.round(width * dpr);
  canvas!.height = Math.round(height * dpr);
  scale = width / 1000;
  game.setStage(height / scale);
}

function pointerPosition(event: PointerEvent): { x: number; y: number } {
  const bounds = canvas!.getBoundingClientRect();
  const pointerScale = bounds.width / 1000;
  return {
    x: (event.clientX - bounds.left) / pointerScale,
    y: (event.clientY - bounds.top) / pointerScale,
  };
}

function activateAt(point: { x: number; y: number }): void {
  const button = game.hitButton(point);
  if (button) {
    game.activate(button);
    return;
  }
  game.beginDrag(point);
}

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  canvas!.setPointerCapture(event.pointerId);
  const point = pointerPosition(event);
  const world = game.screenToWorld(point);
  game.hoverEnabled = event.pointerType !== "touch";
  game.pointerDown = true;
  game.movePointer(world, point);
  pressedButton = game.hitButton(point);
  if (!pressedButton && game.screen === "builder" && game.panMode && !game.selectionMode) game.beginPan(point);
  else if (!pressedButton) game.beginDrag(world);
});

canvas.addEventListener("pointermove", (event) => {
  const point = pointerPosition(event);
  game.hoverEnabled = event.pointerType !== "touch";
  game.movePointer(game.screenToWorld(point), point);
  if (game.pointerDown && game.panStart) game.movePan(point);
});

canvas.addEventListener("pointerup", (event) => {
  event.preventDefault();
  const point = pointerPosition(event);
  const world = game.screenToWorld(point);
  game.pointerDown = false;
  if (pressedButton) {
    if (game.hitButton(point) === pressedButton) game.activate(pressedButton);
    pressedButton = undefined;
    return;
  }
  if (game.panStart) game.endPan();
  else game.endDrag(world);
});

canvas.addEventListener("pointercancel", () => {
  pressedButton = undefined;
  game.pointerDown = false;
  game.endPan();
  game.cancelJointMove();
  game.cancelSelectionInteraction();
  game.dragStart = undefined;
  game.pointer = undefined;
});

canvas.addEventListener("pointerleave", () => {
  if (!game.pointerDown) game.screenPointer = undefined;
});

canvas.addEventListener("contextmenu", (event) => event.preventDefault());

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const shortcuts: Record<string, string> = {
    r: "tool:road",
    d: "tool:deck",
    s: "tool:strut",
    c: "tool:cable",
    p: "tool:pin",
    Backspace: "undo",
    Delete: "clear",
    Escape: "title",
  };
  const action = event.key === "Enter"
    ? game.screen === "title" ? "campaign" : game.screen === "shop" ? "shop:back" : undefined
    : shortcuts[event.key];
  if (action) {
    event.preventDefault();
    game.activate(action);
  }
});

window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  game.pauseForVisibility(document.hidden);
});

function frame(timestamp: number): void {
  const dt = lastFrame ? (timestamp - lastFrame) / 1000 : 0;
  lastFrame = timestamp;
  game.update(dt);
  context!.setTransform(scale * Math.min(3, window.devicePixelRatio || 1), 0, 0, scale * Math.min(3, window.devicePixelRatio || 1), 0, 0);
  renderer.draw(context!, game, scale);
  if (lastMessage !== game.message && game.message) {
    lastMessage = game.message;
    status!.textContent = game.message;
  }
  if (loading) {
    loading = false;
    platform.loading(false);
  }
  requestAnimationFrame(frame);
}

resize();
requestAnimationFrame(frame);
