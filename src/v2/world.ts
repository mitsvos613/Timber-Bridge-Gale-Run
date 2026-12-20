import { Box, Circle, Edge, RevoluteJoint, Vec2, WheelJoint, World, type Body, type Joint } from "planck";
import { V2_MATERIALS } from "./materials.ts";
import type { ConstructionState, WorldSnapshot } from "./types.ts";

export const V2_FIXED_DT = 1 / 120;

export class V2PlanckWorld {
  readonly world: World;
  readonly vehicle: Body;
  readonly wheels: [Body, Body];
  private readonly memberBodies = new Map<number, Body>();
  private readonly memberJoints = new Map<number, Joint[]>();
  readonly brokenMembers = new Set<number>();
  private readonly construction: ConstructionState;

  constructor(construction: ConstructionState) {
    this.construction = construction;
    this.world = new World({ gravity: new Vec2(0, -10) });

    const ground = this.world.createBody({ type: "static" });
    ground.createFixture({ shape: new Edge(new Vec2(-18, 0), new Vec2(-7.5, 0)), friction: 0.9 });
    ground.createFixture({ shape: new Edge(new Vec2(7.5, 0), new Vec2(18, 0)), friction: 0.9 });

    const byId = new Map(construction.joints.map((joint) => [joint.id, joint]));
    for (const member of construction.members) {
      const a = byId.get(member.a);
      const b = byId.get(member.b);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.max(0.1, Math.hypot(dx, dy));
      const spec = V2_MATERIALS[member.material];
      const body = this.world.createBody({ type: "dynamic", position: new Vec2((a.x + b.x) / 2, (a.y + b.y) / 2), angle: Math.atan2(dy, dx) });
      body.createFixture({ shape: new Box(length / 2 - 0.03, 0.09, new Vec2(0, 0), 0), density: spec.density, friction: 0.7 });
      this.memberBodies.set(member.id, body);
    }

    const supports = this.world.createBody({ type: "static" });
    for (const joint of construction.joints.filter((item) => item.fixed)) {
      const point = new Vec2(joint.x, joint.y);
      for (const member of construction.members) {
        if (member.a !== joint.id && member.b !== joint.id) continue;
        const body = this.memberBodies.get(member.id);
        if (body) {
          const jointCreated = this.world.createJoint(new RevoluteJoint({}, supports, body, point));
          if (jointCreated) this.memberJoints.set(member.id, [...(this.memberJoints.get(member.id) ?? []), jointCreated]);
        }
      }
    }

    for (let i = 0; i < construction.members.length; i++) {
      const member = construction.members[i]!;
      const body = this.memberBodies.get(member.id);
      if (!body) continue;
      for (let j = i + 1; j < construction.members.length; j++) {
        const otherMember = construction.members[j]!;
        const other = this.memberBodies.get(otherMember.id);
        if (!other) continue;
        const sharedId = [member.a, member.b].find((id) => otherMember.a === id || otherMember.b === id);
        if (sharedId !== undefined) {
          const shared = byId.get(sharedId)!;
          this.world.createJoint(new RevoluteJoint({}, body, other, new Vec2(shared.x, shared.y)));
        }
      }
    }

    this.vehicle = this.world.createBody({ type: "dynamic", position: new Vec2(-10.5, 1.1) });
    this.vehicle.createFixture({ shape: new Box(0.72, 0.22), density: 1, friction: 0.6 });
    const back = this.world.createBody({ type: "dynamic", position: new Vec2(-11.2, 0.65) });
    back.createFixture({ shape: new Circle(0.28), density: 1, friction: 0.9 });
    const front = this.world.createBody({ type: "dynamic", position: new Vec2(-9.8, 0.65) });
    front.createFixture({ shape: new Circle(0.28), density: 1, friction: 0.9 });
    this.wheels = [back, front];
    this.world.createJoint(new WheelJoint({ motorSpeed: 0, maxMotorTorque: 12, enableMotor: true, frequencyHz: 4, dampingRatio: 0.7 }, this.vehicle, back, back.getPosition(), new Vec2(0, 1)));
    this.world.createJoint(new WheelJoint({ motorSpeed: 0, maxMotorTorque: 12, enableMotor: false, frequencyHz: 4, dampingRatio: 0.7 }, this.vehicle, front, front.getPosition(), new Vec2(0, 1)));
  }

  setThrottle(value: number): void {
    let joint = this.world.getJointList();
    while (joint) {
      if (joint instanceof WheelJoint) {
        joint.setMotorSpeed(value > 0 ? -6 : value < 0 ? 6 : 0);
        joint.enableMotor(value !== 0);
      }
      joint = joint.getNext();
    }
  }

  step(dt = V2_FIXED_DT): void {
    this.world.step(dt, 8, 3);
  }

  snapshot(): WorldSnapshot {
    const point = (body: Body) => { const p = body.getPosition(); return { x: p.x, y: p.y, angle: body.getAngle() }; };
    const joints = this.construction.joints.map((joint) => {
      if (joint.fixed) return { ...joint };
      const attached = this.construction.members
        .filter((member) => member.a === joint.id || member.b === joint.id)
        .map((member) => this.memberBodies.get(member.id))
        .filter((body): body is Body => Boolean(body));
      if (!attached.length) return { ...joint };
      const positions = attached.map((body) => {
        const point = body.getWorldPoint(body.getLocalPoint(new Vec2(joint.x, joint.y)));
        return { x: point.x, y: point.y };
      });
      return { ...joint, x: positions.reduce((sum, point) => sum + point.x, 0) / positions.length, y: positions.reduce((sum, point) => sum + point.y, 0) / positions.length };
    });
    const members = this.construction.members
      .filter((member) => this.memberBodies.has(member.id))
      .map((member) => {
        const body = this.memberBodies.get(member.id)!;
        const a = this.construction.joints.find((joint) => joint.id === member.a)!;
        const b = this.construction.joints.find((joint) => joint.id === member.b)!;
        return { ...member, ...point(body), length: Math.hypot(b.x - a.x, b.y - a.y) };
      });
    return { joints, members, wheels: this.wheels.map(point), chassis: point(this.vehicle), brokenMembers: [...this.brokenMembers] };
  }
}
