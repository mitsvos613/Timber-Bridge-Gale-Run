export interface CoordinateVec2 { x: number; y: number }

// Both legacy Canvas world and standalone core state use this convention:
// x increases right, y increases down, positive force/gravity y is downward,
// and rotation angle 0 points right with positive rotation clockwise.
// Units are legacy world units; 120 Hz core time is seconds.

export function legacyWorldToStandalone(world: CoordinateVec2): CoordinateVec2 {
  return { x: world.x, y: world.y };
}

export function standaloneToLegacyWorld(core: CoordinateVec2): CoordinateVec2 {
  return { x: core.x, y: core.y };
}

export function chassisLocalToWorld(chassis: CoordinateVec2, angle: number, local: CoordinateVec2): CoordinateVec2 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // y-down clockwise rotation: screen/world x-axis right, y-axis down.
  return {
    x: chassis.x + local.x * cos - local.y * sin,
    y: chassis.y + local.x * sin + local.y * cos,
  };
}

export function wheelContactPoint(wheel: CoordinateVec2, radius: number, normal = { x: 0, y: 1 }): CoordinateVec2 {
  return { x: wheel.x + normal.x * radius, y: wheel.y + normal.y * radius };
}
