export interface AngleVec2 { x: number; y: number }

export function angleAt(b: AngleVec2, a: AngleVec2, c: AngleVec2): number {
  const ux = a.x - b.x, uy = a.y - b.y;
  const vx = c.x - b.x, vy = c.y - b.y;
  const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
  if (lu < 1e-9 || lv < 1e-9) throw new Error("Angle constraint has zero length");
  const cosine = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
  return Math.acos(cosine);
}

export function angleGradient(a: AngleVec2, b: AngleVec2, c: AngleVec2): [AngleVec2, AngleVec2, AngleVec2] {
  const ux = a.x - b.x, uy = a.y - b.y;
  const vx = c.x - b.x, vy = c.y - b.y;
  const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
  if (lu < 1e-9 || lv < 1e-9) throw new Error("Angle constraint has zero length");
  const cosine = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
  const sin = Math.sqrt(Math.max(1e-12, 1 - cosine * cosine));
  const ga = { x: (ux * cosine / (lu * lu) - vx / (lu * lv)) / sin, y: (uy * cosine / (lu * lu) - vy / (lu * lv)) / sin };
  const gc = { x: (vx * cosine / (lv * lv) - ux / (lu * lv)) / sin, y: (vy * cosine / (lv * lv) - uy / (lu * lv)) / sin };
  return [ga, { x: -ga.x - gc.x, y: -ga.y - gc.y }, gc];
}
