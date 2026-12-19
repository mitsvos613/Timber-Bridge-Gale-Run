import { Foley } from "./audio";
import { bridgeHasContinuousDeck, nearestPointOnSegment, stepBridge, type BridgeBounds, type Cargo } from "./physics";
import type {
  BreakFragment,
  CartKind,
  GameMode,
  Joint,
  MaterialKind,
  Member,
  Particle,
  PersistentData,
  Point,
  Rect,
  Screen,
  Sector,
  ToolKind,
} from "./model";
import { SaveStore } from "./persistence";
import { GUSSET_COST, MATERIALS, PIN_COST, SECTORS, UPGRADE_COSTS } from "./sectors";

interface GamePlatformPort {
  readonly adsAvailable: boolean;
  gameplay(active: boolean): void;
  happyTime(): void;
  requestMidgame(game: CartGame): void;
  requestRewarded(game: CartGame, reward: () => void): void;
}

interface ScorePort {
  submit(score: number): Promise<boolean>;
}

interface UndoEntry {
  members: number[];
  joints: number[];
  gussets?: number[];
  replacedMembers?: Member[];
  snapshot?: { joints: Joint[]; members: Member[]; spend: number };
}

export interface HitButton {
  id: string;
  rect: Rect;
}

export class CartGame {
  readonly store: SaveStore;
  readonly foley: Foley;
  readonly data: PersistentData;
  readonly platform: GamePlatformPort;
  screen: Screen = "title";
  mode: GameMode = "draft";
  tool: ToolKind = "road";
  sectorIndex = 0;
  gauntletWave = 1;
  gauntletRun = false;
  stageHeight = 650;
  bridgeY = 360;
  leftBank = 250;
  rightBank = 750;
  groundY = 510;
  cameraZoom = 1;
  targetZoom = 1;
  cameraX = 0;
  cameraY = 0;
  panMode = false;
  pointerDown = false;
  hoverEnabled = true;
  joints: Joint[] = [];
  members: Member[] = [];
  particles: Particle[] = [];
  debris: BreakFragment[] = [];
  cargo?: Cargo;
  buttons: HitButton[] = [];
  dragStart?: Point;
  selectedMemberId?: number;
  memberMenu?: { memberId: number; x: number; y: number; point: Point; editing: boolean };
  pointer?: Point;
  screenPointer?: Point;
  panStart?: Point;
  panOrigin?: Point;
  spend = 0;
  elapsed = 0;
  screenShake = 0;
  hitstop = 0;
  resultSuccess = false;
  message = "";
  messageTime = 0;
  soundOn = true;
  private nextJointId = 1;
  private nextMemberId = 1;
  private dragOrigin?: Point;
  private undoEntries: UndoEntry[] = [];
  private redoEntries: UndoEntry[] = [];
  private adPaused = false;
  private visibilityPaused = false;
  private visibilityWasTesting = false;
  private savedTestState = false;
  private shopFromResult = false;
  private physicsAccumulator = 0;
  private failureSequenceTimer = 0;
  private trialSnapshot?: { joints: Joint[]; members: Member[] };
  private manifestIndex = 0;
  campaignWorld = 0;
  selectedLevelIndex = 0;
  selectedJointId?: number;
  failureReason = "The bridge could not carry the vehicle.";

  constructor(store: SaveStore, foley: Foley, platform: GamePlatformPort, scores?: ScorePort) {
    this.store = store;
    this.data = store.data;
    this.foley = foley;
    this.platform = platform;
    this.scores = scores;
    this.soundOn = !this.data.muted;
    this.setSector(0);
  }

  private readonly scores?: ScorePort;

  get shopBackLabel(): string {
    return this.shopFromResult ? "BACK TO RESULTS" : "RETURN TO DRAFT";
  }

  get sector(): Sector {
    if (!this.gauntletRun) return SECTORS[this.sectorIndex] ?? SECTORS[0];
    const base = SECTORS[7];
    return {
      ...base,
      name: "Endless Canyon Gauntlet",
      subtitle: `Wave ${this.gauntletWave} — the ram keeps getting heavier.`,
      budget: Math.round(1120 + this.gauntletWave * 90),
      par: Math.round(760 + this.gauntletWave * 55),
      span: Math.min(445, 390 + Math.floor(this.gauntletWave / 3) * 8),
      load: 1.75 + this.gauntletWave * 0.11,
      reward: 0,
    };
  }

  get bounds(): BridgeBounds {
    return {
      left: this.leftBank,
      right: this.rightBank,
      groundY: this.groundY,
      leftPlatformY: this.leftPlatformY,
      rightPlatformY: this.rightPlatformY,
      leftOuterY: this.leftPlatformY - 14,
      rightOuterY: this.rightPlatformY - 14,
    };
  }

  get leftBankY(): number {
    return this.bridgeY + (this.sector.bankHeights?.[0] ?? 0);
  }

  get rightBankY(): number {
    return this.bridgeY + (this.sector.bankHeights?.[1] ?? 0);
  }

  get leftPlatformY(): number {
    return this.leftBankY - 6;
  }

  get rightPlatformY(): number {
    return this.rightBankY - 6;
  }

  get riskBudget(): number {
    return this.sector.budget * (this.data.riskEnabled && !this.gauntletRun ? 0.85 : 1);
  }

  get isRunning(): boolean {
    return this.screen === "builder" && this.mode === "test" && !this.adPaused && !this.visibilityPaused && !this.cargo?.stopped;
  }

  get failureSequenceActive(): boolean {
    return this.failureSequenceTimer > 0;
  }

  setStage(height: number): void {
    const oldY = this.bridgeY;
    this.stageHeight = Math.max(420, height);
    this.bridgeY = Math.min(Math.max(this.stageHeight * 0.57, 255), this.stageHeight - 190);
    this.groundY = this.bridgeY + 155;
    const shift = this.bridgeY - oldY;
    if (shift && this.joints.length) {
      for (const joint of this.joints) joint.y += shift;
      if (this.cargo) {
        this.cargo.y += shift;
        this.cargo.startY += shift;
      }
    }
  }

  setSector(index: number, clear = true): void {
    this.sectorIndex = Math.max(0, Math.min(SECTORS.length - 1, index));
    const span = this.sector.span;
    this.leftBank = (1000 - span) / 2;
    this.rightBank = 1000 - this.leftBank;
    if (clear) this.clearBridge(false);
  }

  startCampaign(): void {
    this.screen = "levels";
    this.mode = "draft";
    this.ensureSelectedLevelForWorld();
    this.platform.gameplay(false);
  }

  selectSector(index: number): void {
    if (index < 0 || index > this.data.campaignUnlocked || index >= SECTORS.length) return;
    this.gauntletRun = false;
    this.sectorIndex = index;
    this.screen = "builder";
    this.mode = "draft";
    this.setSector(index);
    this.platform.gameplay(true);
    this.notify(`SECTOR ${this.sectorIndex + 1} / ${SECTORS.length}`);
  }

  startGauntlet(): void {
    if (!this.data.gauntletUnlocked) return;
    this.gauntletRun = true;
    this.gauntletWave = 1;
    this.leftBank = (1000 - this.sector.span) / 2;
    this.rightBank = 1000 - this.leftBank;
    this.clearBridge(false);
    this.screen = "gauntlet";
    this.screen = "builder";
    this.platform.gameplay(true);
    this.notify("GAUNTLET OPEN");
  }

  goTitle(): void {
    this.screen = "title";
    this.platform.gameplay(false);
    this.mode = "draft";
    this.cargo = undefined;
  }

  chooseTool(tool: ToolKind): void {
    if (this.mode !== "draft") return;
    this.tool = tool;
    this.foley.play("clack");
  }

  beginDrag(point: Point): void {
    if (this.screen !== "builder" || this.mode !== "draft") return;
    this.dragOrigin = undefined;
    this.memberMenu = undefined;
    this.selectedMemberId = undefined;
    if (this.tool === "delete") {
      this.deleteMember(point);
      return;
    }
    if (this.tool === "pin") {
      this.placePin(point);
      return;
    }
    if (this.tool === "gusset") {
      this.placeGusset(point);
      return;
    }
    const selected = this.nearestJoint(point, 24);
    const connection = this.connectionPoint(point);
    if (!connection) {
      this.dragStart = undefined;
      this.pointer = undefined;
      this.selectedJointId = undefined;
      this.notify("START FROM A FIXED MOUNT OR EXISTING STRUCTURAL JOINT");
      this.foley.play("tap");
      return;
    }
    this.selectedJointId = selected?.id;
    this.dragStart = connection;
    this.dragOrigin = { ...point };
    this.pointer = point;
  }

  movePointer(worldPoint: Point, screenPoint = worldPoint): void {
    this.pointer = worldPoint;
    this.screenPointer = screenPoint;
  }

  screenToWorld(point: Point): Point {
    return {
      x: (point.x - 500 - this.cameraX) / this.cameraZoom + 500,
      y: (point.y - this.bridgeY - this.cameraY) / this.cameraZoom + this.bridgeY,
    };
  }

  beginPan(point: Point): void {
    this.panStart = point;
    this.panOrigin = { x: this.cameraX, y: this.cameraY };
  }

  movePan(point: Point): void {
    if (!this.panStart || !this.panOrigin) return;
    this.cameraX = Math.max(-260, Math.min(260, this.panOrigin.x + point.x - this.panStart.x));
    this.cameraY = Math.max(-180, Math.min(180, this.panOrigin.y + point.y - this.panStart.y));
  }

  endPan(): void {
    this.panStart = undefined;
    this.panOrigin = undefined;
  }

  zoomBy(factor: number): void {
    this.targetZoom = Math.max(0.72, Math.min(1.65, this.targetZoom * factor));
    this.foley.play("tap");
  }

  resetCamera(): void {
    this.targetZoom = 1;
    this.cameraX = 0;
    this.cameraY = 0;
  }

  endDrag(point: Point): void {
    if (!this.dragStart || this.mode !== "draft") return;
    const start = this.dragStart;
    const origin = this.dragOrigin;
    if (origin && Math.hypot(point.x - origin.x, point.y - origin.y) <= 8) {
      const hit = this.nearestMember(point, 16);
      if (hit) {
        this.dragStart = undefined;
        this.dragOrigin = undefined;
        this.pointer = undefined;
        this.openMemberMenu(hit.member, point);
        return;
      }
    }
    const end = this.placementPoint(point);
    const allowNewEndpoint = Boolean(end && !this.connectionPoint(point));
    this.dragStart = undefined;
    this.dragOrigin = undefined;
    this.pointer = undefined;
    if (!end) {
      this.notify("CONNECT TO A FIXED MOUNT OR EXISTING STRUCTURAL JOINT");
      this.foley.play("tap");
      return;
    }
    this.placeMember(start, end, allowNewEndpoint);
  }

  addButton(id: string, rect: Rect): void {
    this.buttons.push({ id, rect });
  }

  beginFrame(): void {
    this.buttons.length = 0;
  }

  hitButton(point: Point): string | undefined {
    return [...this.buttons].reverse().find(({ rect }) =>
      point.x >= rect.x && point.x <= rect.x + rect.width &&
      point.y >= rect.y && point.y <= rect.y + rect.height,
    )?.id;
  }

  activate(id: string): void {
    if (!id.startsWith("piece:")) {
      this.memberMenu = undefined;
      this.selectedMemberId = undefined;
    }
    if (id.startsWith("piece:")) {
      this.activatePieceMenu(id.slice(6));
      return;
    }
    if (id.startsWith("tool:")) {
      this.chooseTool(id.slice(5) as ToolKind);
      return;
    }
    if (id.startsWith("world:")) {
      const index = Number(id.slice(6));
      if (Number.isInteger(index) && index >= 0 && index < 5) {
        this.campaignWorld = index;
        this.ensureSelectedLevelForWorld();
      }
      return;
    }
    this.foley.play("clack");
    if (id.startsWith("level:")) {
      const index = Number(id.slice(6));
      if (Number.isInteger(index) && index >= 0 && index < SECTORS.length) {
        this.selectedLevelIndex = index;
      }
      return;
    }
    switch (id) {
      case "campaign": this.startCampaign(); break;
      case "play-selected":
        this.selectSector(this.selectedLevelIndex);
        break;
      case "pan": this.panMode = !this.panMode; this.foley.play("tap"); break;
      case "zoom-in": this.zoomBy(1.15); break;
      case "zoom-out": this.zoomBy(1 / 1.15); break;
      case "zoom-reset": this.resetCamera(); break;
      case "zoom-cycle":
        this.targetZoom = this.targetZoom >= 1.55 ? 0.72 : Math.min(1.65, Math.round(this.targetZoom * 1.15 * 100) / 100);
        this.foley.play("tap");
        break;
      case "gauntlet": this.startGauntlet(); break;
      case "title": this.goTitle(); break;
      case "draft": this.setDraft(); break;
      case "test": this.startTest(); break;
      case "undo": this.undo(); break;
      case "redo": this.redo(); break;
      case "clear": this.clearBridge(); break;
      case "reset": this.resetTrial(); break;
      case "patch": this.useRepair(); break;
      case "risk":
        this.data.riskEnabled = !this.data.riskEnabled;
        this.store.save();
        this.notify(this.data.riskEnabled ? "RISK DEAL ACCEPTED: 15% LESS BUDGET, 50% MORE SCRAP" : "RISK DEAL DECLINED");
        break;
      case "mute":
        this.soundOn = !this.soundOn;
        this.data.muted = !this.soundOn;
        this.foley.setMuted(!this.soundOn);
        this.store.save();
        break;
      case "settings":
        this.soundOn = !this.soundOn;
        this.data.muted = !this.soundOn;
        this.foley.setMuted(!this.soundOn);
        this.store.save();
        break;
      case "retry":
        this.screen = "builder";
        this.setDraft();
        this.resetTrial();
        break;
      case "continue":
        this.continueCampaign();
        break;
      case "shop":
        this.shopFromResult = this.screen === "result";
        this.screen = "shop";
        break;
      case "shop:back":
        this.screen = this.shopFromResult ? "result" : "builder";
        this.shopFromResult = false;
        break;
      case "shop:economy": this.buyUpgrade("economy", UPGRADE_COSTS.economy); break;
      case "shop:cable": this.buyUpgrade("cable", UPGRADE_COSTS.cable); break;
      case "shop:stress": this.buyUpgrade("stress", UPGRADE_COSTS.stress); break;
      case "shop:repair":
        if (this.data.scrap >= UPGRADE_COSTS.repair) {
          this.data.scrap -= UPGRADE_COSTS.repair;
          this.data.repairs += 1;
          this.store.save();
          this.notify("ONE REPAIR BEAT ADDED TO THE KIT");
        } else this.notify("NOT ENOUGH SCRAP");
        break;
      case "rewarded": this.platform.requestRewarded(this, () => {
        this.data.scrap += 35;
        this.store.save();
        this.notify("SUPPLY DROP: 35 WORKSHOP SCRAP");
      }); break;
      case "midgame": this.platform.requestMidgame(this); break;
    }
  }

  update(dt: number): void {
    const safeDt = Math.min(dt, 0.04);
    this.elapsed += safeDt;
    if (this.messageTime > 0) this.messageTime -= safeDt;
    if (this.hitstop > 0) this.hitstop = Math.max(0, this.hitstop - safeDt);
    this.screenShake = Math.max(0, this.screenShake - safeDt * 32);
    this.updateParticles(safeDt);
    this.updateDebris(safeDt);
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * Math.min(1, safeDt * 9);
    if (this.failureSequenceTimer > 0 && !this.adPaused && !this.visibilityPaused) {
      this.failureSequenceTimer = Math.max(0, this.failureSequenceTimer - safeDt);
      if (this.failureSequenceTimer === 0) this.finishRun(false);
    }
    if (!this.isRunning || !this.cargo || this.hitstop > 0) return;
    this.physicsAccumulator = Math.min(0.1, this.physicsAccumulator + safeDt);
    const fixedStep = 1 / 120;
    while (this.physicsAccumulator >= fixedStep && this.isRunning && this.cargo) {
      const wasStopped = this.cargo.stopped;
      const result = stepBridge(
        this.joints,
        this.members,
        this.cargo,
        this.sector,
        this.bounds,
        fixedStep,
        this.strengthBonus,
        this.data.upgrades.includes("cable") ? 42 : 0,
      );
      for (const member of result.snapped) {
        this.foley.play("snap");
        this.screenShake = Math.max(this.screenShake, 9);
        this.hitstop = 0.065;
        const a = this.joints.find((joint) => joint.id === member.a);
        const b = this.joints.find((joint) => joint.id === member.b);
        if (a && b) {
          this.breakMember(member.kind, a, b);
          this.burst({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, "#c98748", 12);
        }
        this.failureReason = "A structural member reached critical stress and snapped.";
      }
      for (const joint of result.fractured) {
        this.foley.play("snap");
        this.screenShake = Math.max(this.screenShake, 13);
        this.hitstop = 0.08;
        this.burst(joint, "#ded0a5", 16);
        this.failureReason = "A reinforced joint fractured under concentrated load.";
      }
      if (result.fell) {
        if (this.failureSequenceTimer === 0) {
          if (this.failureReason === "The bridge could not carry the vehicle.") {
            this.failureReason = "The vehicle lost the deck and fell from the span.";
          }
          this.failureSequenceTimer = 1.35;
          this.screenShake = Math.max(this.screenShake, 17);
          this.foley.play("snap");
          this.burst(this.cargo, "#E4A75D", 22);
        }
        this.cargo.stopped = false;
      }
      if (result.finished && !this.advanceManifest()) this.finishRun(true);
      if (!wasStopped && this.cargo.stopped) this.platform.gameplay(false);
      this.physicsAccumulator -= fixedStep;
    }
  }

  pauseForAd(paused: boolean, resumeTest = false): void {
    if (paused) {
      if (!this.adPaused) this.savedTestState = this.mode === "test";
      this.adPaused = true;
      this.foley.duck(true);
      if (this.savedTestState) this.mode = "draft";
      this.platform.gameplay(false);
      return;
    }
    this.adPaused = false;
    this.foley.duck(false);
    if (resumeTest && this.savedTestState) {
      this.mode = "test";
      this.platform.gameplay(true);
    }
    this.savedTestState = false;
  }

  pauseForVisibility(paused: boolean): void {
    if (paused) {
      if (!this.visibilityPaused) this.visibilityWasTesting = this.mode === "test";
      this.visibilityPaused = true;
      this.foley.duck(true);
      this.platform.gameplay(false);
      return;
    }
    this.visibilityPaused = false;
    this.foley.duck(this.adPaused);
    if (!this.adPaused && this.visibilityWasTesting) {
      this.mode = "test";
      this.platform.gameplay(true);
    }
    this.visibilityWasTesting = false;
  }

  get stressBonus(): number {
    return this.data.upgrades.includes("stress") ? 34 : 0;
  }

  get strengthBonus(): number {
    return this.stressBonus;
  }

  get currentMedal(): number {
    if (this.spend <= this.sector.par * 0.68) return 3;
    if (this.spend <= this.sector.par * 0.85) return 2;
    if (this.spend <= this.riskBudget) return 1;
    return 0;
  }

  get cumulativeSavings(): number {
    return this.data.cumulativeSavings;
  }

  get bestCost(): number | undefined {
    return this.data.bestCosts[`sector-${this.sectorIndex}`];
  }

  get bestMedal(): number {
    return this.data.medals[`sector-${this.sectorIndex}`] ?? 0;
  }

  get cargoLabel(): string {
    const label = ({ cart: "STANDARD CART", keg: "POWDER KEG", ram: "SIEGE RAM", scout: "CAGED SCOUT" })[this.currentVehicle.cart];
    return this.sector.manifest && this.sector.manifest.length > 1
      ? `${label} · WAVE ${this.manifestIndex + 1}/${this.sector.manifest.length}`
      : label;
  }

  get canAfford(): boolean {
    return this.spend <= this.riskBudget;
  }

  get adsAvailable(): boolean {
    return this.platform.adsAvailable;
  }

  get cartType(): CartKind {
    return this.currentVehicle.cart;
  }

  private get currentVehicle(): { cart: CartKind; load: number } {
    return this.sector.manifest?.[this.manifestIndex] ?? { cart: this.sector.cart, load: this.sector.load };
  }

  ensureSelectedLevelForWorld(): void {
    const worldNames = ["Green Valley", "Rugged Canyons", "Industrial Frontier", "Mountain Storms", "Grand Engineering"] as const;
    const selectedWorld = worldNames[this.campaignWorld];
    const first = SECTORS.findIndex((sector) => sector.world === selectedWorld);
    if (first >= 0) this.selectedLevelIndex = first;
  }

  get materialDetails(): string {
    if (this.tool === "pin") return `ANCHOR PIN  ·  ${PIN_COST} SCRAP`;
    if (this.tool === "gusset") return `GUSSET PLATE  ·  ${GUSSET_COST} SCRAP`;
    if (this.tool === "delete") return "DELETE MEMBER  ·  TAP A MEMBER TO REFUND";
    const material = MATERIALS[this.tool];
    const pricePer100 = this.getMaterialPricePer100(this.tool);
    return `${material.label.toUpperCase()}  ·  ${pricePer100} SCRAP / 100u (${(pricePer100 / 100).toFixed(2)}/u)  ·  WT ${material.weightPerUnit.toFixed(2)}/u  ·  T${material.tensionLimit} / C${material.compressionLimit} / B${material.bendingLimit}`;
  }

  private get upgradedStruts(): boolean {
    return this.data.upgrades.includes("economy");
  }

  private get effectiveBudget(): number {
    return this.riskBudget;
  }

  private notify(text: string): void {
    this.message = text;
    this.messageTime = 2.4;
  }

  private resetIds(): void {
    this.nextJointId = 1;
    this.nextMemberId = 1;
  }

  private resetVehicle(): void {
    const startX = Math.max(28, this.leftBank - 42);
    const startSurfaceY = this.bounds.leftOuterY +
      (this.leftPlatformY - this.bounds.leftOuterY) * Math.max(0, Math.min(1, startX / Math.max(1, this.leftBank)));
    const startY = startSurfaceY - 7.5;
    const currentVehicle = this.currentVehicle;
    const speed = currentVehicle.cart === "scout" ? 103 : currentVehicle.cart === "ram" ? 73 : 87;
    if (this.cargo) {
      Object.assign(this.cargo, {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        grounded: true,
        speed,
        load: currentVehicle.load,
        kind: currentVehicle.cart,
        stopped: true,
        active: false,
        angle: 0,
        suspension: 0,
        wheelRotation: 0,
        startX,
        startY,
      });
      return;
    }
    this.cargo = {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      grounded: true,
      speed,
      load: currentVehicle.load,
      kind: currentVehicle.cart,
      stopped: true,
      active: false,
      angle: 0,
      suspension: 0,
      wheelRotation: 0,
      startX,
      startY,
    };
  }

  private clearBridge(notify = true): void {
    this.mode = "draft";
    this.manifestIndex = 0;
    this.trialSnapshot = undefined;
    this.dragStart = undefined;
    this.dragOrigin = undefined;
    this.memberMenu = undefined;
    this.selectedMemberId = undefined;
    this.pointer = undefined;
    this.joints = [];
    this.members = [];
    this.undoEntries = [];
    this.redoEntries = [];
    this.selectedJointId = undefined;
    this.failureReason = "The bridge could not carry the vehicle.";
    this.particles = [];
    this.debris = [];
    this.failureSequenceTimer = 0;
    this.spend = 0;
    this.resetIds();
    const leftAnchorY = this.leftBankY;
    const rightAnchorY = this.rightBankY;
    this.joints.push(
      { id: this.nextJointId++, x: this.leftBank, y: leftAnchorY, fixed: true, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
      { id: this.nextJointId++, x: this.rightBank, y: rightAnchorY, fixed: true, vx: 0, vy: 0, fracture: 0, paid: 0, gusset: false },
    );
    for (const fraction of this.sector.piers ?? []) {
      this.joints.push({
        id: this.nextJointId++,
        x: this.leftBank + (this.rightBank - this.leftBank) * fraction,
        y: this.bridgeY + 82,
        fixed: true,
        vx: 0,
        vy: 0,
        fracture: 0,
        paid: 0,
        gusset: false,
      });
    }
    for (const pocket of this.sector.anchorPockets ?? []) {
      this.joints.push({
        id: this.nextJointId++,
        x: this.leftBank + (this.rightBank - this.leftBank) * pocket.fraction,
        y: this.bridgeY + pocket.offsetY,
        fixed: true,
        vx: 0,
        vy: 0,
        fracture: 0,
        paid: 0,
        gusset: false,
      });
    }
    this.resetVehicle();
    this.resetCamera();
    if (notify) this.notify("DRAFT CLEARED — ALL TIMBER REFUNDED");
  }

  snapPoint(point: Point): Point {
    const joint = this.nearestJoint(point, 18);
    if (joint) return { x: joint.x, y: joint.y };
    const x = Math.round(point.x / 20) * 20;
    const y = Math.round(point.y / 20) * 20;
    return { x, y };
  }

  connectionPoint(point: Point): Point | undefined {
    if (!this.isInBuildArea(point)) return undefined;
    const joint = this.nearestJoint(point, 24);
    if (joint) return { x: joint.x, y: joint.y };
    let nearest: { point: Point; distance: number; t: number } | undefined;
    for (const member of this.members) {
      if (member.snapped) continue;
      const a = this.joints.find((item) => item.id === member.a);
      const b = this.joints.find((item) => item.id === member.b);
      if (!a || !b) continue;
      const projection = nearestPointOnSegment(point, a, b);
      if (projection.t < 0.06 || projection.t > 0.94 || projection.distance > 16) continue;
      if (!nearest || projection.distance < nearest.distance) nearest = projection;
    }
    return nearest && this.isInBuildArea(nearest.point) ? nearest.point : undefined;
  }

  placementPoint(point: Point): Point | undefined {
    const connection = this.connectionPoint(point);
    if (connection) return connection;
    if (!this.dragStart || !this.isInBuildArea(point)) return undefined;
    const snapped = this.snapPoint(point);
    return this.isInBuildArea(snapped) ? snapped : undefined;
  }

  private nearestMember(point: Point, maxDistance: number): { member: Member; point: Point; distance: number; t: number } | undefined {
    let nearest: { member: Member; point: Point; distance: number; t: number } | undefined;
    for (const member of this.members) {
      if (member.snapped) continue;
      const a = this.joints.find((joint) => joint.id === member.a);
      const b = this.joints.find((joint) => joint.id === member.b);
      if (!a || !b) continue;
      const projection = nearestPointOnSegment(point, a, b);
      if (projection.distance > maxDistance) continue;
      if (!nearest || projection.distance < nearest.distance) nearest = { member, ...projection };
    }
    return nearest;
  }

  private openMemberMenu(member: Member, point: Point): void {
    const screenPoint = this.screenPointer ?? {
      x: 500 + this.cameraX + (point.x - 500) * this.cameraZoom,
      y: this.bridgeY + this.cameraY + (point.y - this.bridgeY) * this.cameraZoom,
    };
    this.selectedMemberId = member.id;
    this.memberMenu = {
      memberId: member.id,
      x: screenPoint.x,
      y: screenPoint.y,
      point: { ...point },
      editing: false,
    };
  }

  private activatePieceMenu(action: string): void {
    const menu = this.memberMenu;
    if (!menu) return;
    if (action === "edit") {
      menu.editing = true;
      return;
    }
    if (action === "back") {
      menu.editing = false;
      return;
    }
    if (action === "close") {
      this.memberMenu = undefined;
      this.selectedMemberId = undefined;
      return;
    }
    if (action === "split") {
      this.splitMember(menu.memberId, menu.point);
    } else if (action === "delete") {
      this.deleteMember(menu.point);
    } else if (action.startsWith("material:")) {
      const kind = action.slice(9) as MaterialKind;
      if (kind in MATERIALS) this.editMemberMaterial(menu.memberId, kind);
    }
    this.memberMenu = undefined;
    this.selectedMemberId = undefined;
  }

  private splitMember(memberId: number, point: Point): void {
    const member = this.members.find((item) => item.id === memberId && !item.snapped);
    const a = member && this.joints.find((joint) => joint.id === member.a);
    const b = member && this.joints.find((joint) => joint.id === member.b);
    if (!member || !a || !b) return;
    const projection = nearestPointOnSegment(point, a, b);
    if (projection.t < 0.08 || projection.t > 0.92) {
      this.notify("SPLIT CLOSER TO THE MIDDLE OF THE MEMBER");
      return;
    }
    const snapshot = this.makeSnapshot();
    const createdJoints: number[] = [];
    const createdMembers: Member[] = [];
    const replacedMembers: Member[] = [];
    const joint = this.splitMemberAt(member, projection.point, projection.t, createdJoints, createdMembers, replacedMembers);
    if (!joint) return;
    this.undoEntries.push({
      members: createdMembers.map((item) => item.id),
      joints: createdJoints,
      replacedMembers,
      snapshot,
    });
    this.redoEntries = [];
    this.foley.play("stamp");
    this.notify("MEMBER SPLIT — NEW STRUCTURAL JOINT ADDED");
  }

  private editMemberMaterial(memberId: number, kind: MaterialKind): void {
    const member = this.members.find((item) => item.id === memberId && !item.snapped);
    if (!member) return;
    if (this.sector.restrictedMaterials?.length && !this.sector.restrictedMaterials.includes(kind)) {
      this.notify("MATERIAL LOCKED — THIS CONTRACT RESTRICTS AVAILABLE MEMBERS");
      return;
    }
    const a = this.joints.find((joint) => joint.id === member.a);
    const b = this.joints.find((joint) => joint.id === member.b);
    if (!a || !b) return;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length > MATERIALS[kind].maxLength) {
      this.notify(`${MATERIALS[kind].label.toUpperCase()} LIMIT ${MATERIALS[kind].maxLength} — MEMBER IS TOO LONG`);
      return;
    }
    const cost = Math.max(1, Math.ceil(length * this.costRate(kind)));
    if (this.spend - member.cost + cost > this.effectiveBudget) {
      this.notify("BUDGET EXCEEDED — CANNOT UPGRADE THIS MEMBER");
      return;
    }
    const snapshot = this.makeSnapshot();
    this.spend += cost - member.cost;
    member.kind = kind;
    member.cost = cost;
    member.weight = length * MATERIALS[kind].weightPerUnit;
    member.stress = 0;
    member.damage = 0;
    this.undoEntries.push({ members: [], joints: [], snapshot });
    this.redoEntries = [];
    this.foley.play(kind === "cable" || kind === "twinCable" ? "cable" : "timber");
    this.notify(`MEMBER EDITED — ${MATERIALS[kind].label.toUpperCase()}`);
  }

  private isInBuildArea(point: Point): boolean {
    const ceiling = this.sector.clearanceY === undefined
      ? this.bridgeY - 180
      : Math.max(this.bridgeY - 180, this.bridgeY + this.sector.clearanceY);
    return point.x >= 0 && point.x <= 1000 &&
      point.y >= ceiling && point.y <= this.groundY + 140;
  }

  private nearestJoint(point: Point, distance = 19): Joint | undefined {
    return this.joints
      .filter((joint) => Math.hypot(joint.x - point.x, joint.y - point.y) <= distance)
      .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y))[0];
  }

  private findOrAddJoint(
    point: Point,
    created: number[],
    createdMembers: Member[],
    replacedMembers: Member[],
  ): Joint | undefined {
    const joint = this.nearestJoint(point, 24);
    if (joint) return joint;
    let nearest: { member: Member; point: Point; distance: number; t: number } | undefined;
    for (const member of this.members) {
      const a = this.joints.find((item) => item.id === member.a);
      const b = this.joints.find((item) => item.id === member.b);
      if (!a || !b || member.snapped) continue;
      const projection = nearestPointOnSegment(point, a, b);
      if (projection.t < 0.06 || projection.t > 0.94 || projection.distance > 16) continue;
      if (!nearest || projection.distance < nearest.distance) {
        nearest = { member, ...projection };
      }
    }
    return nearest
      ? this.splitMemberAt(nearest.member, nearest.point, nearest.t, created, createdMembers, replacedMembers)
      : undefined;
  }

  private splitMemberAt(
    original: Member,
    point: Point,
    fraction: number,
    created: number[],
    createdMembers: Member[],
    replacedMembers: Member[],
  ): Joint | undefined {
    if (fraction <= 0.06 || fraction >= 0.94) return undefined;
    const splitJoint: Joint = {
      id: this.nextJointId++,
      ...point,
      fixed: false,
      vx: 0,
      vy: 0,
      fracture: 0,
      paid: 0,
      gusset: false,
    };
    const firstCost = Math.floor(original.cost * fraction);
    const pieces = [
      {
        ...original,
        id: this.nextMemberId++,
        b: splitJoint.id,
        rest: original.rest * fraction,
        cost: firstCost,
        weight: original.weight * fraction,
        stress: 0,
        damage: 0,
        snapped: false,
      },
      {
        ...original,
        id: this.nextMemberId++,
        a: splitJoint.id,
        rest: original.rest * (1 - fraction),
        cost: original.cost - firstCost,
        weight: original.weight * (1 - fraction),
        stress: 0,
        damage: 0,
        snapped: false,
      },
    ];
    this.members = this.members.filter((item) => item.id !== original.id);
    if (!createdMembers.some((item) => item.id === original.id) &&
        !replacedMembers.some((item) => item.id === original.id)) {
      replacedMembers.push(original);
    }
    this.members.push(...pieces);
    createdMembers.push(...pieces);
    created.push(splitJoint.id);
    this.joints.push(splitJoint);
    return splitJoint;
  }

  private costRate(kind: MaterialKind): number {
    const standard = MATERIALS[kind].costPer100 / 100;
    if (kind === "strut" && this.upgradedStruts) return standard * 0.72;
    return standard;
  }

  getMaterialPricePer100(kind: MaterialKind): number {
    return this.costRate(kind) * 100;
  }

  estimateMemberCost(kind: MaterialKind, length: number): number {
    if (length <= 0) return 0;
    const material = MATERIALS[kind];
    const segmentCount = material.deck
      ? Math.max(1, Math.ceil(length / Math.min(82, material.maxLength)))
      : 1;
    const segmentLength = length / segmentCount;
    return segmentCount * Math.max(1, Math.ceil(segmentLength * this.costRate(kind)));
  }

  private placeMember(from: Point, to: Point, allowNewEndpoint = false): void {
    const validFrom = this.connectionPoint(from);
    const connectedEnd = this.connectionPoint(to);
    const validTo = connectedEnd ?? (allowNewEndpoint && this.isInBuildArea(to) ? to : undefined);
    if (!validFrom || !validTo || !this.isInBuildArea(validFrom) || !this.isInBuildArea(validTo)) {
      this.notify("MEMBERS MUST CONNECT TO TWO VALID STRUCTURAL POINTS");
      this.foley.play("tap");
      return;
    }
    if (Math.hypot(validTo.x - validFrom.x, validTo.y - validFrom.y) < 12) {
      this.notify("CONNECTIONS ARE TOO CLOSE FOR A MEMBER");
      return;
    }
    if (this.tool === "pin" || this.tool === "gusset" || this.tool === "delete") return;
    const materialKind = this.tool as MaterialKind;
    if (this.sector.restrictedMaterials && this.sector.restrictedMaterials.length > 0 &&
        !this.sector.restrictedMaterials.includes(materialKind)) {
      this.notify("MATERIAL LOCKED — THIS CONTRACT RESTRICTS AVAILABLE MEMBERS");
      this.foley.play("tap");
      return;
    }
    const material = MATERIALS[materialKind];
    const draftLength = Math.hypot(validTo.x - validFrom.x, validTo.y - validFrom.y);
    if (!material.deck && draftLength > material.maxLength) {
      this.notify(`OVER-LENGTH: ${material.label.toUpperCase()} LIMIT ${material.maxLength}`);
      this.foley.play("tap");
      return;
    }
    const beforeSnapshot = this.makeSnapshot();
    const createdJoints: number[] = [];
    const addedMembers: Member[] = [];
    const replacedMembers: Member[] = [];
    const start = this.findOrAddJoint(validFrom, createdJoints, addedMembers, replacedMembers);
    let end = connectedEnd
      ? this.findOrAddJoint(validTo, createdJoints, addedMembers, replacedMembers)
      : undefined;
    if (!end && allowNewEndpoint) {
      end = {
        id: this.nextJointId++,
        x: validTo.x,
        y: validTo.y,
        fixed: false,
        vx: 0,
        vy: 0,
        fracture: 0,
        paid: 0,
        gusset: false,
      };
      this.joints.push(end);
      createdJoints.push(end.id);
    }
    if (!start || !end || start.id === end.id) {
      this.rollbackPlacement(createdJoints, addedMembers, replacedMembers);
      this.notify("MEMBER ENDPOINT IS NO LONGER A VALID CONNECTION");
      return;
    }
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    const segmentCount = material.deck ? Math.max(1, Math.ceil(length / Math.min(82, material.maxLength))) : 1;
    const points: Joint[] = [start];
    for (let i = 1; i < segmentCount; i++) {
      const joint: Joint = {
        id: this.nextJointId++,
        x: start.x + dx * i / segmentCount,
        y: start.y + dy * i / segmentCount,
        fixed: false,
        vx: 0,
        vy: 0,
        fracture: 0,
        paid: 0,
        gusset: false,
      };
      this.joints.push(joint);
      createdJoints.push(joint.id);
      points.push(joint);
    }
    points.push(end);
    const placedMembers: Member[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const segmentLength = Math.hypot(b.x - a.x, b.y - a.y);
      if (segmentLength < 12) continue;
      placedMembers.push({
        id: this.nextMemberId++,
        a: a.id,
        b: b.id,
        kind: materialKind,
        rest: segmentLength,
        cost: this.estimateMemberCost(materialKind, segmentLength),
        weight: segmentLength * material.weightPerUnit,
        stress: 0,
        stressType: "tension",
        snapped: false,
        damage: 0,
      });
    }
    addedMembers.push(...placedMembers);
    const cost = placedMembers.reduce((sum, member) => sum + member.cost, 0);
    if (this.spend + cost > this.effectiveBudget) {
      this.rollbackPlacement(createdJoints, addedMembers, replacedMembers);
      this.notify("BUDGET EXCEEDED — TRY A SHORTER MEMBER");
      this.foley.play("tap");
      return;
    }
    this.members.push(...placedMembers);
    this.spend += cost;
    this.redoEntries = [];
    this.undoEntries.push({
      members: addedMembers.map((member) => member.id),
      joints: createdJoints,
      replacedMembers,
      snapshot: beforeSnapshot,
    });
    this.foley.play(materialKind === "cable" || materialKind === "twinCable" ? "cable" : "timber");
    const endPoint = points.at(-1)!;
    this.burst(endPoint, materialKind === "cable" || materialKind === "twinCable" ? "#d9c893" : "#cfaa70", 3);
  }

  private rollbackPlacement(joints: number[], members: Member[], replaced: Member[]): void {
    const memberIds = new Set(members.map((member) => member.id));
    this.members = this.members.filter((member) => !memberIds.has(member.id));
    this.members.push(...replaced);
    this.joints = this.joints.filter((joint) => !joints.includes(joint.id));
  }

  private deleteMember(point: Point): void {
    let nearest: { member: Member; distance: number } | undefined;
    for (const member of this.members) {
      if (member.snapped) continue;
      const a = this.joints.find((joint) => joint.id === member.a);
      const b = this.joints.find((joint) => joint.id === member.b);
      if (!a || !b) continue;
      const projection = nearestPointOnSegment(point, a, b);
      if (!nearest || projection.distance < nearest.distance) {
        nearest = { member, distance: projection.distance };
      }
    }
    if (!nearest || nearest.distance > 16) {
      this.notify("NO MEMBER CLOSE ENOUGH TO DELETE");
      return;
    }
    const member = nearest.member;
    const beforeSnapshot = this.makeSnapshot();
    const removedJointIds = [member.a, member.b];
    this.members = this.members.filter((item) => item.id !== member.id);
    const used = new Set(this.members.flatMap((item) => [item.a, item.b]));
    this.joints = this.joints.filter((joint) => joint.fixed || used.has(joint.id));
    this.undoEntries.push({ members: [], joints: removedJointIds, replacedMembers: [member], snapshot: beforeSnapshot });
    this.redoEntries = [];
    this.spend = Math.max(0, this.spend - member.cost);
    this.foley.play("tap");
    this.notify("MEMBER REMOVED — COST REFUND APPLIED");
  }

  private placePin(point: Point): void {
    const mountingPoint = this.sector.allowedPins
      ?.map((pin) => ({ x: pin.x, y: this.bridgeY + pin.y }))
      .find((pin) => Math.hypot(pin.x - point.x, pin.y - point.y) <= 24);
    if (!mountingPoint || !this.isInBuildArea(mountingPoint)) {
      this.notify("ANCHOR PINS ARE ONLY ALLOWED AT MARKED LEVEL MOUNTS");
      return;
    }
    if (this.joints.some((joint) => joint.fixed && Math.hypot(joint.x - mountingPoint.x, joint.y - mountingPoint.y) < 26)) {
      this.notify("ANCHOR ALREADY SET");
      return;
    }
    const pinCost = PIN_COST;
    if (this.spend + pinCost > this.effectiveBudget) {
      this.notify("NOT ENOUGH BUDGET FOR AN ANCHOR PIN");
      return;
    }
    const beforeSnapshot = this.makeSnapshot();
    const pin: Joint = {
      id: this.nextJointId++,
      ...mountingPoint,
      fixed: true,
      vx: 0,
      vy: 0,
      fracture: 0,
      paid: pinCost,
      gusset: false,
    };
    this.joints.push(pin);
    this.spend += pinCost;
    this.undoEntries.push({ members: [], joints: [pin.id], snapshot: beforeSnapshot });
    this.redoEntries = [];
    this.foley.play("stamp");
    this.burst(pin, "#aaa18c", 5);
  }

  private placeGusset(point: Point): void {
    const joint = this.nearestJoint(point, 26);
    if (!joint) {
      this.notify("SET A JOINT BEFORE FITTING A GUSSET");
      return;
    }
    if (joint.gusset) {
      this.notify("THIS JOINT ALREADY HAS A GUSSET");
      return;
    }
    if (this.spend + GUSSET_COST > this.effectiveBudget) {
      this.notify("NOT ENOUGH BUDGET FOR A GUSSET PLATE");
      return;
    }
    const beforeSnapshot = this.makeSnapshot();
    joint.gusset = true;
    joint.paid += GUSSET_COST;
    this.spend += GUSSET_COST;
    this.undoEntries.push({ members: [], joints: [], gussets: [joint.id], snapshot: beforeSnapshot });
    this.redoEntries = [];
    this.foley.play("stamp");
    this.burst(joint, "#d4bd7d", 5);
  }

  private undo(): void {
    const entry = this.undoEntries.pop();
    if (!entry) {
      this.notify("NOTHING TO UNDO");
      return;
    }
    if (entry.snapshot) {
      const after = this.makeSnapshot();
      this.restoreSnapshot(entry.snapshot);
      this.redoEntries.push({
        members: [],
        joints: [],
        snapshot: after,
      });
      this.notify("LAST PLACEMENT UNDONE");
      this.foley.play("tap");
      return;
    }
    this.members = this.members.filter((member) => !entry.members.includes(member.id));
    this.members.push(...(entry.replacedMembers ?? []));
    for (const jointId of entry.gussets ?? []) {
      const joint = this.joints.find((item) => item.id === jointId);
      if (joint) {
        joint.gusset = false;
        joint.paid = Math.max(0, joint.paid - GUSSET_COST);
      }
    }
    const used = new Set(this.members.flatMap((member) => [member.a, member.b]));
    this.joints = this.joints.filter((joint) => !entry.joints.includes(joint.id) || used.has(joint.id));
    this.recountSpend();
    this.notify("LAST PLACEMENT UNDONE — COST REFUNDED");
    this.foley.play("tap");
  }

  private redo(): void {
    const entry = this.redoEntries.pop();
    if (!entry?.snapshot) {
      this.notify("NOTHING TO REDO");
      return;
    }
    this.restoreSnapshot(entry.snapshot);
    this.notify("LAST PLACEMENT RESTORED");
    this.foley.play("tap");
  }

  private makeSnapshot(): { joints: Joint[]; members: Member[]; spend: number } {
    return {
      joints: this.joints.map((joint) => ({ ...joint })),
      members: this.members.map((member) => ({ ...member })),
      spend: this.spend,
    };
  }

  private restoreSnapshot(snapshot: { joints: Joint[]; members: Member[]; spend: number }): void {
    this.joints = snapshot.joints.map((joint) => ({ ...joint }));
    this.members = snapshot.members.map((member) => ({ ...member }));
    this.spend = snapshot.spend;
    this.dragStart = undefined;
    this.pointer = undefined;
  }

  private recountSpend(): void {
    this.spend = this.members.reduce((sum, member) => sum + member.cost, 0) +
      this.joints.reduce((sum, joint) => sum + joint.paid, 0);
  }

  private startTest(): void {
    if (!bridgeHasContinuousDeck(this.members, this.joints, this.bounds)) {
      this.notify("CONNECT ROAD BLOCKS FROM BOTH BANKS");
      return;
    }
    if (!this.cargo) {
      throw new Error("Vehicle must be initialized before the bridge simulation starts.");
    }
    this.trialSnapshot = {
      joints: this.joints.map((joint) => ({ ...joint })),
      members: this.members.map((member) => ({ ...member })),
    };
    this.memberMenu = undefined;
    this.selectedMemberId = undefined;
    this.mode = "test";
    this.screen = "builder";
    this.elapsed = 0;
    this.physicsAccumulator = 0;
    this.failureSequenceTimer = 0;
    this.debris = [];
    this.cargo.active = true;
    this.cargo.stopped = false;
    this.cargo.vx = this.cargo.speed * 0.8;
    this.cargo.vy = 0;
    this.platform.gameplay(true);
    this.foley.play("stamp");
    this.notify(`${this.cargoLabel} RELEASED`);
  }

  private setDraft(): void {
    if (this.trialSnapshot) this.restoreTrial();
    this.failureSequenceTimer = 0;
    this.debris = [];
    this.manifestIndex = 0;
    this.memberMenu = undefined;
    this.selectedMemberId = undefined;
    this.mode = "draft";
    this.platform.gameplay(false);
    this.resetVehicle();
  }

  private resetTrial(): void {
    if (this.trialSnapshot) this.restoreTrial();
    this.failureSequenceTimer = 0;
    this.debris = [];
    this.manifestIndex = 0;
    this.memberMenu = undefined;
    this.selectedMemberId = undefined;
    this.mode = "draft";
    this.platform.gameplay(false);
    this.resetVehicle();
    this.notify("TRIAL RESET — MEMBERS RESTORED");
  }

  private restoreTrial(): void {
    if (!this.trialSnapshot) return;
    this.joints = this.trialSnapshot.joints.map((joint) => ({ ...joint }));
    this.members = this.trialSnapshot.members.map((member) => ({ ...member }));
    this.trialSnapshot = undefined;
  }

  private useRepair(): void {
    if (this.data.repairs <= 0) {
      this.notify("NO REPAIR BEATS IN THE KIT");
      return;
    }
    this.data.repairs -= 1;
    this.members.forEach((member) => {
      member.snapped = false;
      member.damage = 0;
      member.stress = 0;
    });
    this.joints.forEach((joint) => { joint.fracture = 0; joint.vx = 0; joint.vy = 0; });
    this.store.save();
    this.notify("REPAIR BEAT: JOINTS PINNED AND MEMBERS PATCHED");
    this.foley.play("stamp");
  }

  private advanceManifest(): boolean {
    if (!this.sector.manifest || this.manifestIndex + 1 >= this.sector.manifest.length) return false;
    this.manifestIndex += 1;
    this.resetVehicle();
    if (!this.cargo) throw new Error("Vehicle must be initialized before a convoy wave starts.");
    this.cargo.vx = this.cargo.speed * 0.8;
    this.cargo.active = true;
    this.cargo.stopped = false;
    this.notify(`${this.cargoLabel} INBOUND`);
    return true;
  }

  private finishRun(success: boolean): void {
    if (!this.cargo || this.cargo.stopped && this.screen === "result") return;
    this.failureSequenceTimer = 0;
    this.cargo.stopped = true;
    this.mode = "draft";
    this.screen = "result";
    this.resultSuccess = success;
    this.platform.gameplay(false);
    if (success) {
      this.foley.play("stamp");
      this.platform.happyTime();
      this.recordScore();
    } else {
      this.screenShake = 10;
      this.notify("THE LOAD IS LOST — REDRAFT OR RESET");
    }
  }

  private recordScore(): void {
    const id = this.gauntletRun ? `gauntlet-${this.gauntletWave}` : `sector-${this.sectorIndex}`;
    if (this.gauntletRun) {
      this.data.gauntletBest = Math.max(this.data.gauntletBest, this.gauntletWave);
    } else {
      const oldBest = this.data.bestCosts[id] ?? Infinity;
      if (this.spend < oldBest) this.data.bestCosts[id] = this.spend;
      this.data.medals[id] = Math.max(this.data.medals[id] ?? 0, this.currentMedal);
      if (!this.data.completedSectors.includes(id)) {
        this.data.completedSectors.push(id);
        const reward = Math.round(this.sector.reward * (this.data.riskEnabled ? 1.5 : 1));
        this.data.scrap += reward;
        this.notify(`SPAN CLEARED — ${reward} SCRAP RECOVERED`);
      }
      this.data.campaignUnlocked = Math.max(this.data.campaignUnlocked, this.sectorIndex + 1);
      const savings = SECTORS.reduce((total, sector, index) => {
        const best = this.data.bestCosts[`sector-${index}`];
        return total + (best === undefined ? 0 : Math.max(0, sector.budget - best));
      }, 0);
      this.data.cumulativeSavings = savings;
      if (this.sectorIndex === SECTORS.length - 1) this.data.gauntletUnlocked = true;
    }
    this.store.save();
    void this.scores?.submit(this.data.cumulativeSavings);
  }

  private continueCampaign(): void {
    if (this.screen === "shop") {
      this.screen = "builder";
      this.setDraft();
      return;
    }
    if (this.gauntletRun) {
      this.gauntletWave += 1;
      const span = this.sector.span;
      this.leftBank = (1000 - span) / 2;
      this.rightBank = 1000 - this.leftBank;
      this.clearBridge(false);
      this.screen = "builder";
      return;
    }
    if (this.sectorIndex >= SECTORS.length - 1) {
      this.goTitle();
      return;
    }
    this.sectorIndex += 1;
    this.setSector(this.sectorIndex);
    this.screen = "builder";
    this.mode = "draft";
    this.notify(`SECTOR ${this.sectorIndex + 1} / ${SECTORS.length}`);
  }

  private buyUpgrade(upgrade: string, price: number): void {
    if (this.data.upgrades.includes(upgrade)) {
      this.notify("WORKSHOP UPGRADE ALREADY FITTED");
      return;
    }
    if (this.data.scrap < price) {
      this.notify("NOT ENOUGH SCRAP");
      return;
    }
    this.data.scrap -= price;
    this.data.upgrades.push(upgrade);
    this.store.save();
    this.notify("WORKSHOP UPGRADE FITTED");
    this.foley.play("stamp");
  }

  private burst(point: Point, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.7 + Math.random() * 2.5;
      this.particles.push({
        x: point.x,
        y: point.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.3,
        life: 0.35 + Math.random() * 0.5,
        color,
        size: 1.3 + Math.random() * 2.5,
      });
    }
  }

  private breakMember(kind: MaterialKind, a: Joint, b: Joint): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    this.debris.push({
      kind,
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      length: Math.hypot(dx, dy),
      angle: Math.atan2(dy, dx),
      vx: (a.vx + b.vx) / 2 + (Math.random() - 0.5) * 70,
      vy: (a.vy + b.vy) / 2 - 22 - Math.random() * 36,
      spin: (Math.random() - 0.5) * 5,
      life: 1.8,
    });
  }

  private updateDebris(dt: number): void {
    this.debris = this.debris.filter((fragment) => {
      fragment.x += fragment.vx * dt;
      fragment.y += fragment.vy * dt;
      fragment.vy += 150 * dt;
      fragment.angle += fragment.spin * dt;
      fragment.life -= dt;
      return fragment.life > 0 && fragment.y < this.stageHeight + 120;
    });
  }

  private updateParticles(dt: number): void {
    this.particles = this.particles.filter((particle) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += 0.035;
      particle.life -= dt;
      return particle.life > 0;
    });
  }
}
