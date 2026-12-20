import type { ConstructionState, WorldSnapshot } from "./types.ts";

export class V2Renderer {
  private camera = { x: 0, y: 0, zoom: 55 };

  setCamera(x: number, y: number, zoom: number): void { this.camera = { x, y, zoom }; }

  draw(ctx: CanvasRenderingContext2D, construction: ConstructionState, snapshot?: WorldSnapshot): void {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#172033"; ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 - this.camera.x * this.camera.zoom, height * 0.72 - this.camera.y * this.camera.zoom);
    ctx.scale(this.camera.zoom, -this.camera.zoom);

    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 0.04;
    ctx.beginPath();
    for (let x = -18; x <= 18; x += 1) { ctx.moveTo(x, -2); ctx.lineTo(x, 8); }
    for (let y = -2; y <= 8; y += 1) { ctx.moveTo(-18, y); ctx.lineTo(18, y); }
    ctx.stroke();

    ctx.strokeStyle = "#64748b"; ctx.lineWidth = 0.08;
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-7.5, 0); ctx.moveTo(7.5, 0); ctx.lineTo(18, 0); ctx.stroke();

    const members = snapshot?.members ?? construction.members.map((member) => {
      const a = construction.joints.find((joint) => joint.id === member.a)!;
      const b = construction.joints.find((joint) => joint.id === member.b)!;
      const dx = b.x - a.x, dy = b.y - a.y;
      return { ...member, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle: Math.atan2(dy, dx) };
    });
    for (const member of members) {
      const a = construction.joints.find((joint) => joint.id === member.a)!;
      const b = construction.joints.find((joint) => joint.id === member.b)!;
      const sx = snapshot ? member.x : (a.x + b.x) / 2;
      const sy = snapshot ? member.y : (a.y + b.y) / 2;
      const sa = snapshot ? member.angle : Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-sa);
      ctx.fillStyle = member.material === "steel" ? "#94a3b8" : member.material === "reinforced" ? "#64748b" : "#c58b48";
      const length = (member as typeof member & { length?: number }).length ?? (snapshot ? 1 : Math.hypot(b.x - a.x, b.y - a.y));
      ctx.fillRect(-length / 2, -0.09, length, 0.18); ctx.restore();
    }

    const joints = snapshot?.joints ?? construction.joints;
    for (const joint of joints) {
      const screenJoint = joint;
      ctx.fillStyle = joint.fixed ? "#f59e0b" : "#e2e8f0";
      ctx.beginPath(); ctx.arc(screenJoint.x, screenJoint.y, 0.12, 0, Math.PI * 2); ctx.fill();
    }

    if (snapshot) {
      ctx.fillStyle = "#ef4444";
      ctx.save(); ctx.translate(snapshot.chassis.x, snapshot.chassis.y); ctx.rotate(-snapshot.chassis.angle);
      ctx.fillRect(-0.72, -0.22, 1.44, 0.44); ctx.restore();
      ctx.fillStyle = "#60a5fa";
      for (const wheel of snapshot.wheels) { ctx.beginPath(); ctx.arc(wheel.x, wheel.y, 0.28, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
}
