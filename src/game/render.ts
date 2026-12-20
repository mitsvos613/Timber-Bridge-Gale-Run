import { CartGame } from "./game";
import type { Joint, MaterialKind, Member, Rect, Sector, ToolKind } from "./model";
import { GUSSET_COST, MATERIALS, PIN_COST, SECTORS, UPGRADE_COSTS } from "./sectors";

type Canvas = CanvasRenderingContext2D;

const ink = "#F8ECD7";
const dark = "#3A251C";
const pale = "#F2E1C5";
const brass = "#B98242";
const amber = "#CE7448";
const crimson = "#A44838";

interface ButtonMotion {
  lift: number;
  tilt: number;
  wasHovered: boolean;
}

export class GameRenderer {
  private readonly buttonMotion = new Map<string, ButtonMotion>();

  draw(ctx: Canvas, game: CartGame, scale: number): void {
    game.beginFrame();
    const height = game.stageHeight;
    const fontScale = 1 / Math.max(0.25, scale);
    ctx.save();
    ctx.translate(game.screenShake ? (Math.random() - 0.5) * game.screenShake : 0, 0);
    this.drawBackdrop(ctx, game);
    if (game.screen === "title") this.drawTitle(ctx, game, fontScale);
    else if (game.screen === "levels") this.drawLevelSelect(ctx, game, fontScale);
    else if (game.screen === "shop") this.drawShop(ctx, game, fontScale);
    else {
      ctx.save();
      ctx.translate(500 + game.cameraX, game.bridgeY + game.cameraY);
      ctx.scale(game.cameraZoom, game.cameraZoom);
      ctx.translate(-500, -game.bridgeY);
      this.drawScene(ctx, game, fontScale);
      ctx.restore();
      this.drawHeader(ctx, game, fontScale);
      this.drawDock(ctx, game, fontScale);
      if (game.failureSequenceActive) this.drawFailureSequence(ctx, game, fontScale);
      if (game.screen === "result") this.drawResult(ctx, game, fontScale);
    }
    this.drawMessage(ctx, game, fontScale);
    this.drawMemberMenu(ctx, game, fontScale);
    ctx.restore();
  }

  private drawBackdrop(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const world = game.sector.world ?? "Green Valley";
    if (world === "Green Valley") {
      this.drawGreenValleyBackdrop(ctx, game);
      return;
    }
    if (world === "Rugged Canyons") {
      this.drawCanyonBackdrop(ctx, game);
      return;
    }
    if (world === "Industrial Frontier") {
      this.drawIndustrialBackdrop(ctx, game);
      return;
    }
    if (world === "Mountain Storms") {
      this.drawMountainStormBackdrop(ctx, game);
      return;
    }
    this.drawGrandEngineeringBackdrop(ctx, game);
  }

  private drawGreenValleyBackdrop(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#70BFEA");
    sky.addColorStop(0.46, "#B8E3D2");
    sky.addColorStop(1, "#E9E2A9");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1000, height);
    ctx.fillStyle = "rgba(255, 248, 205, .72)";
    ctx.beginPath();
    ctx.arc(790, height * 0.18, 42, 0, Math.PI * 2);
    ctx.fill();
    this.drawClouds(ctx, game);

    ctx.fillStyle = "#90C77A";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.54);
    ctx.bezierCurveTo(180, height * 0.40, 300, height * 0.57, 470, height * 0.43);
    ctx.bezierCurveTo(650, height * 0.30, 810, height * 0.50, 1000, height * 0.38);
    ctx.lineTo(1000, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#5F9C63";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.64);
    ctx.bezierCurveTo(220, height * 0.52, 350, height * 0.72, 520, height * 0.57);
    ctx.bezierCurveTo(700, height * 0.43, 870, height * 0.64, 1000, height * 0.52);
    ctx.lineTo(1000, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#6AB0A4";
    ctx.beginPath();
    ctx.moveTo(360, height * 0.58);
    ctx.bezierCurveTo(410, height * 0.66, 590, height * 0.67, 650, height * 0.78);
    ctx.bezierCurveTo(700, height * 0.86, 625, height, 610, height);
    ctx.lineTo(390, height);
    ctx.bezierCurveTo(430, height * 0.82, 330, height * 0.68, 360, height * 0.58);
    ctx.fill();
    this.drawValleyTrees(ctx, game);
  }

  private drawCanyonBackdrop(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#EBC59A");
    sky.addColorStop(0.58, "#D99667");
    sky.addColorStop(1, "#6F4A3D");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1000, height);

    for (let layer = 0; layer < 3; layer++) {
      const base = height * (0.48 + layer * 0.09);
      ctx.fillStyle = ["#A85F45", "#7C493B", "#55382F"][layer]!;
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (let x = 0; x <= 1000; x += 30) {
        const y = base - (70 + layer * 18) * (
          0.35 + 0.45 * Math.abs(Math.sin(x * 0.011 + game.sectorIndex * 0.23 + layer)) +
          0.20 * Math.abs(Math.sin(x * 0.031 + layer * 1.7))
        );
        ctx.lineTo(x, y);
      }
      ctx.lineTo(1000, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = "rgba(73, 48, 43, .42)";
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.66);
    ctx.lineTo(150, height * 0.58);
    ctx.lineTo(285, height);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(1000, height);
    ctx.lineTo(1000, height * 0.62);
    ctx.lineTo(850, height * 0.55);
    ctx.lineTo(715, height);
    ctx.closePath();
    ctx.fill();
  }

  private drawIndustrialBackdrop(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#AFC1C0");
    sky.addColorStop(0.58, "#7E9490");
    sky.addColorStop(1, "#424E4B");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1000, height);

    ctx.fillStyle = "#65736F";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.58);
    ctx.lineTo(1000, height * 0.52);
    ctx.lineTo(1000, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 115;
      const w = 55 + (i % 3) * 18;
      const buildingHeight = 65 + (i * 37 + game.sectorIndex * 9) % 105;
      ctx.fillStyle = i % 2 ? "#52615D" : "#5E6D69";
      ctx.fillRect(x, height * 0.58 - buildingHeight, w, buildingHeight);
      ctx.strokeStyle = "#AEBAB2";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, height * 0.58 - buildingHeight, w, buildingHeight);
      for (let wy = height * 0.58 - buildingHeight + 18; wy < height * 0.58 - 12; wy += 24) {
        ctx.fillStyle = "#C3C0A1";
        ctx.fillRect(x + 10, wy, w - 20, 5);
      }
    }

    ctx.strokeStyle = "#B3BCB4";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(120, height * 0.42);
    ctx.lineTo(120, height * 0.68);
    ctx.moveTo(120, height * 0.42);
    ctx.lineTo(350, height * 0.42);
    ctx.moveTo(350, height * 0.42);
    ctx.lineTo(350, height * 0.50);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#71807C";
    for (let x = 142; x < 350; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, height * 0.42);
      ctx.lineTo(x - 14, height * 0.68);
      ctx.stroke();
    }

    ctx.fillStyle = "#46524F";
    for (const x of [72, 160, 850, 918]) {
      const stackTop = height * (0.38 - (x % 3) * 0.03);
      ctx.fillRect(x, stackTop, 26, height * 0.25);
      ctx.fillStyle = "rgba(205, 211, 198, .22)";
      ctx.beginPath();
      ctx.arc(x + 13 + Math.sin(game.elapsed + x) * 8, stackTop - 18 - ((game.elapsed * 8 + x) % 28), 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#46524F";
    }
  }

  private drawMountainStormBackdrop(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#C8DCE8");
    sky.addColorStop(0.55, "#91AFC1");
    sky.addColorStop(1, "#526F82");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1000, height);

    for (let i = 0; i < 5; i++) {
      const x = i * 250 - 80;
      const peak = height * (0.26 + (i % 2) * 0.06);
      ctx.fillStyle = i % 2 ? "#718A9B" : "#879FAB";
      ctx.beginPath();
      ctx.moveTo(x - 180, height * 0.64);
      ctx.lineTo(x + 80, peak);
      ctx.lineTo(x + 360, height * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#EEF5F5";
      ctx.beginPath();
      ctx.moveTo(x + 80, peak);
      ctx.lineTo(x + 24, peak + 62);
      ctx.lineTo(x + 66, peak + 48);
      ctx.lineTo(x + 104, peak + 76);
      ctx.lineTo(x + 138, peak + 54);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = "#DCE8E8";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.68);
    ctx.quadraticCurveTo(300, height * 0.57, 520, height * 0.71);
    ctx.quadraticCurveTo(780, height * 0.82, 1000, height * 0.62);
    ctx.lineTo(1000, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    this.drawSnowDetails(ctx, game);
  }

  private drawGrandEngineeringBackdrop(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#D8CDAE");
    sky.addColorStop(0.58, "#B89A67");
    sky.addColorStop(1, "#6F6048");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1000, height);

    ctx.fillStyle = "#8D8064";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.58);
    ctx.quadraticCurveTo(260, height * 0.45, 500, height * 0.58);
    ctx.quadraticCurveTo(740, height * 0.71, 1000, height * 0.48);
    ctx.lineTo(1000, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#BBAE86";
    ctx.strokeStyle = "#E1D2A7";
    ctx.lineWidth = 2;
    ctx.fillRect(110, height * 0.42, 780, height * 0.22);
    ctx.strokeRect(110, height * 0.42, 780, height * 0.22);
    for (let i = 0; i < 7; i++) {
      const cx = 170 + i * 105;
      ctx.beginPath();
      ctx.moveTo(cx - 38, height * 0.64);
      ctx.lineTo(cx - 38, height * 0.48);
      ctx.arc(cx, height * 0.48, 38, Math.PI, 0);
      ctx.lineTo(cx + 38, height * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#786C53";
    ctx.fillRect(88, height * 0.64, 824, height * 0.36);

    ctx.fillStyle = "#A89A78";
    ctx.fillRect(430, height * 0.24, 140, height * 0.18);
    ctx.fillRect(456, height * 0.16, 88, height * 0.08);
    ctx.strokeStyle = "#DFCF9F";
    ctx.strokeRect(430, height * 0.24, 140, height * 0.18);
  }

  private drawValleyTrees(ctx: Canvas, game: CartGame): void {
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const x = (i * 63 + (game.sectorIndex % 4) * 31) % 1000;
      const y = game.stageHeight * (0.49 + (i % 5) * 0.035);
      const size = 18 + (i % 4) * 5;
      ctx.fillStyle = i % 3 ? "#3F8054" : "#4F9657";
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x - size * 0.7, y + size * 0.7);
      ctx.lineTo(x + size * 0.7, y + size * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#76513A";
      ctx.fillRect(x - 3, y + size * 0.55, 6, 24);
    }
    ctx.restore();
  }

  private drawMountainLayer(
    ctx: Canvas,
    height: number,
    baseRatio: number,
    heightRatio: number,
    phase: number,
    color: string,
  ): void {
    const base = height * baseRatio;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, base);
    for (let x = 0; x <= 1000; x += 25) {
      const ridge = Math.abs(Math.sin(x * 0.008 + phase)) * 0.64 +
        Math.abs(Math.sin(x * 0.021 + phase * 1.7)) * 0.26 +
        Math.abs(Math.sin(x * 0.003 + phase)) * 0.1;
      ctx.lineTo(x, base - height * heightRatio * ridge);
    }
    ctx.lineTo(1000, height);
    ctx.closePath();
    ctx.fill();
  }

  private drawClouds(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const clouds = [
      { x: 86, y: 0.18, width: 140, alpha: 0.12, speed: 2.2 },
      { x: 394, y: 0.25, width: 185, alpha: 0.10, speed: 1.4 },
      { x: 770, y: 0.16, width: 155, alpha: 0.13, speed: 1.8 },
      { x: 1080, y: 0.29, width: 125, alpha: 0.09, speed: 1.1 },
    ];
    for (const cloud of clouds) {
      const x = ((cloud.x + game.elapsed * cloud.speed) % 1260) - 130;
      const y = height * cloud.y;
      ctx.save();
      ctx.globalAlpha = cloud.alpha;
      ctx.fillStyle = "#FFF0D5";
      ctx.beginPath();
      ctx.moveTo(x, y + 9);
      ctx.bezierCurveTo(x + cloud.width * 0.18, y - 3, x + cloud.width * 0.3, y + 2, x + cloud.width * 0.42, y - 8);
      ctx.bezierCurveTo(x + cloud.width * 0.58, y - 16, x + cloud.width * 0.67, y + 1, x + cloud.width * 0.82, y - 5);
      ctx.bezierCurveTo(x + cloud.width * 0.94, y + 1, x + cloud.width, y + 6, x + cloud.width, y + 9);
      ctx.bezierCurveTo(x + cloud.width * 0.67, y + 12, x + cloud.width * 0.3, y + 12, x, y + 9);
      ctx.fill();
      ctx.strokeStyle = "#FFF6E5";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + cloud.width * 0.16, y + 5);
      ctx.quadraticCurveTo(x + cloud.width * 0.44, y - 1, x + cloud.width * 0.62, y + 3);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawDistantRiver(ctx: Canvas, game: CartGame): void {
    const height = game.stageHeight;
    const waterline = height * 0.66;
    const water = ctx.createLinearGradient(0, waterline, 0, height);
    const world = game.sector.world ?? "Green Valley";
    if (world === "Green Valley") {
      water.addColorStop(0, "rgba(93, 178, 154, .88)");
      water.addColorStop(1, "rgba(25, 103, 87, .99)");
    } else if (world === "Rugged Canyons") {
      water.addColorStop(0, "rgba(196, 139, 94, .72)");
      water.addColorStop(1, "rgba(92, 70, 62, .96)");
    } else if (world === "Industrial Frontier") {
      water.addColorStop(0, "rgba(91, 120, 119, .88)");
      water.addColorStop(1, "rgba(38, 63, 63, .99)");
    } else if (world === "Mountain Storms") {
      water.addColorStop(0, "rgba(208, 232, 238, .92)");
      water.addColorStop(1, "rgba(91, 126, 145, .99)");
    } else {
      water.addColorStop(0, "rgba(98, 151, 145, .86)");
      water.addColorStop(1, "rgba(48, 84, 82, .99)");
    }
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.moveTo(275, waterline);
    ctx.quadraticCurveTo(500, waterline + 56, 725, waterline);
    ctx.quadraticCurveTo(676, height * 0.78, 620, height);
    ctx.lineTo(380, height);
    ctx.quadraticCurveTo(324, height * 0.78, 275, waterline);
    ctx.closePath();
    ctx.fill();

    const wall = ctx.createLinearGradient(0, height * 0.48, 0, height);
    wall.addColorStop(0, "#C18C62");
    wall.addColorStop(0.58, "#95694C");
    wall.addColorStop(1, "#553A2B");
    ctx.fillStyle = wall;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.46);
    ctx.lineTo(142, height * 0.54);
    ctx.lineTo(265, height * 0.68);
    ctx.lineTo(380, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(1000, height * 0.45);
    ctx.lineTo(858, height * 0.55);
    ctx.lineTo(738, height * 0.68);
    ctx.lineTo(620, height);
    ctx.lineTo(1000, height);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = "#EAD6B6";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 13; i++) {
      const y = height * 0.52 + i * height * 0.033;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(150 + i * 11, y + 23);
      ctx.moveTo(1000, y + 4);
      ctx.lineTo(850 - i * 10, y + 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18 + i * 13, height * 0.54 + i * 11);
      ctx.lineTo(42 + i * 13, height * 0.58 + i * 11);
      ctx.moveTo(982 - i * 13, height * 0.54 + i * 11);
      ctx.lineTo(958 - i * 13, height * 0.58 + i * 11);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const y = waterline + 22 + i * Math.max(8, (height - waterline) / 8);
      const center = 500 + Math.sin(game.elapsed * 0.18 + i) * (18 + i * 3);
      const span = 55 + i * 20;
      ctx.globalAlpha = 0.08 + i * 0.012;
      ctx.strokeStyle = i % 3 === 0 ? "#F3D28E" : "#8EC9B8";
      ctx.beginPath();
      ctx.moveTo(center - span, y);
      ctx.quadraticCurveTo(center, y + Math.sin(game.elapsed + i) * 2, center + span, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawScene(ctx: Canvas, game: CartGame, ui: number): void {
    const { leftBank, rightBank, bridgeY, groundY, stageHeight } = game;
    this.drawRiver(ctx, game);
    this.drawWorldTerrain(ctx, game);

    ctx.strokeStyle = "#E7C99D";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 10);
    ctx.quadraticCurveTo(500, groundY - 5, 1000, groundY + 10);
    ctx.stroke();

    if (game.screen === "builder" && game.mode === "draft") this.drawDraftGrid(ctx, game);
    this.drawApproaches(ctx, game, ui);
    if (game.sector.world === "Industrial Frontier") this.drawIndustrialDetails(ctx, game);
    if (game.sector.world === "Mountain Storms") this.drawSnowDetails(ctx, game);
    if (game.sector.world === "Green Valley") this.drawForestDetails(ctx, game);
    this.drawAnchors(ctx, game);
    this.drawMembers(ctx, game, ui);
    this.drawConnectionTargets(ctx, game);
    this.drawGhostMember(ctx, game, ui);
    this.drawJoints(ctx, game);
    this.drawCargo(ctx, game);
    this.drawDebris(ctx, game);
    this.drawParticles(ctx, game);
    this.drawSelectionBox(ctx, game);

    ctx.fillStyle = "rgba(255, 237, 213, .78)";
    ctx.font = `italic ${11 * ui}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText(`FIELD DRAFT  /  CANYON SURVEY No. ${String(game.sectorIndex + 1).padStart(2, "0")}`, 500, Math.min(stageHeight - 155, groundY + 103));
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 237, 213, .26)";
    ctx.fillRect(leftBank + 8, bridgeY + 28, rightBank - leftBank - 16, 1);
  }

  private drawWorldTerrain(ctx: Canvas, game: CartGame): void {
    const world = game.sector.world ?? "Green Valley";
    if (world === "Green Valley") this.drawGreenTerrain(ctx, game);
    else if (world === "Rugged Canyons") this.drawCanyonTerrain(ctx, game);
    else if (world === "Industrial Frontier") this.drawIndustrialTerrain(ctx, game);
    else if (world === "Mountain Storms") this.drawSnowTerrain(ctx, game);
    else this.drawEngineeringTerrain(ctx, game);
    this.drawLandformProfile(ctx, game);
  }

  private drawLandformProfile(ctx: Canvas, game: CartGame): void {
    const { leftBank, rightBank, bridgeY, groundY } = game;
    const center = (leftBank + rightBank) / 2;
    const profile = game.sector.profile;
    const palette = game.sector.world === "Mountain Storms"
      ? ["#718C9C", "#D5E4E8"]
      : game.sector.world === "Rugged Canyons"
        ? ["#704537", "#C27B55"]
        : game.sector.world === "Industrial Frontier"
          ? ["#424C49", "#929C91"]
          : game.sector.world === "Grand Engineering"
            ? ["#74684F", "#C1B18A"]
            : ["#38634B", "#8FBD70"];
    if (profile !== "island-pier") {
      ctx.save();
      ctx.fillStyle = palette[0];
      ctx.strokeStyle = palette[1];
      ctx.lineWidth = 2;
      for (const fraction of game.sector.piers ?? []) {
        const x = leftBank + (rightBank - leftBank) * fraction;
        const top = bridgeY + 70;
        ctx.beginPath();
        ctx.moveTo(x - 15, top);
        ctx.lineTo(x + 15, top);
        ctx.lineTo(x + 39, groundY + 160);
        ctx.lineTo(x - 39, groundY + 160);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.38;
        for (let band = top + 24; band < groundY + 145; band += 34) {
            ctx.beginPath();
            ctx.moveTo(x - 25, band);
            ctx.lineTo(x + 25, band);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    if (profile === "river-gorge") {
      ctx.save();
      ctx.strokeStyle = palette[1];
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 2;
      for (let layer = 0; layer < 4; layer++) {
        const y = groundY + 36 + layer * 24;
        ctx.beginPath();
        ctx.moveTo(leftBank - 20, y);
        ctx.quadraticCurveTo(center, y + 22 + layer * 4, rightBank + 20, y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (profile === "v-canyon") {
      ctx.save();
      ctx.fillStyle = palette[0];
      ctx.beginPath();
      ctx.moveTo(leftBank - 48, bridgeY + 22);
      ctx.lineTo(center - 18, groundY + 46);
      ctx.lineTo(center, groundY + 132);
      ctx.lineTo(center + 18, groundY + 46);
      ctx.lineTo(rightBank + 48, bridgeY + 22);
      ctx.lineTo(rightBank + 36, groundY + 170);
      ctx.lineTo(leftBank - 36, groundY + 170);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = palette[1];
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      for (let band = 0; band < 5; band++) {
        const y = groundY + 48 + band * 20;
        ctx.beginPath();
        ctx.moveTo(leftBank - 32 + band * 10, y);
        ctx.lineTo(center, groundY + 120 + band * 2);
        ctx.lineTo(rightBank + 32 - band * 10, y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (profile === "terraces") {
      ctx.save();
      ctx.fillStyle = palette[0];
      for (const side of [-1, 1]) {
        for (let step = 0; step < 3; step++) {
          const inset = step * 18;
          const y = bridgeY + 34 + step * 34;
          ctx.beginPath();
          if (side < 0) {
            ctx.moveTo(0, y);
            ctx.lineTo(leftBank - 28 - inset, y);
            ctx.lineTo(leftBank - 28 - inset, y + 18);
            ctx.lineTo(leftBank - 48 - inset, y + 18);
            ctx.lineTo(leftBank - 72 - inset, groundY + 145);
            ctx.lineTo(0, groundY + 160);
          } else {
            ctx.moveTo(1000, y);
            ctx.lineTo(rightBank + 28 + inset, y);
            ctx.lineTo(rightBank + 28 + inset, y + 18);
            ctx.lineTo(rightBank + 48 + inset, y + 18);
            ctx.lineTo(rightBank + 72 + inset, groundY + 145);
            ctx.lineTo(1000, groundY + 160);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.strokeStyle = palette[1];
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      for (let tier = 0; tier < 3; tier++) {
        const y = bridgeY + 50 + tier * 34;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(leftBank - 30 - tier * 18, y);
        ctx.moveTo(rightBank + 30 + tier * 18, y);
        ctx.lineTo(1000, y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (profile === "island-pier") {
      ctx.save();
      ctx.fillStyle = palette[0];
      for (const fraction of game.sector.piers ?? [0.5]) {
        const x = leftBank + (rightBank - leftBank) * fraction;
        const width = Math.max(50, (rightBank - leftBank) * 0.14);
        ctx.beginPath();
        ctx.moveTo(x - width, groundY + 160);
        ctx.lineTo(x - width * 0.72, bridgeY + 112);
        ctx.lineTo(x - width * 0.3, bridgeY + 76);
        ctx.lineTo(x + width * 0.36, bridgeY + 72);
        ctx.lineTo(x + width * 0.78, bridgeY + 112);
        ctx.lineTo(x + width, groundY + 160);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (profile === "waterfall") {
      ctx.save();
      ctx.lineCap = "round";
      for (const [fraction, drift] of [[0.2, 1], [0.8, -1]] as const) {
        const x = leftBank + (rightBank - leftBank) * fraction;
        ctx.strokeStyle = game.sector.world === "Mountain Storms" ? "#D5EAF0" : "#62C4B8";
        ctx.globalAlpha = 0.78;
        ctx.lineWidth = 17;
        ctx.beginPath();
        ctx.moveTo(x, bridgeY + 36);
        ctx.bezierCurveTo(x + drift * 18, bridgeY + 90, x - drift * 14, groundY + 20, x + drift * 8, groundY + 82);
        ctx.stroke();
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = "#E8F4D6";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 3, bridgeY + 48);
        ctx.bezierCurveTo(x + drift * 8, bridgeY + 108, x - drift * 6, groundY + 16, x + drift * 7, groundY + 65);
        ctx.stroke();
      }
      ctx.restore();
    } else if (profile === "forest-ridge") {
      ctx.save();
      for (const x of [leftBank - 112, leftBank - 64, rightBank + 68, rightBank + 124]) {
        const size = x < leftBank ? 35 + (x % 3) * 3 : 40 + (x % 4) * 2;
        const baseY = bridgeY + 54;
        ctx.fillStyle = palette[0];
        ctx.fillRect(x - 4, baseY - 5, 8, 34);
        for (let tier = 0; tier < 3; tier++) {
          const tierY = baseY - 22 - tier * 20;
          const halfWidth = size * (0.62 - tier * 0.12);
          ctx.beginPath();
          ctx.moveTo(x, tierY - 18);
          ctx.lineTo(x - halfWidth, tierY + 10);
          ctx.lineTo(x + halfWidth, tierY + 10);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (profile === "rock-reef") {
      ctx.save();
      for (const [fraction, width, peak] of [[0.28, 43, 82], [0.52, 56, 106], [0.76, 39, 72]] as const) {
        const x = leftBank + (rightBank - leftBank) * fraction;
        ctx.fillStyle = palette[0];
        ctx.strokeStyle = palette[1];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - width, groundY + 160);
        ctx.lineTo(x - width * 0.72, bridgeY + peak + 24);
        ctx.lineTo(x - width * 0.2, bridgeY + peak);
        ctx.lineTo(x + width * 0.46, bridgeY + peak + 9);
        ctx.lineTo(x + width, groundY + 160);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(x - width * 0.54, bridgeY + peak + 34);
        ctx.lineTo(x + width * 0.62, bridgeY + peak + 43);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    } else if (profile === "overhead" && game.sector.clearanceY !== undefined) {
      const ceilingY = bridgeY + game.sector.clearanceY;
      ctx.save();
      ctx.strokeStyle = "#E8B56E";
      ctx.fillStyle = "rgba(40, 45, 40, .78)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(leftBank + 10, ceilingY - 24);
      ctx.lineTo(leftBank + 42, ceilingY);
      ctx.lineTo(rightBank - 42, ceilingY);
      ctx.lineTo(rightBank - 10, ceilingY - 24);
      ctx.stroke();
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(leftBank + 42, ceilingY + 10);
      ctx.lineTo(rightBank - 42, ceilingY + 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#F2D28C";
      this.text(ctx, "CLEARANCE LIMIT", center, ceilingY + 6, 8, 1, "#F2D28C", "bold", "center");
      ctx.restore();
    } else if (profile === "inverted-arch" || profile === "suspension") {
      const pockets = game.sector.anchorPockets ?? [];
      if (pockets.length >= 2) {
        const first = pockets[0]!;
        const last = pockets[pockets.length - 1]!;
        const x1 = leftBank + (rightBank - leftBank) * first.fraction;
        const x2 = leftBank + (rightBank - leftBank) * last.fraction;
        const y1 = bridgeY + first.offsetY;
        const y2 = bridgeY + last.offsetY;
        ctx.save();
        ctx.strokeStyle = palette[1];
        ctx.globalAlpha = 0.82;
        ctx.lineWidth = profile === "inverted-arch" ? 9 : 4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(center, bridgeY - (profile === "inverted-arch" ? 148 : 126), x2, y2);
        ctx.stroke();
        if (profile === "suspension") {
          ctx.lineWidth = 1.5;
          for (let fraction = 0.25; fraction < 0.8; fraction += 0.18) {
            const x = x1 + (x2 - x1) * fraction;
            const t = (x - x1) / (x2 - x1);
            const y = y1 + (y2 - y1) * t - 18 * Math.sin(Math.PI * t);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, bridgeY - 8);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
  }

  private drawGreenTerrain(ctx: Canvas, game: CartGame): void {
    const { leftBank, rightBank, bridgeY, groundY } = game;
    const phase = game.sectorIndex % 10;
    ctx.fillStyle = "#63A956";
    ctx.beginPath();
    ctx.moveTo(0, bridgeY + 22);
    ctx.quadraticCurveTo(leftBank * 0.42, bridgeY - 18 - phase * 2, leftBank - 38, bridgeY + 18);
    ctx.lineTo(leftBank - 58, groundY + 160);
    ctx.lineTo(0, groundY + 170);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rightBank + 38, bridgeY + 18);
    ctx.quadraticCurveTo(840, bridgeY - 22 - (phase % 5) * 3, 1000, bridgeY + 12);
    ctx.lineTo(1000, groundY + 170);
    ctx.lineTo(rightBank + 58, groundY + 160);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#93C86C";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, bridgeY + 18);
    ctx.quadraticCurveTo(leftBank * 0.45, bridgeY - 10 - phase, leftBank - 30, bridgeY + 12);
    ctx.moveTo(rightBank + 30, bridgeY + 12);
    ctx.quadraticCurveTo(890, bridgeY - 14 - phase, 1000, bridgeY + 8);
    ctx.stroke();

    ctx.fillStyle = "#477F48";
    for (let i = 0; i < 38; i++) {
      const side = i % 2;
      const x = side === 0 ? 18 + (i * 29) % Math.max(40, leftBank - 48) : rightBank + 30 + (i * 31) % Math.max(40, 1000 - rightBank - 48);
      const y = bridgeY + 26 + (i * 17) % Math.max(30, groundY - bridgeY + 115);
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x - 1, y - 8);
      ctx.lineTo(x + 3, y);
      ctx.fill();
    }
  }

  private drawCanyonTerrain(ctx: Canvas, game: CartGame): void {
    const { leftBank, rightBank, bridgeY, groundY } = game;
    const phase = game.sectorIndex % 10;
    for (const side of [-1, 1]) {
      const left = side < 0;
      const edge = left ? leftBank : rightBank;
      const color = ctx.createLinearGradient(left ? 0 : 1000, bridgeY, left ? leftBank : rightBank, groundY + 170);
      color.addColorStop(0, "#B66B4C");
      color.addColorStop(0.45, "#7D4938");
      color.addColorStop(1, "#4A322C");
      ctx.fillStyle = color;
      ctx.beginPath();
      if (left) {
        ctx.moveTo(0, bridgeY + 18);
        ctx.lineTo(edge - 14, bridgeY + 14 - (phase % 3) * 8);
        ctx.lineTo(edge - 48 - (phase % 4) * 5, groundY - 18);
        ctx.lineTo(edge - 30, groundY + 150);
        ctx.lineTo(0, groundY + 170);
      } else {
        ctx.moveTo(edge + 14, bridgeY + 14 - (phase % 4) * 6);
        ctx.lineTo(1000, bridgeY + 18);
        ctx.lineTo(1000, groundY + 170);
        ctx.lineTo(edge + 30, groundY + 150);
        ctx.lineTo(edge + 48 + (phase % 3) * 5, groundY - 18);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(236, 183, 126, .55)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const y = groundY - 10 + i * 28;
      ctx.beginPath();
      ctx.moveTo(15, y);
      ctx.lineTo(leftBank - 35 - i * 4, y - 20 - (i + phase) % 3 * 12);
      ctx.moveTo(rightBank + 35 + i * 4, y - 20 - (i + phase) % 3 * 12);
      ctx.lineTo(985, y);
      ctx.stroke();
    }
  }

  private drawIndustrialTerrain(ctx: Canvas, game: CartGame): void {
    const { leftBank, rightBank, bridgeY, groundY } = game;
    const phase = game.sectorIndex % 10;
    ctx.fillStyle = "#59635F";
    ctx.beginPath();
    ctx.moveTo(0, bridgeY + 16);
    ctx.lineTo(leftBank - 20, bridgeY + 10);
    ctx.lineTo(leftBank - 60, groundY + 170);
    ctx.lineTo(0, groundY + 170);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rightBank + 20, bridgeY + 10);
    ctx.lineTo(1000, bridgeY + 16);
    ctx.lineTo(1000, groundY + 170);
    ctx.lineTo(rightBank + 60, groundY + 170);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#AEB7AF";
    ctx.lineWidth = 3;
    for (let x = 20; x < leftBank - 30; x += 58) {
      ctx.beginPath();
      ctx.moveTo(x, bridgeY + 16);
      ctx.lineTo(x + 30, groundY + 100);
      ctx.lineTo(x + 58, bridgeY + 16);
      ctx.stroke();
    }
    for (let x = rightBank + 30; x < 980; x += 58) {
      ctx.beginPath();
      ctx.moveTo(x, bridgeY + 16);
      ctx.lineTo(x + 30, groundY + 100);
      ctx.lineTo(x + 58, bridgeY + 16);
      ctx.stroke();
    }

    ctx.fillStyle = "#3D4744";
    for (const x of [50, 950]) {
      ctx.fillRect(x - 18, bridgeY - 150 - (phase % 3) * 12, 36, 150);
      ctx.strokeStyle = "#ADB7AF";
      ctx.strokeRect(x - 18, bridgeY - 150 - (phase % 3) * 12, 36, 150);
    }
  }

  private drawSnowTerrain(ctx: Canvas, game: CartGame): void {
    const { leftBank, rightBank, bridgeY, groundY } = game;
    const phase = game.sectorIndex % 10;
    ctx.fillStyle = "#7894A3";
    ctx.beginPath();
    ctx.moveTo(0, bridgeY + 18);
    ctx.lineTo(leftBank - 25, bridgeY - 35 - phase * 2);
    ctx.lineTo(leftBank - 60, groundY + 170);
    ctx.lineTo(0, groundY + 170);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rightBank + 25, bridgeY - 35 - (phase % 5) * 3);
    ctx.lineTo(1000, bridgeY + 18);
    ctx.lineTo(1000, groundY + 170);
    ctx.lineTo(rightBank + 60, groundY + 170);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#EFF7F7";
    ctx.beginPath();
    ctx.moveTo(0, bridgeY + 18);
    ctx.lineTo(leftBank - 25, bridgeY - 35 - phase * 2);
    ctx.lineTo(leftBank - 42, bridgeY - 18);
    ctx.lineTo(leftBank - 55, bridgeY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rightBank + 25, bridgeY - 35 - (phase % 5) * 3);
    ctx.lineTo(1000, bridgeY + 18);
    ctx.lineTo(1000, bridgeY + 38);
    ctx.lineTo(rightBank + 50, bridgeY + 18);
    ctx.closePath();
    ctx.fill();
  }

  private drawEngineeringTerrain(ctx: Canvas, game: CartGame): void {
    const { leftBank, rightBank, bridgeY, groundY } = game;
    const phase = game.sectorIndex % 10;
    ctx.fillStyle = "#9B8A67";
    ctx.beginPath();
    ctx.moveTo(0, bridgeY + 18);
    ctx.lineTo(leftBank - 18, bridgeY + 12);
    ctx.lineTo(leftBank - 52, groundY + 170);
    ctx.lineTo(0, groundY + 170);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(rightBank + 18, bridgeY + 12);
    ctx.lineTo(1000, bridgeY + 18);
    ctx.lineTo(1000, groundY + 170);
    ctx.lineTo(rightBank + 52, groundY + 170);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#D7C58F";
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(18 + i * 42, groundY + 155);
      ctx.lineTo(18 + i * 42, bridgeY + 34 + (i + phase) % 3 * 18);
      ctx.lineTo(18 + i * 42 + 34, bridgeY + 34 + (i + phase) % 3 * 18);
      ctx.lineTo(18 + i * 42 + 34, groundY + 155);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(982 - i * 42, groundY + 155);
      ctx.lineTo(982 - i * 42, bridgeY + 34 + (i + phase) % 3 * 18);
      ctx.lineTo(982 - i * 42 - 34, bridgeY + 34 + (i + phase) % 3 * 18);
      ctx.lineTo(982 - i * 42 - 34, groundY + 155);
      ctx.stroke();
    }
  }

  private drawForestDetails(ctx: Canvas, game: CartGame): void {
    ctx.save();
    ctx.fillStyle = "#35664E";
    for (const x of [42, 92, 908, 958]) {
      const y = game.bridgeY - 28;
      ctx.beginPath();
      ctx.moveTo(x, y - 48);
      ctx.lineTo(x - 14, y + 18);
      ctx.lineTo(x + 14, y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#5D402D";
      ctx.fillRect(x - 3, y + 12, 6, 26);
      ctx.fillStyle = "#35664E";
    }
    ctx.restore();
  }

  private drawIndustrialDetails(ctx: Canvas, game: CartGame): void {
    ctx.save();
    ctx.fillStyle = "#4D5A57";
    ctx.strokeStyle = "#A9B1A8";
    ctx.lineWidth = 2;
    for (const x of [70, 930]) {
      ctx.fillRect(x - 12, game.bridgeY - 125, 24, 125);
      ctx.strokeRect(x - 12, game.bridgeY - 125, 24, 125);
      ctx.fillRect(x - 22, game.bridgeY - 132, 44, 8);
    }
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = "#D7D0C1";
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(58 + i * 37 + Math.sin(game.elapsed + i) * 8, game.bridgeY - 145 - i * 8, 8 + i * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSnowDetails(ctx: Canvas, game: CartGame): void {
    ctx.save();
    ctx.fillStyle = "rgba(244, 250, 252, .82)";
    for (let i = 0; i < 38; i++) {
      const x = ((i * 67 + game.elapsed * (12 + i % 5)) % 1030) - 15;
      const y = ((i * 43 + game.elapsed * (18 + i % 3)) % (game.stageHeight - 80)) - 20;
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRiver(ctx: Canvas, game: CartGame): void {
    const world = game.sector.world ?? "Green Valley";
    if (world === "Green Valley") this.drawValleyRiver(ctx, game);
    else if (world === "Rugged Canyons") this.drawDryCanyonFloor(ctx, game);
    else if (world === "Industrial Frontier") this.drawIndustrialChannel(ctx, game);
    else if (world === "Mountain Storms") this.drawFrozenRiver(ctx, game);
    else this.drawEngineeringBasin(ctx, game);
  }

  private drawValleyRiver(ctx: Canvas, game: CartGame): void {
    const top = game.groundY + 48;
    const river = ctx.createLinearGradient(0, top, 0, game.stageHeight);
    river.addColorStop(0, "#77CDAA");
    river.addColorStop(0.55, "#2C9B8D");
    river.addColorStop(1, "#176A67");
    ctx.fillStyle = river;
    ctx.beginPath();
    ctx.moveTo(0, game.stageHeight);
    ctx.lineTo(game.leftBank - 32, top + 5);
    ctx.quadraticCurveTo(500, top + 28, game.rightBank + 32, top + 5);
    ctx.lineTo(1000, game.stageHeight);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, game.stageHeight);
    ctx.lineTo(game.leftBank - 32, top + 5);
    ctx.quadraticCurveTo(500, top + 28, game.rightBank + 32, top + 5);
    ctx.lineTo(1000, game.stageHeight);
    ctx.closePath();
    ctx.clip();
    for (let row = 0; row < 20; row++) {
      const depth = row / 19;
      const y = top + 13 + depth * Math.max(0, game.stageHeight - top - 15);
      const width = 72 + depth * 680;
      const drift = game.elapsed * (8 + row % 5) * (row % 2 === 0 ? 1 : -1);
      const center = 500 + Math.sin(game.elapsed * 0.22 + row * 1.7) * (24 + depth * 80);
      const left = Math.max(0, center - width / 2 + drift % 90);
      const right = Math.min(1000, center + width / 2 + drift % 90);
      ctx.globalAlpha = 0.1 + (1 - depth) * 0.16;
      ctx.strokeStyle = row % 5 === 0 ? "#F0C982" : "#A4D8C6";
      ctx.lineWidth = row % 5 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.bezierCurveTo(left + width * 0.28, y - 2, right - width * 0.3, y + 2, right, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDryCanyonFloor(ctx: Canvas, game: CartGame): void {
    const top = game.groundY + 48;
    ctx.fillStyle = "#6B4A3B";
    ctx.beginPath();
    ctx.moveTo(0, game.stageHeight);
    ctx.lineTo(game.leftBank - 20, top);
    ctx.quadraticCurveTo(500, top + 55, game.rightBank + 20, top);
    ctx.lineTo(1000, game.stageHeight);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(224, 169, 112, .55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(game.leftBank - 35, top + 25);
    ctx.quadraticCurveTo(500, top + 72, game.rightBank + 35, top + 25);
    ctx.stroke();
    ctx.strokeStyle = "rgba(91, 58, 45, .55)";
    for (let i = 0; i < 7; i++) {
      const y = top + 18 + i * 18;
      ctx.beginPath();
      ctx.moveTo(150 + i * 22, y);
      ctx.quadraticCurveTo(500, y + 18, 850 - i * 22, y);
      ctx.stroke();
    }
  }

  private drawIndustrialChannel(ctx: Canvas, game: CartGame): void {
    const top = game.groundY + 48;
    ctx.fillStyle = "#314744";
    ctx.fillRect(0, top, 1000, game.stageHeight - top);
    ctx.strokeStyle = "#8FA39A";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(game.leftBank - 40, top);
    ctx.lineTo(game.leftBank - 80, game.stageHeight);
    ctx.moveTo(game.rightBank + 40, top);
    ctx.lineTo(game.rightBank + 80, game.stageHeight);
    ctx.stroke();
    ctx.strokeStyle = "#697F78";
    ctx.lineWidth = 2;
    for (let y = top + 18; y < game.stageHeight; y += 28) {
      ctx.beginPath();
      ctx.moveTo(game.leftBank - 50, y);
      ctx.lineTo(game.rightBank + 50, y);
      ctx.stroke();
    }
  }

  private drawFrozenRiver(ctx: Canvas, game: CartGame): void {
    const top = game.groundY + 48;
    const ice = ctx.createLinearGradient(0, top, 0, game.stageHeight);
    ice.addColorStop(0, "#D9EEF2");
    ice.addColorStop(0.5, "#91B7C7");
    ice.addColorStop(1, "#587D92");
    ctx.fillStyle = ice;
    ctx.beginPath();
    ctx.moveTo(0, game.stageHeight);
    ctx.lineTo(game.leftBank - 28, top);
    ctx.quadraticCurveTo(500, top + 35, game.rightBank + 28, top);
    ctx.lineTo(1000, game.stageHeight);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(239, 250, 250, .82)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const y = top + 18 + i * 24;
      ctx.beginPath();
      ctx.moveTo(100 + i * 20, y);
      ctx.lineTo(180 + i * 20, y - 8);
      ctx.lineTo(260 + i * 20, y + 5);
      ctx.stroke();
    }
  }

  private drawEngineeringBasin(ctx: Canvas, game: CartGame): void {
    const top = game.groundY + 48;
    ctx.fillStyle = "#5F8F89";
    ctx.beginPath();
    ctx.moveTo(0, game.stageHeight);
    ctx.lineTo(game.leftBank - 28, top);
    ctx.quadraticCurveTo(500, top + 38, game.rightBank + 28, top);
    ctx.lineTo(1000, game.stageHeight);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#D8C998";
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const y = top + 14 + i * 24;
      ctx.beginPath();
      ctx.moveTo(game.leftBank - 40, y);
      ctx.quadraticCurveTo(500, y + 12, game.rightBank + 40, y);
      ctx.stroke();
    }
  }

  private drawRockFace(ctx: Canvas, x1: number, x2: number, top: number, bottom: number): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x1, top, x2 - x1, bottom - top);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 232, 194, .3)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const x = x1 + ((x2 - x1) / 11) * i;
      ctx.beginPath();
      ctx.moveTo(x, top + 8);
      ctx.lineTo(x + (i % 2 ? 11 : -14), top + 60 + (i % 3) * 12);
      ctx.lineTo(x + (i % 2 ? -3 : 7), bottom - 12);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = "#D2AA7A";
    for (let band = 0; band < 18; band++) {
      const y = top + 32 + band * 19;
      const wobble = Math.sin(band * 4.7 + x1) * 10;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(Math.max(x1, Math.min(x2, (x1 + x2) / 2 + wobble)), y - 7);
      ctx.lineTo(x2, y + Math.cos(band * 3.2) * 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1 + 8 + (band % 3) * 8, y + 6);
      ctx.lineTo(x1 + 27 + (band % 4) * 5, y - 8);
      ctx.moveTo(x2 - 30 - (band % 4) * 7, y + 8);
      ctx.lineTo(x2 - 8 - (band % 3) * 6, y - 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDraftGrid(ctx: Canvas, game: CartGame): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(game.leftBank - 16, game.bridgeY - 128, game.rightBank - game.leftBank + 32, 225);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 239, 215, .22)";
    ctx.lineWidth = 0.8;
    for (let x = Math.ceil((game.leftBank - 20) / 20) * 20; x < game.rightBank + 20; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, game.bridgeY - 128);
      ctx.lineTo(x, game.groundY + 96);
      ctx.stroke();
    }
    for (let y = Math.ceil((game.bridgeY - 120) / 20) * 20; y < game.groundY + 80; y += 20) {
      ctx.beginPath();
      ctx.moveTo(game.leftBank - 22, y);
      ctx.lineTo(game.rightBank + 22, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(233, 190, 132, .24)";
    ctx.lineWidth = 1.1;
    for (let x = Math.ceil((game.leftBank - 20) / 100) * 100; x < game.rightBank + 20; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, game.bridgeY - 128);
      ctx.lineTo(x, game.groundY + 96);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(243, 211, 157, .76)";
    for (let x = Math.ceil((game.leftBank - 20) / 40) * 40; x < game.rightBank + 20; x += 40) {
      for (let y = Math.ceil((game.bridgeY - 120) / 40) * 40; y < game.groundY + 80; y += 40) {
        ctx.beginPath();
        ctx.arc(x, y, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawApproaches(ctx: Canvas, game: CartGame, ui: number): void {
    const world = game.sector.world ?? "Green Valley";
    if (world === "Green Valley") {
      this.drawGreenApproaches(ctx, game);
      return;
    }
    if (world === "Rugged Canyons") {
      this.drawCanyonApproaches(ctx, game);
      return;
    }
    if (world === "Industrial Frontier") {
      this.drawIndustrialApproaches(ctx, game);
      return;
    }
    if (world === "Mountain Storms") {
      this.drawSnowApproaches(ctx, game);
      return;
    }
    this.drawEngineeringApproaches(ctx, game);
  }

  private drawApproachSurfaces(
    ctx: Canvas,
    game: CartGame,
    fill: string,
    stroke: string,
    lineWidth: number,
    depth: number,
    outerRise: number,
  ): void {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(0, game.leftPlatformY - outerRise);
    ctx.lineTo(game.leftBank, game.leftPlatformY);
    ctx.lineTo(game.leftBank, game.leftPlatformY + depth);
    ctx.lineTo(0, game.leftPlatformY + depth - outerRise * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(game.rightBank, game.rightPlatformY);
    ctx.lineTo(1000, game.rightPlatformY - outerRise);
    ctx.lineTo(1000, game.rightPlatformY + depth - outerRise * 0.25);
    ctx.lineTo(game.rightBank, game.rightPlatformY + depth);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawGreenApproaches(ctx: Canvas, game: CartGame): void {
    this.drawApproachSurfaces(ctx, game, "#6DAA54", "#D8DFA1", 2, 30, 14);
    ctx.fillStyle = "#D8DFA1";
    for (let i = 0; i < 16; i++) {
      const x = i < 8 ? 20 + i * 42 : game.rightBank + 24 + (i - 8) * 42;
      const surfaceY = i < 8 ? game.leftPlatformY : game.rightPlatformY;
      const base = surfaceY - 5 + Math.sin(i * 1.7) * 3;
      ctx.beginPath();
      ctx.moveTo(x - 5, base);
      ctx.lineTo(x - 1, base - 9);
      ctx.lineTo(x + 4, base);
      ctx.fill();
    }
  }

  private drawCanyonApproaches(ctx: Canvas, game: CartGame): void {
    this.drawApproachSurfaces(ctx, game, "#9A5B43", "#D89B68", 2, 38, 14);
  }

  private drawIndustrialApproaches(ctx: Canvas, game: CartGame): void {
    this.drawApproachSurfaces(ctx, game, "#59635F", "#B3BCB4", 3, 34, 14);
    ctx.strokeStyle = "#D0B66F";
    ctx.lineWidth = 2;
    for (let x = 18; x < game.leftBank; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, game.leftPlatformY - 14);
      ctx.lineTo(x + 18, game.leftPlatformY + 20);
      ctx.stroke();
    }
  }

  private drawSnowApproaches(ctx: Canvas, game: CartGame): void {
    this.drawApproachSurfaces(ctx, game, "#A7B9C2", "#EFF7F7", 3, 36, 14);
  }

  private drawEngineeringApproaches(ctx: Canvas, game: CartGame): void {
    this.drawApproachSurfaces(ctx, game, "#A89A78", "#DED1A6", 3, 34, 14);
    ctx.strokeStyle = "#786C53";
    ctx.lineWidth = 1;
    for (let x = 20; x < game.leftBank; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, game.leftPlatformY - 14);
      ctx.lineTo(x, game.leftPlatformY + 20);
      ctx.stroke();
    }
  }

  private drawAnchors(ctx: Canvas, game: CartGame): void {
    for (const joint of game.joints.filter((item) => item.fixed)) {
      ctx.save();
      ctx.translate(joint.x, joint.y);
      if (joint.x !== game.leftBank && joint.x !== game.rightBank && joint.y > game.bridgeY) {
        ctx.fillStyle = "#79563F";
        ctx.strokeStyle = "#E7C99D";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-14, 64);
        ctx.lineTo(-11, 12);
        ctx.lineTo(-8, 5);
        ctx.lineTo(8, 5);
        ctx.lineTo(11, 12);
        ctx.lineTo(14, 64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, 31);
        ctx.lineTo(10, 31);
        ctx.moveTo(-12, 49);
        ctx.lineTo(12, 49);
        ctx.stroke();
      }
      ctx.fillStyle = "#B98242";
      ctx.strokeStyle = "#3A251C";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-12, -9, 24, 18);
      ctx.fill();
      ctx.stroke();
      this.drawRivet(ctx, -6, -3, 2.4);
      this.drawRivet(ctx, 6, 3, 2.4);
      ctx.strokeStyle = "#F2E1C5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(0, 24);
      ctx.moveTo(-7, 23);
      ctx.lineTo(7, 23);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawMembers(ctx: Canvas, game: CartGame, ui: number): void {
    const joints = new Map(game.joints.map((joint) => [joint.id, joint]));
    for (const member of game.members) {
      const a = joints.get(member.a);
      const b = joints.get(member.b);
      if (!a || !b) continue;
      if (member.snapped) continue;
      const ratio = member.stress;
      const tint = ratio > 0.82 ? crimson : ratio > 0.55 ? amber : "";
      if (member.kind === "road") {
        this.drawRoadBlock(ctx, a, b);
      } else if (member.kind === "cable" || member.kind === "twinCable") {
        ctx.strokeStyle = member.kind === "twinCable" ? "#B98242" : "#4D7771";
        ctx.lineWidth = member.kind === "twinCable" ? 6 : 3.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = member.kind === "twinCable" ? "#E8C994" : "#B9D9C1";
        ctx.lineWidth = member.kind === "twinCable" ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        this.drawCableClips(ctx, a, b);
      } else {
        const thickness = member.kind === "deck" || member.kind === "reinforced" ? 12 : 7;
        const materialColor = member.kind === "reinforced"
          ? "#D5B475"
          : member.kind === "strut" ? "#897963" : "#A8794E";
        this.drawTimber(ctx, a, b, thickness, tint || materialColor);
        this.drawIronEnds(ctx, a, b, thickness);
      }
      if (game.mode === "test" && ratio > 0.06) this.drawStressMark(ctx, a, b, member.stressType, ratio, ui);
      if (game.selectedMemberIds.has(member.id)) {
        ctx.save();
        ctx.strokeStyle = "#F3C86B";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }
    const selected = game.members.find((member) => member.id === game.selectedMemberId);
    const a = selected && joints.get(selected.a);
    const b = selected && joints.get(selected.b);
    if (a && b) {
      ctx.save();
      ctx.strokeStyle = "#F3C86B";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawGhostMember(ctx: Canvas, game: CartGame, ui: number): void {
    if (!game.dragStart || !game.pointer || game.mode !== "draft") return;
    const start = game.dragStart;
    const connection = game.placementPoint(game.pointer);
    const end = connection ?? game.snapPoint(game.pointer);
    ctx.save();
    const material = game.tool === "pin" || game.tool === "gusset" || game.tool === "delete" ? undefined : MATERIALS[game.tool];
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const estimatedCost = material ? game.estimateMemberCost(game.tool as MaterialKind, length) : undefined;
    const angle = Math.round(Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI);
    const overLength = material && !material.deck && length > material.maxLength;
    const invalid = !connection || Boolean(overLength);
    ctx.strokeStyle = invalid ? crimson : game.tool === "cable" || game.tool === "twinCable" ? brass : "#E8E3D0";
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = game.tool === "road" || game.tool === "deck" || game.tool === "reinforced" ? 10 : 4;
    ctx.setLineDash(game.tool === "cable" || game.tool === "twinCable" ? [5, 5] : []);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#F2E1C5";
    ctx.strokeStyle = invalid ? crimson : "#3A251C";
    for (const point of [start, end]) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, point === end && invalid ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = invalid ? crimson : ink;
    ctx.font = `bold ${11 * ui}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText(
      overLength
        ? `OVER-LENGTH  ·  ${Math.round(length)}u / ${material.maxLength}u  ·  ${angle}°`
        : invalid ? "CONNECT TO A MARKED JOINT" : `${Math.round(length)}u  ·  ${angle}°  ·  ${estimatedCost ?? 0} SCRAP`,
      (start.x + end.x) / 2,
      (start.y + end.y) / 2 - 15,
    );
    ctx.restore();
  }

  private drawMemberMenu(ctx: Canvas, game: CartGame, ui: number): void {
    const menu = game.memberMenu;
    if (!menu || game.screen !== "builder" || game.mode !== "draft") return;
    const member = game.members.find((item) => item.id === menu.memberId);
    if (!member) return;
    const options = [
      { label: "SPLIT MEMBER", id: "piece:split" },
      { label: "DELETE MEMBER", id: "piece:delete" },
      { label: "EDIT NODE", id: "piece:move" },
      { label: "CLOSE", id: "piece:close" },
    ];
    const padding = 7 * ui;
    const width = 148 * ui;
    const headerHeight = 28 * ui;
    const rowHeight = 27 * ui;
    const height = padding * 2 + headerHeight + rowHeight * options.length;
    const x = Math.max(8 * ui, Math.min(1000 - width - 8 * ui, menu.x + 10 * ui));
    const y = Math.max(8 * ui, Math.min(game.stageHeight - height - 8 * ui, menu.y + 10 * ui));
    ctx.save();
    ctx.fillStyle = "rgba(31, 35, 31, .97)";
    ctx.strokeStyle = "#D2B47A";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "rgba(0, 0, 0, .48)";
    ctx.shadowBlur = 12 * ui;
    ctx.fillRect(x, y, width, height);
    ctx.shadowBlur = 0;
    ctx.strokeRect(x, y, width, height);
    this.text(ctx, `${member.kind.toUpperCase()} MEMBER`, x + width / 2, y + 18 * ui, 9.5, ui, "#E8CC94", "bold", "center");
    ctx.restore();
    const splitProjection = (() => {
      const a = game.joints.find((joint) => joint.id === member.a);
      const b = game.joints.find((joint) => joint.id === member.b);
      if (!a || !b) return undefined;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lengthSquared = dx * dx + dy * dy;
      const fraction = lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((menu.point.x - a.x) * dx + (menu.point.y - a.y) * dy) / lengthSquared));
      return fraction > 0.08 && fraction < 0.92;
    })();
    options.forEach((option, index) => {
      const rect = {
        x: x + padding,
        y: y + padding + headerHeight + index * rowHeight,
        width: width - padding * 2,
        height: rowHeight - 3 * ui,
      };
      this.button(
        ctx,
        game,
        rect,
        option.label,
        option.id,
        ui,
        false,
        option.id === "piece:split" && !splitProjection,
      );
    });
  }

  private drawConnectionTargets(ctx: Canvas, game: CartGame): void {
    if (!game.dragStart || game.mode !== "draft") return;
    ctx.save();
    for (const joint of game.joints) {
      ctx.strokeStyle = joint.fixed ? "#F3C86B" : "#7DFFB2";
      ctx.fillStyle = joint.fixed ? "rgba(243, 200, 107, .16)" : "rgba(125, 255, 178, .12)";
      ctx.lineWidth = joint.fixed ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(joint.x, joint.y, joint.fixed ? 13 : 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawJoints(ctx: Canvas, game: CartGame): void {
    for (const joint of game.joints.filter((item) => !item.fixed)) {
      ctx.save();
      ctx.translate(joint.x, joint.y);
      if (game.selectedJointId === joint.id || game.selectedJointIds.has(joint.id)) {
        ctx.strokeStyle = game.movingJointInvalid || game.selectionMoveInvalid ? crimson : "#7DFFB2";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (joint.fracture > 0.55) {
        ctx.strokeStyle = crimson;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(-2, -1);
        ctx.lineTo(-6, 6);
        ctx.moveTo(4, -7);
        ctx.lineTo(0, -2);
        ctx.lineTo(6, 5);
        ctx.stroke();
      }
      ctx.fillStyle = "#F2E1C5";
      ctx.strokeStyle = "#3A251C";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.rect(-5, -5, 10, 10);
      ctx.fill();
      ctx.stroke();
      this.drawRivet(ctx, 0, 0, 2.1);
      if (joint.gusset) {
        ctx.fillStyle = brass;
        ctx.strokeStyle = pale;
        ctx.beginPath();
        ctx.moveTo(-10, -9);
        ctx.lineTo(9, -9);
        ctx.lineTo(10, 7);
        ctx.lineTo(-7, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawRivet(ctx, -5, -4, 1.5);
        this.drawRivet(ctx, 5, 4, 1.5);
      }
      ctx.restore();
    }
  }

  private drawTimber(ctx: Canvas, a: { x: number; y: number }, b: { x: number; y: number }, thickness: number, color: string): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const px = -dy / length * thickness / 2;
    const py = dx / length * thickness / 2;
    ctx.save();
    ctx.fillStyle = "#634431";
    ctx.strokeStyle = "#F2E1C5";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a.x + px, a.y + py);
    ctx.lineTo(b.x + px, b.y + py);
    ctx.lineTo(b.x - px, b.y - py);
    ctx.lineTo(a.x - px, a.y - py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const inset = Math.min(1.7, thickness * 0.16);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.6, thickness - inset * 2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 230, 190, .52)";
    ctx.lineWidth = 0.85;
    for (let i = 0; i < 3; i++) {
      const offset = (i - 1) * thickness * 0.2;
      ctx.beginPath();
      const normalX = px / (thickness / 2 || 1);
      const normalY = py / (thickness / 2 || 1);
      ctx.moveTo(a.x + normalX * offset + dx * 0.08, a.y + normalY * offset + dy * 0.08);
      ctx.lineTo(b.x + normalX * offset - dx * 0.08, b.y + normalY * offset - dy * 0.08);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRoadBlock(ctx: Canvas, a: { x: number; y: number }, b: { x: number; y: number }): void {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    ctx.save();
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.fillStyle = "#35423D";
    ctx.strokeStyle = "#1E2A27";
    ctx.lineWidth = 1.4;
    ctx.fillRect(-length / 2, -6, length, 12);
    ctx.strokeRect(-length / 2, -6, length, 12);
    ctx.fillStyle = "rgba(255, 255, 255, .09)";
    ctx.fillRect(-length / 2 + 2, -4.5, Math.max(0, length - 4), 2);
    ctx.strokeStyle = "#E8CC94";
    ctx.lineWidth = 1;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(-length / 2 + 5, 1);
    ctx.lineTo(length / 2 - 5, 1);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const x of [-length / 2 + 4, length / 2 - 4]) {
      ctx.fillStyle = "#D2B47A";
      ctx.beginPath();
      ctx.arc(x, -3, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawIronEnds(ctx: Canvas, a: { x: number; y: number }, b: { x: number; y: number }, thickness: number): void {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    for (const point of [a, b]) {
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(angle);
      ctx.fillStyle = "#725640";
      ctx.strokeStyle = "#38251B";
      ctx.lineWidth = 1;
      ctx.fillRect(-3.2, -thickness / 2 - 1, 6.4, thickness + 2);
      ctx.strokeRect(-3.2, -thickness / 2 - 1, 6.4, thickness + 2);
      this.drawRivet(ctx, 0, -thickness * 0.27, 1.35);
      this.drawRivet(ctx, 0, thickness * 0.27, 1.35);
      ctx.restore();
    }
  }

  private drawCableClips(ctx: Canvas, a: Joint, b: Joint): void {
    for (const t of [0.18, 0.5, 0.82]) {
      ctx.fillStyle = "#D3B578";
      ctx.strokeStyle = "#493327";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawRivet(ctx: Canvas, x: number, y: number, radius: number): void {
    ctx.fillStyle = "#E4C58F";
    ctx.strokeStyle = "#3A251C";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(58, 37, 28, .62)";
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.5, y);
    ctx.lineTo(x + radius * 0.5, y);
    ctx.stroke();
  }

  private drawStressMark(ctx: Canvas, a: Joint, b: Joint, type: Member["stressType"], ratio: number, ui: number): void {
    const color = ratio > 0.82 ? crimson : amber;
    ctx.save();
    ctx.font = `bold ${9.5 * ui}px Georgia, serif`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(`${type === "tension" ? "T" : "C"} ${Math.min(999, Math.round(ratio * 100))}%`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 10);
    ctx.restore();
  }

  private drawCargo(ctx: Canvas, game: CartGame): void {
    const cargo = game.cargo;
    if (!cargo) return;
    ctx.save();
    ctx.translate(cargo.x, cargo.y);
    ctx.rotate(cargo.angle);
    ctx.fillStyle = "rgba(12, 25, 26, .32)";
    ctx.beginPath();
    ctx.ellipse(2, 8, 39, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#303938";
    ctx.strokeStyle = "#182321";
    ctx.lineWidth = 1.5;
    for (const wheelX of [-25, -11, 17, 31]) {
      ctx.beginPath();
      ctx.arc(wheelX, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#A9B2A8";
      ctx.beginPath();
      ctx.arc(wheelX, 0, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#D6B86F";
      ctx.beginPath();
      ctx.arc(wheelX, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(wheelX, 0);
      ctx.rotate(cargo.wheelRotation);
      ctx.strokeStyle = "#46504A";
      ctx.lineWidth = 0.8;
      for (let spoke = 0; spoke < 4; spoke++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(0, -3.8);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "#303938";
    }

    ctx.fillStyle = "#35443E";
    ctx.fillRect(-34, -12, 70, 5);
    ctx.fillStyle = "#6D5537";
    ctx.fillRect(-33, -29, 42, 18);
    ctx.fillStyle = "#947345";
    ctx.fillRect(-33, -30, 43, 3);
    ctx.strokeStyle = "#C4A66B";
    ctx.lineWidth = 1;
    ctx.strokeRect(-30, -26, 36, 12);
    for (const plankY of [-23, -19, -15]) {
      ctx.beginPath();
      ctx.moveTo(-29, plankY);
      ctx.lineTo(5, plankY);
      ctx.stroke();
    }

    if (cargo.kind === "keg") {
      ctx.fillStyle = "#7F452E";
      ctx.beginPath();
      ctx.ellipse(-12, -30, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#D2B47A";
      ctx.beginPath();
      ctx.moveTo(-22, -32);
      ctx.lineTo(-2, -32);
      ctx.moveTo(-22, -28);
      ctx.lineTo(-2, -28);
      ctx.stroke();
    } else if (cargo.kind === "ram") {
      ctx.fillStyle = "#564B38";
      ctx.fillRect(-26, -40, 26, 10);
      ctx.fillStyle = "#C1A46B";
      ctx.fillRect(-23, -43, 20, 3);
      ctx.fillRect(-22, -30, 3, 4);
      ctx.fillRect(-7, -30, 3, 4);
    } else if (cargo.kind === "scout") {
      ctx.fillStyle = "#4E554A";
      ctx.fillRect(-29, -39, 32, 10);
      ctx.strokeStyle = "#D1C49B";
      ctx.lineWidth = 1.4;
      for (const x of [-25, -17, -9, -1]) {
        ctx.beginPath();
        ctx.moveTo(x, -38);
        ctx.lineTo(x, -30);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#B58D52";
      ctx.fillRect(-26, -38, 13, 8);
      ctx.fillStyle = "#D3B476";
      ctx.fillRect(-12, -36, 11, 6);
      ctx.strokeStyle = "#735737";
      ctx.strokeRect(-26, -38, 13, 8);
      ctx.strokeRect(-12, -36, 11, 6);
    }

    ctx.fillStyle = "#9A3F2F";
    ctx.beginPath();
    ctx.moveTo(8, -11);
    ctx.lineTo(10, -34);
    ctx.quadraticCurveTo(11, -39, 17, -40);
    ctx.lineTo(27, -40);
    ctx.quadraticCurveTo(31, -39, 33, -34);
    ctx.lineTo(36, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#4C392D";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#6E9DA1";
    ctx.beginPath();
    ctx.moveTo(15, -36);
    ctx.lineTo(25, -36);
    ctx.lineTo(29, -25);
    ctx.lineTo(14, -25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#D8C78F";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#F5D988";
    ctx.beginPath();
    ctx.ellipse(34, -17, 2.4, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#303638";
    ctx.fillRect(32, -11, 7, 3);
    ctx.fillRect(-35, -12, 5, 3);
    ctx.fillStyle = "#E8E0C8";
    ctx.fillRect(33, -13, 3, 2);
    ctx.fillStyle = "#715438";
    ctx.fillRect(11, -9, 18, 2);
    ctx.restore();
  }

  private drawParticles(ctx: Canvas, game: CartGame): void {
    ctx.save();
    for (const particle of game.particles) {
      ctx.globalAlpha = Math.min(1, particle.life * 2);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    ctx.restore();
  }

  private drawSelectionBox(ctx: Canvas, game: CartGame): void {
    const box = game.selectionBox;
    if (!box || !game.selectionMode) return;
    ctx.save();
    ctx.fillStyle = "rgba(243, 200, 107, .14)";
    ctx.strokeStyle = "#F3C86B";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.fillRect(box.x, box.y, box.width, box.height);
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    ctx.restore();
  }

  private drawDebris(ctx: Canvas, game: CartGame): void {
    for (const fragment of game.debris) {
      const halfX = Math.cos(fragment.angle) * fragment.length / 2;
      const halfY = Math.sin(fragment.angle) * fragment.length / 2;
      const a = { x: fragment.x - halfX, y: fragment.y - halfY };
      const b = { x: fragment.x + halfX, y: fragment.y + halfY };
      ctx.save();
      ctx.globalAlpha = Math.min(1, fragment.life / 0.45);
      if (fragment.kind === "road") {
        this.drawRoadBlock(ctx, a, b);
      } else if (fragment.kind === "cable" || fragment.kind === "twinCable") {
        ctx.strokeStyle = fragment.kind === "twinCable" ? "#B98242" : "#4D7771";
        ctx.lineWidth = fragment.kind === "twinCable" ? 6 : 3.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (fragment.kind === "twinCable") {
          ctx.strokeStyle = "#E8C994";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      } else {
        const thickness = fragment.kind === "deck" || fragment.kind === "reinforced" ? 12 : 7;
        const color = fragment.kind === "reinforced"
          ? "#D5B475"
          : fragment.kind === "strut" ? "#897963" : "#A8794E";
        this.drawTimber(ctx, a, b, thickness, color);
        this.drawIronEnds(ctx, a, b, thickness);
      }
      ctx.restore();
    }
  }

  private drawFailureSequence(ctx: Canvas, game: CartGame, ui: number): void {
    const width = 242 * ui;
    const height = 35 * ui;
    const x = (1000 - width) / 2;
    const y = Math.max(105 * ui, game.bridgeY - 112 * ui);
    const pulse = 0.78 + Math.sin(game.elapsed * 18) * 0.12;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = "rgba(57, 34, 29, .94)";
    ctx.strokeStyle = "#D26B50";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);
    this.text(ctx, "STRUCTURE FAILING", 500, y + 15 * ui, 10, ui, "#FFD2B4", "bold", "center");
    this.text(ctx, "WATCH THE SPAN GIVE WAY", 500, y + 28 * ui, 7.5, ui, "#E9B09F", "bold", "center");
    ctx.restore();
  }

  private drawHeader(ctx: Canvas, game: CartGame, ui: number): void {
    const touch = ui > 1.15;
    const top = 12 * ui;
    const height = 52 * ui;
    const sectorRect = touch ? { x: 12, y: top, width: 195, height } : { x: 16, y: top, width: 290, height };
    const spendRect = touch ? { x: 217, y: top, width: 323, height } : { x: 318, y: top, width: 330, height };
    const recordRect = touch ? { x: 550, y: top, width: 150, height } : { x: 656, y: top, width: 188, height };
    const soundRect = touch ? { x: 709, y: top, width: 132, height } : { x: 852, y: top, width: 60, height };
    const levelsRect = touch ? { x: 851, y: top, width: 137, height } : { x: 920, y: top, width: 64, height };
    ctx.save();
    this.panel(ctx, sectorRect, ui, true);
    this.panel(ctx, spendRect, ui, true);
    this.panel(ctx, recordRect, ui, true);

    this.text(
      ctx,
      `${String(game.sectorIndex + 1).padStart(2, "0")} / ${game.gauntletRun ? "∞" : String(SECTORS.length).padStart(2, "0")}`,
      sectorRect.x + 12,
      top + 19 * ui,
      8,
      ui,
      brass,
      "bold",
    );
    const sectorName = touch && game.sector.name.length > 11 ? `${game.sector.name.slice(0, 10)}…` : game.sector.name.toUpperCase();
    this.text(ctx, sectorName, sectorRect.x + 12, top + 39 * ui, touch ? 8.5 : 14, ui, ink, "bold");
    const medalX = sectorRect.x + sectorRect.width - 39;
    this.drawMedalPips(ctx, medalX, top + height / 2, game.bestMedal, ui);

    const budgetX = spendRect.x + 14;
    this.text(ctx, "SPEND", budgetX, top + 17 * ui, 7.5, ui, brass, "bold");
    this.text(ctx, `${game.spend} / ${Math.floor(game.riskBudget)}`, budgetX + 52, top + 18 * ui, 10, ui, game.canAfford ? ink : crimson, "bold");
    const barX = budgetX;
    const barY = top + 29 * ui;
    const barWidth = spendRect.width - 28;
    ctx.fillStyle = "rgba(58, 37, 28, .76)";
    ctx.fillRect(barX, barY, barWidth, 7 * ui);
    ctx.fillStyle = game.canAfford ? amber : crimson;
    ctx.fillRect(barX, barY, barWidth * Math.min(1, game.spend / Math.max(1, game.riskBudget)), 7 * ui);
    const parRatio = Math.min(1, game.sector.par / Math.max(1, game.riskBudget));
    for (const [ratio, color, heightRatio] of [
      [parRatio * 0.68, "#E8B56E", 1],
      [parRatio * 0.85, "#F2E1C5", 0.78],
      [parRatio, pale, 1],
    ] as const) {
      ctx.fillStyle = color;
      ctx.fillRect(barX + barWidth * ratio - 1, barY - 2 * ui, 2, 11 * ui * heightRatio);
    }
    this.text(ctx, touch ? `PAR ${game.sector.par}` : `GOLD     SILVER     PAR ${game.sector.par}`, barX, top + 46 * ui, touch ? 9 : 9.5, ui, "#F2E1C5", "bold");

    const best = game.bestCost;
    const saved = best === undefined ? "—" : String(Math.max(0, game.sector.budget - best));
    this.text(ctx, `BEST ${best ?? "—"}`, recordRect.x + 12, top + 21 * ui, 8, ui, pale, "bold");
    this.text(ctx, touch ? `SAVED ${game.cumulativeSavings}` : `BEST ${saved} · ALL ${game.cumulativeSavings}`, recordRect.x + 12, top + 40 * ui, 9.5, ui, brass, "bold");

    this.button(ctx, game, soundRect, game.soundOn ? (touch ? "SND ON" : "SOUND") : (touch ? "SND OFF" : "MUTED"), "mute", ui);
    this.button(ctx, game, levelsRect, "LEVELS", "campaign", ui, false);
    ctx.restore();
  }

  private drawDock(ctx: Canvas, game: CartGame, ui: number): void {
    if (ui > 1.15) {
      this.drawTouchDock(ctx, game, ui);
    } else {
      const tools: ToolKind[] = ["road", "deck", "reinforced", "strut", "cable", "twinCable", "pin", "gusset"];
      const cardWidth = 82;
      const gap = 6;
      const barWidth = tools.length * cardWidth + (tools.length - 1) * gap + 28;
      const x = (1000 - barWidth) / 2;
      const y = game.stageHeight - 70;
      this.panel(ctx, { x, y, width: barWidth, height: 58 }, ui, true);
      tools.forEach((kind, index) => {
        this.materialCard(ctx, game, { x: x + 14 + index * (cardWidth + gap), y: y + 7, width: cardWidth, height: 44 }, kind, ui);
      });
    }
    this.drawSideTools(ctx, game, ui);
  }

  private drawTouchDock(ctx: Canvas, game: CartGame, ui: number): void {
    const y = game.stageHeight - 74 * ui;
    const h = 66 * ui;
    this.panel(ctx, { x: 8, y, width: 984, height: h }, ui, true);
    const tools: ToolKind[] = ["road", "deck", "reinforced", "strut", "cable", "twinCable", "pin", "gusset"];
    const firstX = (1000 - tools.length * 108) / 2 + 2;
    tools.forEach((kind, index) => {
      this.materialCard(ctx, game, { x: firstX + index * 108, y: y + 7 * ui, width: 104, height: 52 * ui }, kind, ui);
    });
  }

  private drawSideTools(ctx: Canvas, game: CartGame, ui: number): void {
    const width = 142 * ui;
    const x = 1000 - width - 10 * ui;
    const y = 72 * ui;
    const rows = 10;
    const padding = 6 * ui;
    const headerHeight = 24 * ui;
    const gap = 3 * ui;
    const dockTop = game.stageHeight - (ui > 1.15 ? 74 : 70) * ui;
    const available = Math.max(0, dockTop - y - 8 * ui);
    const rowHeight = Math.min(27 * ui, Math.max(12 * ui,
      (available - padding * 2 - headerHeight - gap * (rows - 1)) / rows));
    const height = padding * 2 + headerHeight + rowHeight * rows + gap * (rows - 1);
    game.addButton("side-panel-block", { x, y, width, height });
    ctx.save();
    ctx.fillStyle = "rgba(46, 37, 31, .88)";
    ctx.strokeStyle = "rgba(220, 187, 137, .78)";
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);
    this.text(ctx, "TOOLS", x + width / 2, y + 17 * ui, 10, ui, "#E8CC94", "bold", "center");
    ctx.restore();

    const innerX = x + padding;
    const innerWidth = width - padding * 2;
    const columnGap = 4 * ui;
    const columnWidth = (innerWidth - columnGap) / 2;
    const rowY = (index: number) => y + padding + headerHeight + index * (rowHeight + gap);
    const button = (label: string, id: string, col: number, row: number, active = false, disabled = false, full = false) => {
      this.button(
        ctx,
        game,
        {
          x: full ? innerX : innerX + col * (columnWidth + columnGap),
          y: rowY(row),
          width: full ? innerWidth : columnWidth,
          height: rowHeight,
        },
        label,
        id,
        ui,
        active,
        disabled,
      );
    };
    const editingDisabled = game.mode !== "draft";
    button("UNDO", "undo", 0, 0);
    button("REDO", "redo", 1, 0);
    button("CLEAR", "clear", 0, 1);
    button("RESET", "reset", 1, 1);
    button(game.panMode ? "PAN ON" : "PAN", "pan", 0, 2, game.panMode);
    button(`FIX ${game.data.repairs}`, "patch", 1, 2, false, game.data.repairs < 1);
    button("− ZOOM", "zoom-out", 0, 3);
    button("+ ZOOM", "zoom-in", 1, 3);
    button(`${Math.round(game.cameraZoom * 100)}%`, "zoom-reset", 0, 4);
    button(game.data.riskEnabled ? "RISK +" : "RISK", "risk", 1, 4, game.data.riskEnabled, game.mode === "test" || game.gauntletRun);
    button("SELECT", "select-mode", 0, 5, game.selectionMode, editingDisabled, true);
    button("COPY", "selection-copy", 0, 6, false, editingDisabled || !game.selectedMemberIds.size);
    button("PASTE", "selection-paste", 1, 6, false, editingDisabled || !game.hasSelectionClipboard);
    button("DELETE", "selection-delete", 0, 7, false, editingDisabled || !game.hasSelection);
    button("MOVE", "selection-move", 1, 7, game.selectionMoveMode, editingDisabled || !game.hasMovableSelection);
    button("ERASE MEMBER", "tool:delete", 0, 8, game.tool === "delete", editingDisabled);
    button("CLEAR SEL", "selection-clear", 1, 8, false, !game.hasSelection);
    this.primaryTestButton(ctx, game, {
      x: innerX,
      y: rowY(9),
      width: innerWidth,
      height: rowHeight,
    }, ui);
  }

  private primaryTestButton(ctx: Canvas, game: CartGame, rect: Rect, ui: number): void {
    const id = game.mode === "draft" ? "test" : "draft";
    this.button(ctx, game, rect, game.mode === "draft" ? "TEST LOAD" : "DRAFT", id, ui, true, game.mode === "draft" && !game.canAfford);
  }

  private materialCard(ctx: Canvas, game: CartGame, rect: Rect, kind: ToolKind, ui: number): void {
    const labels: Record<ToolKind, string> = {
      road: "ROAD",
      deck: "WOOD",
      reinforced: "OAK",
      strut: "STEEL",
      cable: "WIRE",
      twinCable: "TWIN",
      pin: "PIN",
      gusset: "GUSSET",
      delete: "DELETE",
    };
    const motion = this.button(ctx, game, rect, "", `tool:${kind}`, ui, game.tool === kind, game.mode === "test");
    ctx.save();
    this.applyButtonTransform(ctx, rect, motion);
    this.drawMaterialGlyph(ctx, rect.x + rect.width / 2, rect.y + rect.height * 0.3, kind, ui);
    this.text(
      ctx,
      labels[kind],
      rect.x + rect.width / 2,
      rect.y + rect.height - 5.2 * ui,
      7.2,
      ui,
      game.tool === kind ? dark : pale,
      "bold",
      "center",
    );
    if (motion.wasHovered || (!game.hoverEnabled && game.tool === kind)) {
      this.drawMaterialTooltip(ctx, game, rect, kind, ui);
    }
    ctx.restore();
  }

  private drawMaterialGlyph(ctx: Canvas, x: number, y: number, kind: ToolKind, ui: number): void {
    const s = ui;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = kind === "cable" || kind === "twinCable" ? "#E8B56E" : pale;
    ctx.fillStyle = kind === "reinforced" || kind === "gusset" ? "#C39552" : "#587C71";
    ctx.lineWidth = Math.max(1, 1.35 * s);
    if (kind === "road") {
      ctx.fillStyle = "#35423D";
      ctx.strokeStyle = "#D2B47A";
      ctx.fillRect(-10 * s, -5 * s, 20 * s, 10 * s);
      ctx.strokeRect(-10 * s, -5 * s, 20 * s, 10 * s);
      ctx.setLineDash([3 * s, 3 * s]);
      ctx.beginPath();
      ctx.moveTo(-7 * s, 0);
      ctx.lineTo(7 * s, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (kind === "deck" || kind === "reinforced") {
      ctx.beginPath();
      ctx.moveTo(-10 * s, -4 * s);
      ctx.lineTo(10 * s, -4 * s);
      ctx.lineTo(10 * s, 4 * s);
      ctx.lineTo(-10 * s, 4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6 * s, -1 * s);
      ctx.quadraticCurveTo(0, -3 * s, 6 * s, 0);
      ctx.stroke();
      if (kind === "reinforced") {
        ctx.beginPath();
        ctx.moveTo(-5 * s, -4 * s);
        ctx.lineTo(-5 * s, 4 * s);
        ctx.moveTo(5 * s, -4 * s);
        ctx.lineTo(5 * s, 4 * s);
        ctx.stroke();
      }
    } else if (kind === "strut") {
      ctx.beginPath();
      ctx.moveTo(-8 * s, -5 * s);
      ctx.lineTo(8 * s, -5 * s);
      ctx.moveTo(-2 * s, -5 * s);
      ctx.lineTo(-2 * s, 5 * s);
      ctx.moveTo(2 * s, -5 * s);
      ctx.lineTo(2 * s, 5 * s);
      ctx.moveTo(-8 * s, 5 * s);
      ctx.lineTo(8 * s, 5 * s);
      ctx.stroke();
    } else if (kind === "cable" || kind === "twinCable") {
      for (let strand = 0; strand < (kind === "cable" ? 1 : 2); strand++) {
        const offset = (strand - 0.5) * 4 * s;
        ctx.beginPath();
        ctx.moveTo(-10 * s, offset + 2 * s);
        ctx.bezierCurveTo(-3 * s, offset - 6 * s, 3 * s, offset + 6 * s, 10 * s, offset - 2 * s);
        ctx.stroke();
      }
      for (const clip of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.arc(clip * s, 0, 1.35 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (kind === "pin") {
      ctx.beginPath();
      ctx.moveTo(-5 * s, -5 * s);
      ctx.lineTo(5 * s, -5 * s);
      ctx.lineTo(3 * s, -1 * s);
      ctx.lineTo(1.5 * s, 6 * s);
      ctx.lineTo(-1.5 * s, 6 * s);
      ctx.lineTo(-3 * s, -1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4 * s, -2 * s);
      ctx.lineTo(4 * s, -2 * s);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-9 * s, -6 * s);
      ctx.lineTo(8 * s, -6 * s);
      ctx.lineTo(8 * s, 7 * s);
      ctx.lineTo(-8 * s, 7 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const rivet of [-4, 4]) {
        ctx.beginPath();
        ctx.arc(rivet * s, 0, 1.2 * s, 0, Math.PI * 2);
        ctx.fillStyle = pale;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawMaterialTooltip(ctx: Canvas, game: CartGame, rect: Rect, kind: ToolKind, ui: number): void {
    const touch = ui > 1.15;
    const materialKind: MaterialKind | undefined = kind === "pin" || kind === "gusset" || kind === "delete"
      ? undefined
      : kind;
    const spec = materialKind ? MATERIALS[materialKind] : undefined;
    const title = spec?.label.toUpperCase() ?? (kind === "pin" ? "ANCHOR PIN" : kind === "gusset" ? "GUSSET PLATE" : "DELETE MEMBER");
    const lineOne = materialKind
      ? `COST ${game.getMaterialPricePer100(materialKind)} SCRAP / 100u  (${(game.getMaterialPricePer100(materialKind) / 100).toFixed(2)}/u)`
      : kind === "delete"
        ? "SELECT A MEMBER   ·   REFUND ITS COST"
        : `${kind === "pin" ? PIN_COST : GUSSET_COST} SCRAP   ·   ${kind === "pin" ? "FIXED ANCHOR" : "JOINT REINFORCEMENT"}`;
    const lineTwo = spec
      ? `WT ${spec.weightPerUnit.toFixed(2)}/u  ·  T ${spec.tensionLimit}  C ${spec.compressionLimit}  B ${spec.bendingLimit}  ·  MAX ${spec.maxLength}u`
      : kind === "pin"
        ? "Adds a fixed footing outside the span"
        : kind === "gusset"
          ? "Raises the joint's fracture threshold"
          : "Tap or drag close to remove a member";
    const width = touch ? 300 : 212;
    const height = (touch ? 71 : 67) * ui;
    const x = Math.max(16, Math.min(1000 - width - 16, rect.x + rect.width / 2 - width / 2));
    const y = rect.y - height - 12 * ui;
    this.panel(ctx, { x, y, width, height }, ui, true);
    this.text(ctx, title, x + 12, y + 17 * ui, 9, ui, brass, "bold");
    this.text(ctx, lineOne, x + 12, y + 37 * ui, 8, ui, pale, "bold");
    this.text(ctx, lineTwo, x + 12, y + 54 * ui, 9.5, ui, "#F2E1C5", "normal");
  }

  private drawMedalPips(ctx: Canvas, x: number, y: number, medal: number, ui: number): void {
    const colors = ["#B86D46", "#F2E1C5", "#E8B56E"];
    for (let index = 0; index < colors.length; index++) {
      ctx.beginPath();
      ctx.fillStyle = medal > index ? colors[index]! : "rgba(255, 240, 218, .2)";
      ctx.strokeStyle = medal > index ? "#FFF0D5" : "rgba(255, 240, 218, .32)";
      ctx.lineWidth = 0.8;
      ctx.arc(x + index * 11 * ui, y, 3.2 * ui, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawDockDivider(ctx: Canvas, x: number, y: number, height: number): void {
    ctx.strokeStyle = "rgba(255, 239, 215, .28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + height);
    ctx.stroke();
  }

  private panel(ctx: Canvas, rect: Rect, ui: number, brassEdge = false): void {
    ctx.save();
    ctx.shadowColor = "rgba(37, 23, 16, .5)";
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3 * ui;
    ctx.shadowBlur = 5 * ui;
    ctx.fillStyle = "rgba(71, 45, 31, .94)";
    ctx.strokeStyle = brassEdge ? "rgba(232, 181, 110, .82)" : "rgba(255, 239, 215, .34)";
    ctx.lineWidth = 1;
    this.beveledRect(ctx, rect, 5);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.restore();
  }

  private beveledRect(ctx: Canvas, rect: Rect, cut: number): void {
    const bevel = Math.min(cut, rect.width / 5, rect.height / 5);
    ctx.beginPath();
    ctx.moveTo(rect.x + bevel, rect.y);
    ctx.lineTo(rect.x + rect.width - bevel, rect.y);
    ctx.lineTo(rect.x + rect.width, rect.y + bevel);
    ctx.lineTo(rect.x + rect.width, rect.y + rect.height - bevel);
    ctx.lineTo(rect.x + rect.width - bevel, rect.y + rect.height);
    ctx.lineTo(rect.x + bevel, rect.y + rect.height);
    ctx.lineTo(rect.x, rect.y + rect.height - bevel);
    ctx.lineTo(rect.x, rect.y + bevel);
    ctx.closePath();
  }

  private drawMenuHero(ctx: Canvas, game: CartGame, rect: Rect, ui: number): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.clip();

    const compact = ui > 1.15;
    const centerX = compact ? rect.x + rect.width * 0.5 : rect.x + rect.width * 0.36;
    const horizon = rect.y + rect.height * (compact ? 0.62 : 0.58);
    const sky = ctx.createLinearGradient(0, rect.y, 0, horizon);
    sky.addColorStop(0, "#BFDCC6");
    sky.addColorStop(0.55, "#82B29A");
    sky.addColorStop(1, "#4E7E6B");
    ctx.fillStyle = sky;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

    ctx.fillStyle = "#6E9274";
    ctx.beginPath();
    ctx.moveTo(rect.x, horizon);
    for (let x = rect.x; x <= rect.x + rect.width; x += 24) {
      const ridge = 48 + Math.sin(x * 0.018) * 26 + Math.sin(x * 0.041) * 12;
      ctx.lineTo(x, horizon - ridge);
    }
    ctx.lineTo(rect.x + rect.width, rect.y + rect.height);
    ctx.lineTo(rect.x, rect.y + rect.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#385D4C";
    ctx.beginPath();
    ctx.moveTo(rect.x, horizon + 28);
    ctx.lineTo(rect.x + rect.width * 0.23, horizon - 26);
    ctx.lineTo(rect.x + rect.width * 0.42, horizon + 8);
    ctx.lineTo(rect.x + rect.width * 0.56, horizon - 34);
    ctx.lineTo(rect.x + rect.width, horizon + 30);
    ctx.lineTo(rect.x + rect.width, rect.y + rect.height);
    ctx.lineTo(rect.x, rect.y + rect.height);
    ctx.closePath();
    ctx.fill();

    const water = ctx.createLinearGradient(0, horizon + 8, 0, rect.y + rect.height);
    water.addColorStop(0, "#69AFA1");
    water.addColorStop(1, "#1D5A5A");
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.moveTo(rect.x, horizon + 38);
    ctx.quadraticCurveTo(centerX, horizon + 20, rect.x + rect.width, horizon + 42);
    ctx.lineTo(rect.x + rect.width, rect.y + rect.height);
    ctx.lineTo(rect.x, rect.y + rect.height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(224, 238, 210, .42)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const y = horizon + 64 + i * 28;
      ctx.beginPath();
      ctx.moveTo(rect.x + 10 + i * 18, y);
      ctx.quadraticCurveTo(centerX, y - 8 + Math.sin(game.elapsed + i) * 4, rect.x + rect.width - 10 - i * 18, y + 3);
      ctx.stroke();
    }

    const deckY = horizon + 18;
    ctx.strokeStyle = "#E8C86F";
    ctx.lineWidth = compact ? 10 : 12;
    ctx.beginPath();
    ctx.moveTo(rect.x + rect.width * 0.12, deckY);
    ctx.lineTo(rect.x + rect.width * (compact ? 0.84 : 0.64), deckY);
    ctx.stroke();
    ctx.strokeStyle = "#8D5E3C";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rect.x + rect.width * 0.12, deckY - 4);
    ctx.lineTo(rect.x + rect.width * (compact ? 0.84 : 0.64), deckY - 4);
    ctx.stroke();
    ctx.strokeStyle = "#F3D993";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rect.x + rect.width * 0.20, deckY);
    ctx.lineTo(rect.x + rect.width * 0.32, deckY - 48);
    ctx.lineTo(rect.x + rect.width * 0.44, deckY);
    ctx.moveTo(rect.x + rect.width * 0.44, deckY);
    ctx.lineTo(rect.x + rect.width * 0.56, deckY - 48);
    ctx.lineTo(rect.x + rect.width * (compact ? 0.68 : 0.64), deckY);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 248, 218, .72)";
    for (let i = 0; i < 18; i++) {
      const x = rect.x + ((i * 97 + game.elapsed * 9) % rect.width);
      const y = rect.y + 32 + (i * 53 % Math.max(80, rect.height * 0.38));
      ctx.beginPath();
      ctx.arc(x, y, i % 4 === 0 ? 2 : 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTitle(ctx: Canvas, game: CartGame, ui: number): void {
    const compact = ui > 1.15;
    const height = game.stageHeight;
    ctx.save();
    const hero = compact
      ? { x: 36, y: 82, width: 928, height: Math.max(300, height - 190) }
      : { x: 54, y: 62, width: 892, height: Math.max(460, height - 124) };
    ctx.fillStyle = "rgba(18, 48, 48, .42)";
    ctx.fillRect(hero.x, hero.y, hero.width, hero.height);
    ctx.strokeStyle = "rgba(222, 232, 210, .22)";
    ctx.lineWidth = 1;
    ctx.strokeRect(hero.x + 10, hero.y + 10, hero.width - 20, hero.height - 20);

    this.drawMenuHero(ctx, game, hero, ui);

    const menuX = compact ? 78 : 604;
    const menuY = compact ? 330 : hero.y + 118;
    const menuW = compact ? 844 : 292;
    ctx.fillStyle = compact ? "rgba(17, 44, 43, .88)" : "rgba(17, 44, 43, .82)";
    ctx.strokeStyle = "rgba(226, 236, 214, .38)";
    ctx.lineWidth = 1.5;
    this.beveledRect(ctx, { x: menuX - 18, y: menuY - 82, width: menuW + 36, height: compact ? 238 : 390 }, 12);
    ctx.fill();
    ctx.stroke();

    this.text(ctx, "TIMBER BRIDGE", compact ? 500 : menuX + menuW / 2, compact ? 112 : menuY - 42, compact ? 32 : 29, ui, "#FFF9E9", "bold", "center");
    this.text(ctx, "GALE RUN", compact ? 500 : menuX + menuW / 2, compact ? 148 : menuY - 12, compact ? 24 : 19, ui, "#F3C86B", "bold", "center");
    this.text(ctx, "BUILD · TEST · ENDURE", compact ? 500 : menuX + menuW / 2, compact ? 178 : menuY + 15, compact ? 10 : 9, ui, "#CFE2CF", "bold", "center");

    const buttonY = compact ? menuY : menuY + 48;
    const buttonH = compact ? 54 : 58;
    this.button(ctx, game, { x: menuX, y: buttonY, width: menuW, height: buttonH * ui }, "PLAY CAMPAIGN", "campaign", ui, true);
    this.button(ctx, game, { x: menuX, y: buttonY + 68 * ui, width: menuW, height: 48 * ui }, "LEVEL SELECT", "campaign", ui);
    this.button(ctx, game, { x: menuX, y: buttonY + 126 * ui, width: menuW, height: 48 * ui }, "ENDLESS MODE", "gauntlet", ui, false, !game.data.gauntletUnlocked);
    this.button(ctx, game, { x: menuX, y: buttonY + 184 * ui, width: menuW * 0.58, height: 44 * ui }, "SETTINGS", "settings", ui);
    this.button(ctx, game, { x: menuX + menuW * 0.62, y: buttonY + 184 * ui, width: menuW * 0.38, height: 44 * ui }, game.soundOn ? "SOUND ON" : "SOUND OFF", "mute", ui);
    if (game.data.gauntletUnlocked) {
      this.text(ctx, "GAUNTLET UNLOCKED", menuX + menuW / 2, buttonY + 244 * ui, 9, ui, "#F3C86B", "bold", "center");
    }
    this.panel(ctx, { x: compact ? 78 : 78, y: compact ? height - 58 : height - 62, width: compact ? 844 : 310, height: 38 }, ui, true);
    this.text(ctx, `SCRAP ${game.data.scrap}   ·   SAVINGS ${game.cumulativeSavings}   ·   WORLDS 5`, compact ? 500 : 233, compact ? height - 34 : height - 38, 9.5, ui, "#FFF4D6", "bold", "center");
    ctx.restore();
  }

  private drawDesktopLevelSelect(
    ctx: Canvas,
    game: CartGame,
    ui: number,
    sectors: Array<{ sector: Sector; index: number }>,
    selectedWorld: Sector["world"],
  ): void {
    const previewIndex = sectors.some(({ index }) => index === game.selectedLevelIndex)
      ? game.selectedLevelIndex
      : sectors[0]!.index;
    const preview = SECTORS[previewIndex];
    if (!preview) return;
    const previewUnlocked = previewIndex <= game.data.campaignUnlocked;
    const previewBest = game.data.bestCosts[`sector-${previewIndex}`];
    const previewMedal = game.data.medals[`sector-${previewIndex}`] ?? 0;

    const left = { x: 36, y: 132, width: 238, height: 438 };
    ctx.fillStyle = "rgba(20, 49, 48, .96)";
    ctx.strokeStyle = "rgba(224, 205, 150, .52)";
    ctx.lineWidth = 1.5;
    this.beveledRect(ctx, left, 10);
    ctx.fill();
    ctx.stroke();
    this.drawSectorPreview(ctx, left.x + 14, left.y + 14, left.width - 28, 168, previewIndex, previewUnlocked);
    this.text(ctx, `CONTRACT ${String(previewIndex + 1).padStart(2, "0")}`, left.x + 16, left.y + 210, 9, ui, "#E8C86F", "bold");
    this.text(ctx, preview.name.toUpperCase(), left.x + 16, left.y + 238, 16, ui, "#FFF9E9", "bold");
    this.text(ctx, preview.subtitle, left.x + 16, left.y + 264, 9.5, ui, "#CFE2CF", "normal");
    this.text(ctx, `DIFFICULTY  ${"●".repeat(preview.difficulty ?? 1)}${"○".repeat(5 - (preview.difficulty ?? 1))}`, left.x + 16, left.y + 300, 9, ui, "#FFF4D6", "bold");
    this.text(ctx, `BUDGET  ${preview.budget}`, left.x + 16, left.y + 326, 10, ui, "#FFF4D6", "bold");
    this.text(ctx, `LOAD  ${preview.load}×  ·  ${preview.cart.toUpperCase()}`, left.x + 16, left.y + 350, 9, ui, "#CFE2CF", "bold");
    this.drawMedalPips(ctx, left.x + 16, left.y + 378, previewMedal, ui);
    this.text(ctx, previewBest === undefined ? "NOT COMPLETED" : `BEST COST  ${previewBest}`, left.x + 44, left.y + 382, 9, ui, previewMedal ? "#E8C86F" : "#CFE2CF", "bold");
    this.button(
      ctx,
      game,
      { x: left.x + 16, y: left.y + 398, width: left.width - 32, height: 46 },
      previewUnlocked ? "START CONTRACT" : "LOCKED",
      "play-selected",
      ui,
      true,
      !previewUnlocked,
    );

    const grid = { x: 294, y: 132, width: 670, height: 438 };
    const columns = 5;
    const gap = 10;
    const cardW = (grid.width - gap * (columns - 1)) / columns;
    const cardH = 214;
    sectors.forEach(({ sector, index }, localIndex) => {
      const column = localIndex % columns;
      const row = Math.floor(localIndex / columns);
      const x = grid.x + column * (cardW + gap);
      const y = grid.y + row * (cardH + 10);
      const unlocked = index <= game.data.campaignUnlocked;
      const selected = game.selectedLevelIndex === index;
      const medal = game.data.medals[`sector-${index}`] ?? 0;
      const best = game.data.bestCosts[`sector-${index}`];
      const motion = this.button(ctx, game, { x, y, width: cardW, height: cardH }, "", `level:${index}`, ui, selected, false);
      ctx.save();
      this.applyButtonTransform(ctx, { x, y, width: cardW, height: cardH }, motion);
      ctx.fillStyle = selected ? "rgba(64, 115, 92, .98)" : unlocked ? "rgba(24, 53, 52, .96)" : "rgba(33, 39, 39, .94)";
      ctx.strokeStyle = selected ? "#F3D993" : unlocked ? "rgba(205, 218, 193, .42)" : "rgba(181, 174, 157, .22)";
      ctx.lineWidth = selected ? 2.5 : 1;
      this.beveledRect(ctx, { x, y, width: cardW, height: cardH }, 7);
      ctx.fill();
      ctx.stroke();
      this.drawSectorPreview(ctx, x + 7, y + 7, cardW - 14, 82, index, unlocked);
      this.text(ctx, String(index + 1).padStart(2, "0"), x + 12, y + 112, 10, ui, selected ? "#F3D993" : "#E8C86F", "bold");
      this.text(ctx, sector.name.toUpperCase(), x + 12, y + 134, sector.name.length > 15 ? 8.5 : 10, ui, unlocked ? "#FFF9E9" : "#AFA99C", "bold");
      this.text(ctx, sector.mechanic?.toUpperCase() ?? "BRIDGE TRIAL", x + 12, y + 156, 8, ui, "#CFE2CF", "normal");
      this.text(ctx, `BUDGET ${sector.budget}`, x + 12, y + 178, 8.5, ui, "#FFF4D6", "bold");
      this.drawMedalPips(ctx, x + cardW - 38, y + 178, medal, ui);
      this.text(ctx, unlocked ? (best === undefined ? "OPEN" : "CLEARED") : "LOCKED", x + cardW - 12, y + 201, 8, ui, unlocked ? "#A9D6AF" : "#B0A899", "bold", "right");
      ctx.restore();
    });
  }

  private drawCompactLevelSelect(
    ctx: Canvas,
    game: CartGame,
    ui: number,
    sectors: Array<{ sector: Sector; index: number }>,
  ): void {
    const previewIndex = sectors.some(({ index }) => index === game.selectedLevelIndex)
      ? game.selectedLevelIndex
      : sectors[0]!.index;
    const preview = SECTORS[previewIndex];
    if (!preview) return;
    const unlocked = previewIndex <= game.data.campaignUnlocked;

    const heightScale = Math.min(1, Math.max(0.65, (game.stageHeight - 40) / 522));
    const previewY = 126 * heightScale;
    const previewHeight = 150 * heightScale;
    const previewRect = { x: 20, y: previewY, width: 960, height: previewHeight };
    ctx.fillStyle = "rgba(20, 49, 48, .96)";
    ctx.strokeStyle = "rgba(224, 205, 150, .52)";
    ctx.strokeRect(previewRect.x, previewRect.y, previewRect.width, previewRect.height);
    ctx.fillRect(previewRect.x, previewRect.y, previewRect.width, previewRect.height);
    this.drawSectorPreview(ctx, previewRect.x + 12, previewRect.y + 12, 320, previewRect.height - 24, previewIndex, unlocked);
    this.text(ctx, `CONTRACT ${String(previewIndex + 1).padStart(2, "0")}`, 355, previewY + 34 * heightScale, 10, ui, "#E8C86F", "bold");
    this.text(ctx, preview.name.toUpperCase(), 355, previewY + 66 * heightScale, 18, ui, "#FFF9E9", "bold");
    this.text(ctx, preview.subtitle, 355, previewY + 92 * heightScale, 10, ui, "#CFE2CF");
    const startRect = {
      x: 700,
      y: previewY + (previewHeight - 64 * heightScale) / 2,
      width: 252,
      height: 54 * heightScale,
    };
    this.button(ctx, game, startRect, unlocked ? "START CONTRACT" : "LOCKED", "play-selected", ui, true, !unlocked);

    const columns = 5;
    const gap = 8;
    const cardW = (960 - gap * (columns - 1)) / columns;
    const cardsTop = previewY + previewHeight + 16 * heightScale;
    const cardH = Math.min(118 * heightScale, (game.stageHeight - 70 - cardsTop - 10 * heightScale) / 2);
    sectors.forEach(({ sector, index }, localIndex) => {
      const x = 20 + (localIndex % columns) * (cardW + gap);
      const y = cardsTop + Math.floor(localIndex / columns) * (cardH + 10 * heightScale);
      const isUnlocked = index <= game.data.campaignUnlocked;
      const selected = game.selectedLevelIndex === index;
      const medal = game.data.medals[`sector-${index}`] ?? 0;
      const motion = this.button(ctx, game, { x, y, width: cardW, height: cardH }, "", `level:${index}`, ui, selected, false);
      ctx.save();
      this.applyButtonTransform(ctx, { x, y, width: cardW, height: cardH }, motion);
      ctx.fillStyle = selected ? "rgba(64, 115, 92, .98)" : "rgba(24, 53, 52, .96)";
      ctx.strokeStyle = selected ? "#F3D993" : "rgba(205, 218, 193, .42)";
      ctx.lineWidth = selected ? 2.5 : 1;
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeRect(x, y, cardW, cardH);
      this.drawSectorPreview(ctx, x + 6, y + 6 * heightScale, cardW - 12, cardH * 0.43, index, isUnlocked);
      this.text(ctx, `${index + 1}. ${sector.name.toUpperCase()}`, x + 8, y + cardH * 0.68, 9, ui, isUnlocked ? "#FFF9E9" : "#AFA99C", "bold");
      this.drawMedalPips(ctx, x + 10, y + cardH * 0.86, medal, ui);
      this.text(ctx, isUnlocked ? "OPEN" : "LOCKED", x + cardW - 8, y + cardH * 0.9, 8, ui, isUnlocked ? "#A9D6AF" : "#B0A899", "bold", "right");
      ctx.restore();
    });
  }

  private drawLevelSelect(ctx: Canvas, game: CartGame, ui: number): void {
    const compact = ui > 1.15 || game.stageHeight < 650;
    const worlds = ["GREEN VALLEY", "RUGGED CANYONS", "INDUSTRIAL FRONTIER", "MOUNTAIN STORMS", "GRAND ENGINEERING"];
    const worldNames = ["Green Valley", "Rugged Canyons", "Industrial Frontier", "Mountain Storms", "Grand Engineering"] as const;
    const selectedWorld = worldNames[game.campaignWorld];
    const sectors = SECTORS.map((sector, index) => ({ sector, index })).filter(({ sector }) => sector.world === selectedWorld);

    ctx.fillStyle = "rgba(12, 35, 38, .74)";
    ctx.fillRect(0, 0, 1000, game.stageHeight);

    this.text(ctx, "CAMPAIGN ATLAS", 36, 46, 22, ui, "#FFF9E9", "bold");
    this.text(ctx, `${selectedWorld.toUpperCase()}  ·  ${sectors.length} CONTRACTS`, 964, 46, 10, ui, "#E8C86F", "bold", "right");

    const heightScale = compact ? Math.min(1, Math.max(0.65, (game.stageHeight - 40) / 522)) : 1;
    const tabY = 68 * heightScale;
    const tabW = compact ? 188 : 181;
    worlds.forEach((label, worldIndex) => {
      const tabX = compact ? 20 + worldIndex * 192 : 36 + worldIndex * 189;
      this.button(ctx, game, { x: tabX, y: tabY, width: tabW, height: (compact ? 44 : 42) * heightScale }, compact ? `${worldIndex + 1}  ${label}` : label, `world:${worldIndex}`, ui, game.campaignWorld === worldIndex);
    });

    if (compact) {
      this.drawCompactLevelSelect(ctx, game, ui, sectors);
    } else {
      this.drawDesktopLevelSelect(ctx, game, ui, sectors, selectedWorld);
    }
    this.button(ctx, game, { x: 36, y: game.stageHeight - 58, width: 122, height: 42 }, "BACK", "title", ui);
  }

  private drawGuildEmblem(ctx: Canvas, centerY: number, ui: number): void {
    ctx.save();
    ctx.translate(500, centerY);
    ctx.strokeStyle = "#E8B56E";
    ctx.lineWidth = 2 * ui;
    ctx.beginPath();
    ctx.moveTo(-64, 15 * ui);
    ctx.lineTo(-64, -4 * ui);
    ctx.lineTo(-43, -4 * ui);
    ctx.lineTo(-43, -17 * ui);
    ctx.lineTo(-26, -17 * ui);
    ctx.lineTo(-26, 15 * ui);
    ctx.moveTo(26, 15 * ui);
    ctx.lineTo(26, -17 * ui);
    ctx.lineTo(43, -17 * ui);
    ctx.lineTo(43, -4 * ui);
    ctx.lineTo(64, -4 * ui);
    ctx.lineTo(64, 15 * ui);
    ctx.moveTo(-54, 2 * ui);
    ctx.lineTo(54, 2 * ui);
    ctx.moveTo(-47, -12 * ui);
    ctx.lineTo(-16, 2 * ui);
    ctx.lineTo(16, -12 * ui);
    ctx.lineTo(47, 2 * ui);
    ctx.stroke();
    ctx.fillStyle = "#D89552";
    for (const x of [-43, 0, 43]) {
      ctx.beginPath();
      ctx.arc(x, 2 * ui, 2.6 * ui, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSectorPreview(ctx: Canvas, x: number, y: number, width: number, height: number, index: number, unlocked: boolean): void {
    ctx.save();
    const world = SECTORS[index]?.world ?? "Green Valley";
    const skyColors = {
      "Green Valley": ["#D9F0C8", "#78B88B"],
      "Rugged Canyons": ["#F4CDA2", "#A85F45"],
      "Industrial Frontier": ["#CBD4D1", "#687B75"],
      "Mountain Storms": ["#DFEFF7", "#789CB1"],
      "Grand Engineering": ["#F2DFC0", "#A98A55"],
    } as const;
    const sky = ctx.createLinearGradient(0, y, 0, y + height);
    sky.addColorStop(0, skyColors[world][0]);
    sky.addColorStop(1, skyColors[world][1]);
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = "#77513A";
    ctx.beginPath();
    ctx.moveTo(x, y + height * 0.26);
    ctx.lineTo(x + width * 0.18, y + height * 0.38);
    ctx.lineTo(x + width * 0.28, y + height);
    ctx.lineTo(x, y + height);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + width, y + height * 0.18);
    ctx.lineTo(x + width * 0.78, y + height * 0.42);
    ctx.lineTo(x + width * 0.72, y + height);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#27887D";
    ctx.fillRect(x + width * 0.28, y + height * 0.79, width * 0.44, height * 0.21);
    const deckY = y + height * (0.56 + (index % 3) * 0.025);
    ctx.strokeStyle = unlocked ? "#F7E5C7" : "#9F8D79";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.19, deckY);
    ctx.lineTo(x + width * 0.81, deckY);
    const segments = 3 + index % 3;
    for (let i = 0; i < segments; i++) {
      const ax = x + width * (0.22 + 0.56 * i / segments);
      const bx = x + width * (0.22 + 0.56 * (i + 1) / segments);
      const ay = deckY + (i % 2 === index % 2 ? -height * 0.23 : height * 0.08);
      const by = deckY + ((i + 1) % 2 === index % 2 ? -height * 0.23 : height * 0.08);
      ctx.moveTo(ax, deckY);
      ctx.lineTo((ax + bx) / 2, ay);
      ctx.lineTo(bx, deckY);
    }
    ctx.stroke();
    if (world === "Industrial Frontier") {
      ctx.fillStyle = "#4D5A57";
      ctx.fillRect(x + width * 0.12, y + height * 0.18, width * 0.08, height * 0.38);
      ctx.fillRect(x + width * 0.80, y + height * 0.12, width * 0.10, height * 0.44);
    } else if (world === "Mountain Storms") {
      ctx.fillStyle = "rgba(255,255,255,.78)";
      ctx.beginPath();
      ctx.moveTo(x + width * 0.52, y);
      ctx.lineTo(x + width * 0.68, y + height * 0.32);
      ctx.lineTo(x + width * 0.60, y + height * 0.26);
      ctx.lineTo(x + width * 0.52, y + height * 0.38);
      ctx.closePath();
      ctx.fill();
    } else if (world === "Grand Engineering") {
      ctx.strokeStyle = "#E7C98F";
      ctx.lineWidth = 2;
      for (const archX of [0.36, 0.64]) {
        ctx.beginPath();
        ctx.arc(x + width * archX, deckY + height * 0.08, width * 0.09, Math.PI, 0);
        ctx.stroke();
      }
    }
    if (!unlocked) {
      ctx.fillStyle = "rgba(58, 37, 28, .5)";
      ctx.fillRect(x, y, width, height);
    }
    ctx.restore();
  }

  private drawShop(ctx: Canvas, game: CartGame, ui: number): void {
    const top = Math.max(110 * ui, game.stageHeight * 0.22);
    ctx.save();
    ctx.fillStyle = "rgba(78, 50, 34, .98)";
    ctx.strokeStyle = brass;
    ctx.lineWidth = 2;
    ctx.fillRect(155, top, 690, 418 * ui);
    ctx.strokeRect(155, top, 690, 418 * ui);
    this.stamp(ctx, "BETWEEN CONTRACTS", 500, top + 34 * ui, 235, 29 * ui, ui, false);
    this.text(ctx, "RIG SHOP", 500, top + 75 * ui, 32, ui, ink, "bold", "center");
    this.text(ctx, `SCRAP IN THE TILL  ·  ${game.data.scrap}`, 500, top + 101 * ui, 13, ui, brass, "bold", "center");

    const rows = [
      { key: "economy", title: "CHEAPER STRUTS", detail: "Economy cut · new struts cost 28% less", price: UPGRADE_COSTS.economy },
      { key: "cable", title: "BRAIDED CABLE", detail: "A tougher tension line for the next drafts", price: UPGRADE_COSTS.cable },
      { key: "stress", title: "RIVETED STRESS CAP", detail: "Raise every member's working ceiling", price: UPGRADE_COSTS.stress },
      { key: "repair", title: "REPAIR BEAT", detail: "Patch snapped members once in Draft mode", price: UPGRADE_COSTS.repair },
    ];
    rows.forEach((row, i) => {
      const y = top + (123 + i * 58) * ui;
      ctx.strokeStyle = "rgba(255, 239, 215, .32)";
      ctx.beginPath();
      ctx.moveTo(183, y + 49 * ui);
      ctx.lineTo(817, y + 49 * ui);
      ctx.stroke();
      this.text(ctx, row.title, 190, y + 18 * ui, 13, ui, ink, "bold");
      this.text(ctx, row.detail, 190, y + 39 * ui, 10, ui, "#F2E1C5");
      const owned = row.key !== "repair" && game.data.upgrades.includes(row.key);
      this.button(
        ctx,
        game,
        { x: 692, y, width: 125, height: 43 * ui },
        owned ? "FITTED" : `${row.price} SCRAP`,
        `shop:${row.key}`,
        ui,
        false,
        owned || game.data.scrap < row.price,
      );
    });
    this.button(ctx, game, { x: 375, y: top + 357 * ui, width: 250, height: 46 * ui }, game.shopBackLabel, "shop:back", ui, true);
    this.button(ctx, game, { x: 692, y: top + 357 * ui, width: 125, height: 46 * ui }, "SCRAP AD +35", "rewarded", ui, false, !game.adsAvailable);
    ctx.restore();
  }

  private drawResult(ctx: Canvas, game: CartGame, ui: number): void {
    const width = 490;
    const height = 228 * ui;
    const x = (1000 - width) / 2;
    const y = Math.max(145 * ui, Math.min(game.bridgeY - 155 * ui, game.stageHeight - height - 90 * ui));
    ctx.save();
    ctx.fillStyle = "rgba(78, 50, 34, .97)";
    ctx.strokeStyle = game.resultSuccess ? brass : crimson;
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);
    this.stamp(ctx, game.resultSuccess ? this.medalLabel(game.currentMedal) : "LOAD LOST", 500, y + 31 * ui, 164, 29 * ui, ui, game.resultSuccess);
    this.text(ctx, game.resultSuccess ? "CARGO ACROSS" : "SPAN FAILED", 500, y + 71 * ui, 25, ui, pale, "bold", "center");
    const best = game.gauntletRun ? `WAVE ${game.gauntletWave}  ·  BEST ${game.data.gauntletBest}` : `SPEND ${game.spend}  ·  SAVED ${Math.max(0, game.sector.budget - game.spend)}`;
    this.text(ctx, best, 500, y + 96 * ui, 12, ui, pale, "normal", "center");
    if (!game.resultSuccess) {
      this.text(ctx, game.failureReason.toUpperCase(), 500, y + 117 * ui, 9.5, ui, "#E9B09F", "bold", "center");
    }
    if (game.resultSuccess && !game.gauntletRun) {
      this.text(ctx, `CUMULATIVE SAVINGS  ${game.cumulativeSavings}   ·   SCRAP ${game.data.scrap}`, 500, y + 117 * ui, 10, ui, brass, "bold", "center");
    }
    const buttonY = y + 139 * ui;
    if (game.resultSuccess) {
      const label = game.gauntletRun ? "NEXT WAVE" : game.sectorIndex === SECTORS.length - 1 ? "FINISH CAMPAIGN" : "NEXT SPAN";
      this.button(ctx, game, { x: x + 23, y: buttonY, width: 190, height: 45 * ui }, label, "continue", ui, true);
      this.button(ctx, game, { x: x + 220, y: buttonY, width: 107, height: 45 * ui }, "RIG SHOP", "shop", ui, false);
      this.button(ctx, game, { x: x + 333, y: buttonY, width: 82, height: 45 * ui }, "MID AD", "midgame", ui, false, !game.adsAvailable);
      this.button(ctx, game, { x: x + 421, y: buttonY, width: 54, height: 45 * ui }, "MENU", "title", ui, false);
    } else {
      this.button(ctx, game, { x: x + 42, y: buttonY, width: 174, height: 45 * ui }, "REDRAFT", "retry", ui, true);
      this.button(ctx, game, { x: x + 226, y: buttonY, width: 118, height: 45 * ui }, "RESET", "reset", ui, false);
      this.button(ctx, game, { x: x + 354, y: buttonY, width: 106, height: 45 * ui }, "MENU", "title", ui, false);
    }
    ctx.restore();
  }

  private drawMessage(ctx: Canvas, game: CartGame, ui: number): void {
    if (game.messageTime <= 0 || !game.message) return;
    const width = Math.min(640, game.message.length * 7 + 34);
    const y = Math.max(112 * ui, game.stageHeight - (ui > 1.15 ? 275 : 168) * ui);
    ctx.save();
    ctx.fillStyle = "rgba(78, 50, 34, .97)";
    ctx.strokeStyle = brass;
    ctx.lineWidth = 1;
    ctx.fillRect(500 - width / 2, y - 17 * ui, width, 34 * ui);
    ctx.strokeRect(500 - width / 2, y - 17 * ui, width, 34 * ui);
    this.text(ctx, game.message, 500, y + 4 * ui, 10, ui, pale, "bold", "center");
    ctx.restore();
  }

  private button(
    ctx: Canvas,
    game: CartGame,
    rect: Rect,
    label: string,
    id: string,
    ui: number,
    active = false,
    disabled = false,
  ): ButtonMotion {
    game.addButton(id, rect);
    const point = game.screenPointer;
    const hovered = !disabled && (game.hoverEnabled || game.pointerDown) && Boolean(point &&
      point.x >= rect.x && point.x <= rect.x + rect.width &&
      point.y >= rect.y && point.y <= rect.y + rect.height);
    let motion = this.buttonMotion.get(id);
    if (!motion) {
      motion = { lift: 0, tilt: 0, wasHovered: false };
      this.buttonMotion.set(id, motion);
    }
    if (hovered && !motion.wasHovered && game.hoverEnabled) game.foley.play("hover");
    motion.wasHovered = hovered;
    const pressed = hovered && game.pointerDown;
    const targetLift = hovered ? pressed ? -1.5 * ui : 3.2 * ui : 0;
    const targetTilt = hovered && !pressed && point ? Math.max(-0.035, Math.min(0.035, (point.x - rect.x - rect.width / 2) / rect.width * 0.06)) : 0;
    motion.lift += (targetLift - motion.lift) * 0.27;
    motion.tilt += (targetTilt - motion.tilt) * 0.27;
    ctx.save();
    this.applyButtonTransform(ctx, rect, motion);
    const primary = id === "test";
    const base = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.height);
    base.addColorStop(0, disabled ? "#80654C" : primary ? "#F0C77D" : active ? "#D5B274" : hovered ? "#AC714D" : "#78513A");
    base.addColorStop(1, disabled ? "#654B37" : primary ? "#C99450" : active ? "#997747" : hovered ? "#89583D" : "#5D3C2D");
    ctx.fillStyle = base;
    ctx.strokeStyle = primary ? "#FFF0D5" : active ? brass : "#D6B887";
    ctx.lineWidth = primary || active ? 1.6 : 1;
    ctx.shadowColor = "rgba(0, 0, 0, .52)";
    ctx.shadowOffsetX = hovered ? 3 * ui : 1 * ui;
    ctx.shadowOffsetY = hovered && !pressed ? 6 * ui : 2.5 * ui;
    ctx.shadowBlur = hovered ? 5 * ui : 1.5 * ui;
    this.beveledRect(ctx, rect, primary ? 7 : 4);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    if (!disabled) {
      ctx.strokeStyle = "rgba(255, 240, 218, .3)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(rect.x + 5, rect.y + 5);
      ctx.lineTo(rect.x + rect.width - 5, rect.y + 5);
      ctx.moveTo(rect.x + 5, rect.y + rect.height - 5);
      ctx.lineTo(rect.x + rect.width - 5, rect.y + rect.height - 5);
      ctx.stroke();
      if (primary) {
        this.beveledRect(ctx, { x: rect.x + 4, y: rect.y + 4, width: rect.width - 8, height: rect.height - 8 }, 4);
        ctx.strokeStyle = "rgba(58, 37, 28, .52)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    const labelColor = disabled ? "#D1B89A" : active || primary ? "#38251B" : "#FFF0D5";
    const preferredSize = label.length > 18 ? 12 : label.length > 14 ? 10 : label.length > 9 ? 10.5 : 12;
    const fontSize = label ? Math.min(preferredSize, rect.width / (ui * label.length * 0.64)) : preferredSize;
    this.text(ctx, label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 3.5 * ui, fontSize, ui, labelColor, "bold", "center");
    ctx.restore();
    return motion;
  }

  private applyButtonTransform(ctx: Canvas, rect: Rect, motion: ButtonMotion): void {
    const centerX = rect.x + rect.width / 2;
    const centerY = rect.y + rect.height / 2;
    ctx.translate(centerX, centerY - motion.lift);
    ctx.rotate(motion.tilt);
    ctx.translate(-centerX, -centerY);
  }

  private stamp(ctx: Canvas, label: string, cx: number, cy: number, width: number, height: number, ui: number, red: boolean): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.027);
    ctx.strokeStyle = red ? crimson : brass;
    ctx.fillStyle = red ? crimson : brass;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-width / 2, -height / 2, width, height);
    ctx.strokeRect(-width / 2 + 4, -height / 2 + 4, width - 8, height - 8);
    this.text(ctx, label, 0, 3 * ui, label.length > 24 ? 9 : 11, ui, ctx.fillStyle as string, "bold", "center");
    ctx.restore();
  }

  private text(
    ctx: Canvas,
    label: string,
    x: number,
    y: number,
    size: number,
    ui: number,
    color: string,
    weight: "normal" | "bold" | "italic" = "normal",
    align: CanvasTextAlign = "left",
  ): void {
    ctx.save();
    ctx.font = `${weight} ${Math.max(size, 9.5 / ui) * ui}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  private medalLabel(medal: number): string {
    return medal === 3 ? "GOLD" : medal === 2 ? "SILVER" : medal === 1 ? "BRONZE" : "NO MEDAL";
  }
}
