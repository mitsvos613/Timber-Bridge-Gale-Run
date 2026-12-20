import { Box, Circle, Edge, RevoluteJoint, Vec2, WheelJoint, World, type Body, type Joint } from "planck";
import type { Joint as LiveJoint, Member as LiveMember } from "../../game/model";
import type { Cargo } from "../../game/physics";

export interface PlanckGameAdapterOptions {
  bridgeY: number;
  left: number;
  right: number;
  groundY: number;
  scale?: number;
}

export interface PlanckAdapterResult {
  snapped: import("../../game/model").Member[];
  fractured: import("../../game/model").Joint[];
  fell: boolean;
  finished: boolean;
}

export class PlanckGameAdapter {
  readonly world: World;
  readonly scale: number;
  readonly bridgeY: number;
  private readonly members: Array<{ member: LiveMember; body: Body; a: LiveJoint; b: LiveJoint }>;
  private readonly jointIds: number[];
  private readonly liveJoints: LiveJoint[];
  private readonly liveCargo: Cargo;
  private readonly chassis: Body;
  private readonly wheels: [Body, Body];
  private readonly leftLive: number;
  private readonly rightLive: number;

  constructor(joints: LiveJoint[], members: LiveMember[], cargo: Cargo, options: PlanckGameAdapterOptions) {
    this.scale = options.scale ?? 0.02;
    this.bridgeY = options.bridgeY;
    this.leftLive = options.left;
    this.rightLive = options.right;
    this.liveJoints = joints;
    this.liveCargo = cargo;
    this.jointIds = joints.map((joint) => joint.id);
    this.world = new World({ gravity: new Vec2(0, -10) });

    const ground = this.world.createBody({ type: "static" });
    const groundY = (options.bridgeY - options.groundY) * this.scale;
    ground.createFixture({ shape: new Edge(new Vec2(-50, groundY), new Vec2(50, groundY)), friction: 0.8 });

    const byId = new Map(joints.map((joint) => [joint.id, joint]));
    this.members = [];
    for (const member of members.filter((item) => !item.snapped)) {
      const a = byId.get(member.a);
      const b = byId.get(member.b);
      if (!a || !b) continue;
      const pa = this.toWorld(a);
      const pb = this.toWorld(b);
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const length = Math.max(0.001, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);
      const body = this.world.createBody({ type: "dynamic", position: new Vec2((pa.x + pb.x) / 2, (pa.y + pb.y) / 2), angle });
      body.createFixture({ shape: new Box(length / 2, 0.06, new Vec2(0, 0), 0), density: 1, friction: 0.7 });
      this.members.push({ member, body, a, b });
    }

    const groundSupport = this.world.createBody({ type: "static" });
    for (const joint of joints.filter((item) => item.fixed)) {
      const point = this.toWorld(joint);
      const attached = this.members.filter((record) => record.a.id === joint.id || record.b.id === joint.id);
      for (const record of attached) {
        this.world.createJoint(new RevoluteJoint({}, groundSupport, record.body, point));
      }
    }

    for (const record of this.members) {
      for (const other of this.members) {
        if (other === record) continue;
        if (other.a.id === record.a.id || other.a.id === record.b.id || other.b.id === record.a.id || other.b.id === record.b.id) {
          const sharedA = other.a.id === record.a.id ? record.a : other.a.id === record.b.id ? record.b : undefined;
          const sharedB = other.b.id === record.a.id ? record.a : other.b.id === record.b.id ? record.b : undefined;
          const shared = sharedA ?? sharedB;
          if (shared) {
            const point = this.toWorld(shared);
            this.world.createJoint(new RevoluteJoint({}, record.body, other.body, point));
          }
        }
      }
    }

    const chassisPosition = this.toWorldCargo(cargo);
    this.chassis = this.world.createBody({ type: "dynamic", position: chassisPosition });
    this.chassis.createFixture({ shape: new Box(22 * this.scale, 8 * this.scale), density: 1, friction: 0.6 });
    const wheelBack = this.world.createBody({ type: "dynamic", position: new Vec2(chassisPosition.x - 19 * this.scale, chassisPosition.y) });
    wheelBack.createFixture({ shape: new Circle(7.5 * this.scale), density: 1, friction: 0.9 });
    const wheelFront = this.world.createBody({ type: "dynamic", position: new Vec2(chassisPosition.x + 19 * this.scale, chassisPosition.y) });
    wheelFront.createFixture({ shape: new Circle(7.5 * this.scale), density: 1, friction: 0.9 });
    this.wheels = [wheelBack, wheelFront];

    this.world.createJoint(new WheelJoint(
      { motorSpeed: 0, maxMotorTorque: 20, enableMotor: true, frequencyHz: 4, dampingRatio: 0.7 },
      this.chassis, wheelBack, wheelBack.getPosition(), new Vec2(0, 1),
    ));
    this.world.createJoint(new WheelJoint(
      { motorSpeed: 0, maxMotorTorque: 20, enableMotor: false, frequencyHz: 4, dampingRatio: 0.7 },
      this.chassis, wheelFront, wheelFront.getPosition(), new Vec2(0, 1),
    ))
  }

  private toWorld(joint: LiveJoint): Vec2 {
    return new Vec2(joint.x * this.scale, (this.bridgeY - joint.y) * this.scale);
  }

  private toWorldCargo(cargo: Cargo): Vec2 {
    return new Vec2(cargo.x * this.scale, (this.bridgeY - cargo.y) * this.scale);
  }

  private livePosition(point: Vec2): { x: number; y: number } {
    return { x: point.x / this.scale, y: this.bridgeY - point.y / this.scale };
  }

  setThrottle(throttle: number): void {
    const speed = throttle * 18;
    let joint = this.world.getJointList();
    while (joint) {
      if (joint instanceof WheelJoint) {
        joint.setMotorSpeed(throttle > 0 ? -speed : throttle < 0 ? speed : 0);
        joint.enableMotor(throttle !== 0);
      }
      joint = joint.getNext();
    }
  }

  step(dt: number): PlanckAdapterResult {
    this.world.step(dt, 8, 3);
    for (const jointId of this.jointIds) {
      const live = this.liveJoints.find((joint) => joint.id === jointId)!;
      if (live.fixed) continue;
      const attached = this.members.filter((record) => record.a.id === jointId || record.b.id === jointId);
      if (!attached.length) continue;
      const positions: Array<{ x: number; y: number }> = [];
      for (const record of attached) {
        const isA = record.a.id === jointId;
        const local = record.body.getLocalPoint(this.toWorld(isA ? record.a : record.b));
        const worldPoint = record.body.getWorldPoint(local);
        positions.push(this.livePosition(worldPoint));
      }
      live.x = positions.reduce((sum, point) => sum + point.x, 0) / positions.length;
      live.y = positions.reduce((sum, point) => sum + point.y, 0) / positions.length;
    }

    const chassisPosition = this.livePosition(this.chassis.getPosition());
    const chassisVelocity = this.chassis.getLinearVelocity();
    this.liveCargo.x = chassisPosition.x;
    this.liveCargo.y = chassisPosition.y;
    this.liveCargo.vx = chassisVelocity.x / this.scale;
    this.liveCargo.vy = -chassisVelocity.y / this.scale;
    this.liveCargo.angle = -this.chassis.getAngle();

    const chassisWorld = this.chassis.getPosition();
    const left = this.leftLive * this.scale;
    const right = this.rightLive * this.scale;
    return { snapped: [], fractured: [], fell: chassisWorld.y < -20, finished: chassisWorld.x > right + 1 };
  }
}
