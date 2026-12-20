export const VEHICLE_FIXED_DT = 1 / 120;
export interface VehicleVec2 { x: number; y: number }
export interface TerrainSegment { x0: number; x1: number; y0: number; y1: number }
export interface WheelState { id: number; position: VehicleVec2; velocity: VehicleVec2; radius: number; suspensionRest: number; compression: number; grounded: boolean; mass: 0 }
export interface ChassisState { position: VehicleVec2; velocity: VehicleVec2; angle: number; angularVelocity: number; mass: number; inertia: number }
export interface VehicleState { chassis: ChassisState; wheels: [WheelState, WheelState]; gravity: VehicleVec2; terrain: TerrainSegment[]; throttle: number; brake: number; time: number; tick: number; seed: number }
export interface VehicleEvent { type: "wheel-contact" | "wheel-loss" | "gap"; wheelId: number }
export interface VehicleStepResult { state: VehicleState; events: VehicleEvent[] }

export function groundHeight(terrain: TerrainSegment[], x: number): number | undefined {
  const segments = terrain.filter((s) => x >= Math.min(s.x0, s.x1) - 1e-6 && x <= Math.max(s.x0, s.x1) + 1e-6);
  if (!segments.length) return undefined;
  const segment = segments.find((s) => s.x0 <= s.x1 ? x <= s.x1 : x <= s.x0) ?? segments[0]!;
  const span = segment.x1 - segment.x0;
  if (Math.abs(span) < 1e-9) return segment.y0;
  const t = (x - segment.x0) / span;
  return segment.y0 + (segment.y1 - segment.y0) * t;
}

export function validateVehicleState(state: VehicleState): void {
  if (!Number.isInteger(state.tick) || state.tick < 0 || !Number.isFinite(state.time)) throw new Error("Invalid vehicle time");
  if (!Number.isInteger(state.seed) || state.seed < 0) throw new Error("Invalid vehicle seed");
  if (state.chassis.mass <= 0 || state.chassis.inertia <= 0) throw new Error("Invalid chassis mass/inertia");
  for (const value of [state.chassis.position.x, state.chassis.position.y, state.chassis.velocity.x, state.chassis.velocity.y, state.chassis.angle, state.chassis.angularVelocity]) {
    if (!Number.isFinite(value)) throw new Error("Non-finite chassis state");
  }
  for (const wheel of state.wheels) {
    if (wheel.mass !== 0) throw new Error("Isolated vehicle wheels must be massless kinematic proxies");
    if (![wheel.position.x, wheel.position.y, wheel.velocity.x, wheel.velocity.y].every(Number.isFinite)) throw new Error("Non-finite wheel state");
  }
}

export function createFlatVehicle(): VehicleState {
  const wheels: [WheelState, WheelState] = [
    { id: 1, position: { x: -20, y: 8 }, velocity: { x: 0, y: 0 }, radius: 7, suspensionRest: 14, compression: 0, grounded: false, mass: 0 },
    { id: 2, position: { x: 20, y: 8 }, velocity: { x: 0, y: 0 }, grounded: false, radius: 7, suspensionRest: 14, compression: 0, mass: 0 },
  ];
  return { chassis: { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, angle: 0, angularVelocity: 0, mass: 10, inertia: 700 }, wheels, gravity: { x: 0, y: 9.81 }, terrain: [{ x0: -1000, x1: 1000, y0: 15, y1: 15 }], throttle: 0, brake: 0, time: 0, tick: 0, seed: 12345 };
}

export function stepVehicle(state: VehicleState, dt = VEHICLE_FIXED_DT): VehicleStepResult {
  if (!Number.isFinite(dt) || Math.abs(dt - VEHICLE_FIXED_DT) > 1e-12) throw new RangeError("Vehicle timestep must be exactly 1/120 s");
  validateVehicleState(state);
  const next: VehicleState = JSON.parse(JSON.stringify(state)) as VehicleState;
  const events: VehicleEvent[] = [];
  const cos = Math.cos(next.chassis.angle), sin = Math.sin(next.chassis.angle);
  const offsets = [{ x: -20, y: 0 }, { x: 20, y: 0 }];
  const localToWorld = (offset: { x: number; y: number }) => ({ x: next.chassis.position.x + offset.x * cos - offset.y * sin, y: next.chassis.position.y + offset.x * sin + offset.y * cos });

  next.chassis.velocity.y += next.gravity.y * next.chassis.mass * dt / next.chassis.mass;
  next.chassis.position.x += next.chassis.velocity.x * dt;
  next.chassis.position.y += next.chassis.velocity.y * dt;

  for (let i = 0; i < next.wheels.length; i++) {
    const wheel = next.wheels[i]!;
    const anchor = localToWorld(offsets[i]!);
    // Wheels are kinematic massless proxies (mass === 0); chassis gravity is the
    // only gravitational mass application in this model.
    wheel.position.x += wheel.velocity.x * dt;
    wheel.position.y += wheel.velocity.y * dt;
    const dx = wheel.position.x - anchor.x;
    const dy = wheel.position.y - anchor.y;
    const distance = Math.max(1e-6, Math.hypot(dx, dy));
    const extension = distance - wheel.suspensionRest;
    const spring = extension * 220 + (wheel.velocity.x * dx + wheel.velocity.y * dy) / distance * 18;
    const nx = dx / distance, ny = dy / distance;
    wheel.velocity.x -= spring * nx * dt;
    wheel.velocity.y -= spring * ny * dt;
    next.chassis.velocity.x += spring * nx * dt / next.chassis.mass;
    next.chassis.velocity.y += spring * ny * dt / next.chassis.mass;
    next.chassis.angularVelocity += (offsets[i]!.x * spring * ny - offsets[i]!.y * spring * nx) * dt / next.chassis.inertia;

    const drive = (next.throttle - next.brake) * 45;
    wheel.velocity.x += drive * dt;
    const ground = groundHeight(next.terrain, wheel.position.x);
    const wasGrounded = wheel.grounded;
    wheel.grounded = ground !== undefined && wheel.position.y + wheel.radius >= ground;
    if (wheel.grounded) {
      wheel.position.y = ground! - wheel.radius;
      wheel.compression = Math.max(0, wheel.suspensionRest - distance);
      if (wheel.velocity.y > 0) wheel.velocity.y = 0;
      const friction = Math.max(-35, Math.min(35, (next.throttle - next.brake) * 35 - wheel.velocity.x * 2.5));
      wheel.velocity.x += friction * dt;
      next.chassis.velocity.x += friction * dt / next.chassis.mass;
      if (!wasGrounded) events.push({ type: "wheel-contact", wheelId: wheel.id });
    } else {
      events.push({ type: "wheel-loss", wheelId: wheel.id });
      if (ground === undefined) events.push({ type: "gap", wheelId: wheel.id });
    }
  }

  next.chassis.angle += next.chassis.angularVelocity * dt;
  next.chassis.position.x += next.chassis.velocity.x * dt;
  next.chassis.position.y += next.chassis.velocity.y * dt;
  next.time += dt;
  next.tick += 1;
  validateVehicleState(next);
  for (const value of [next.chassis.position.x, next.chassis.position.y, next.chassis.velocity.x, next.chassis.velocity.y]) {
    if (!Number.isFinite(value) || Math.abs(value) > 1e7) throw new Error("Vehicle state exceeded numerical safety bounds");
  }
  return { state: next, events };
}
