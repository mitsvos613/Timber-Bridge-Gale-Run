import { Box, Circle, Edge, RevoluteJoint, Vec2, WheelJoint, World, type Body, type Joint } from "planck";

export const PLANCK_FIXED_DT = 1 / 120;

export interface PlanckPrototypeConfig {
  bridgeSections?: number;
  sectionLength?: number;
  sectionHeight?: number;
  weakJointIndex?: number;
  weakJointForceThreshold?: number;
  vehicleSpeed?: number;
  material?: "timber" | "reinforced" | "steel";
}

export const PLANCK_MATERIALS = {
  timber: { density: 1.2, weakJointReactionLimit: 800, normalJointReactionLimit: 900, costMultiplier: 1 },
  reinforced: { density: 1.55, weakJointReactionLimit: 1100, normalJointReactionLimit: 1400, costMultiplier: 1.45 },
  steel: { density: 2.1, weakJointReactionLimit: 1500, normalJointReactionLimit: 1800, costMultiplier: 2.2 },
} as const;

export interface PlanckPrototypeState {
  world: World;
  chassis: Body;
  wheels: [Body, Body];
  suspensionBack: WheelJoint;
  suspensionFront: WheelJoint;
  bridge: Body[];
  bridgeJoints: Array<{ joint: Joint; index: number; threshold: number; weak: boolean }>;
  weakBroken: boolean;
  tick: number;
}

export interface PlanckPrototypeSnapshot {
  tick: number;
  chassis: { x: number; y: number; angle: number; vx: number; vy: number };
  wheels: Array<{ x: number; y: number; vx: number; vy: number; angle: number }>;
  bridge: Array<{ x: number; y: number; angle: number }>;
  brokenWeakJoint: boolean;
}

export function createPlanckBridgePrototype(config: PlanckPrototypeConfig = {}): PlanckPrototypeState {
  const sections = config.bridgeSections ?? 8;
  const sectionLength = config.sectionLength ?? 2;
  const sectionHeight = config.sectionHeight ?? 0.18;
  const weakIndex = config.weakJointIndex ?? Math.floor(sections / 2);
  const material = PLANCK_MATERIALS[config.material ?? "timber"];
  const weakThreshold = config.weakJointForceThreshold ?? material.weakJointReactionLimit;
  const world = new World({ gravity: { x: 0, y: -10 } });
  const span = sections * sectionLength;

  const ground = world.createBody({ type: "static" });
  ground.createFixture({ shape: new Edge(new Vec2(-30, 2), new Vec2(-span / 2, 2)), friction: 0.8 });
  ground.createFixture({ shape: new Edge(new Vec2(span / 2, 2), new Vec2(50, 2)), friction: 0.8 });

  const bridge: Body[] = [];
  const startX = -span / 2 + sectionLength / 2;
  for (let i = 0; i < sections; i++) {
    const block = world.createBody({ type: "dynamic", position: new Vec2(startX + i * sectionLength, 2) });
    block.createFixture({ shape: new Box(sectionLength / 2 - 0.04, sectionHeight), density: material.density, friction: 0.7 });
    bridge.push(block);
  }

  const bridgeJoints: PlanckPrototypeState["bridgeJoints"] = [];
  for (let i = 0; i < bridge.length - 1; i++) {
    const anchor = new Vec2(startX - sectionLength / 2 + sectionLength * i, 2);
    const joint = world.createJoint(new RevoluteJoint({}, bridge[i]!, bridge[i + 1]!, anchor));
    if (!joint) throw new Error(`Could not create bridge joint ${i}`);
    bridgeJoints.push({ joint, index: i, threshold: i === weakIndex ? weakThreshold : material.normalJointReactionLimit, weak: i === weakIndex });
  }

  const leftAnchor = new Vec2(-span / 2, 2);
  const rightAnchor = new Vec2(span / 2, 2);
  const leftSupport = world.createJoint(new RevoluteJoint({}, ground, bridge[0]!, leftAnchor));
  const rightSupport = world.createJoint(new RevoluteJoint({}, ground, bridge[bridge.length - 1]!, rightAnchor));
  void leftSupport;
  void rightSupport;

  const chassis = world.createBody({ type: "dynamic", position: new Vec2(-span / 2 - 3, 3) });
  chassis.createFixture({ shape: new Box(1.1, 0.28), density: 1, friction: 0.6 });

  const wheelBack = world.createBody({ type: "dynamic", position: new Vec2(-span / 2 - 4, 2.35) });
  wheelBack.createFixture({ shape: new Circle(0.35), density: 1, friction: 0.9 });
  const wheelFront = world.createBody({ type: "dynamic", position: new Vec2(-span / 2 - 2, 2.35) });
  wheelFront.createFixture({ shape: new Circle(0.35), density: 1, friction: 0.9 });

  const springBack = world.createJoint(new WheelJoint(
    { motorSpeed: 0, maxMotorTorque: 20, enableMotor: true, frequencyHz: 4, dampingRatio: 0.7 },
    chassis,
    wheelBack,
    wheelBack.getPosition(),
    new Vec2(0, 1),
  )) as WheelJoint;
  const springFront = world.createJoint(new WheelJoint(
    { motorSpeed: 0, maxMotorTorque: 20, enableMotor: false, frequencyHz: 4, dampingRatio: 0.7 },
    chassis,
    wheelFront,
    wheelFront.getPosition(),
    new Vec2(0, 1),
  )) as WheelJoint;

  return { world, chassis, wheels: [wheelBack, wheelFront], suspensionBack: springBack, suspensionFront: springFront, bridge, bridgeJoints, weakBroken: false, tick: 0 };
}

export interface PlanckStepOptions { throttle?: number; brake?: boolean; speed?: number }

export function stepPlanckBridge(state: PlanckPrototypeState, dt = PLANCK_FIXED_DT, options: PlanckStepOptions = {}): PlanckPrototypeSnapshot {
  const speed = options.speed ?? 18;
  const throttle = options.throttle ?? 0;
  if (options.brake) {
    state.suspensionBack.setMotorSpeed(0);
    state.suspensionBack.enableMotor(true);
    state.suspensionFront.setMotorSpeed(0);
    state.suspensionFront.enableMotor(true);
  } else if (throttle !== 0) {
    state.suspensionBack.setMotorSpeed(throttle > 0 ? -speed : speed);
    state.suspensionBack.enableMotor(true);
  } else {
    state.suspensionBack.enableMotor(false);
    state.suspensionFront.enableMotor(false);
  }

  state.world.step(dt, 8, 3);
  for (const record of state.bridgeJoints) {
    if (!record.weak || state.weakBroken) continue;
    const force = record.joint.getReactionForce(1 / dt);
    const torque = record.joint.getReactionTorque(1 / dt);
    if (Math.hypot(force.x, force.y) > record.threshold || Math.abs(torque) > record.threshold) {
      state.world.destroyJoint(record.joint);
      state.weakBroken = true;
    }
  }

  state.tick += 1;
  const p = state.chassis.getPosition();
  const v = state.chassis.getLinearVelocity();
  return {
    tick: state.tick,
    chassis: { x: p.x, y: p.y, angle: state.chassis.getAngle(), vx: v.x, vy: v.y },
    wheels: state.wheels.map((wheel) => {
      const wp = wheel.getPosition();
      const wv = wheel.getLinearVelocity();
      return { x: wp.x, y: wp.y, vx: wv.x, vy: wv.y, angle: wheel.getAngle() };
    }),
    bridge: state.bridge.map((block) => {
      const bp = block.getPosition();
      return { x: bp.x, y: bp.y, angle: block.getAngle() };
    }),
    brokenWeakJoint: state.weakBroken,
  };
}
