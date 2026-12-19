import type { CartKind, Joint, Member, Point, Sector } from "./model";
import { MATERIALS } from "./sectors";

export interface Cargo {
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  speed: number;
  load: number;
  kind: CartKind;
  stopped: boolean;
  angle: number;
  suspension: number;
}

export interface PhysicsResult {
  snapped: Member[];
  fractured: Joint[];
  fell: boolean;
  finished: boolean;
}

export interface BridgeBounds {
  left: number;
  right: number;
  groundY: number;
}

export function stepBridge(
  joints: Joint[],
  members: Member[],
  cargo: Cargo,
  sector: Sector,
  bounds: BridgeBounds,
  dt: number,
  strengthBonus: number,
  cableBonus: number,
): PhysicsResult {
  const result: PhysicsResult = { snapped: [], fractured: [], fell: false, finished: false };
  const byId = new Map(joints.map((joint) => [joint.id, joint]));
  const { right, groundY } = bounds;
  const gravity = 9.81;
  const substeps = Math.min(8, Math.max(1, Math.ceil(dt * 120)));
  const h = dt / substeps;
  const cargoMass = cargo.load * 8.15 * (cargo.kind === "ram" ? 1.12 : cargo.kind === "scout" ? 0.72 : 1);
  const restitution = cargo.kind === "scout" ? 0.34 : cargo.kind === "keg" ? 0.12 : 0.04;

  for (let step = 0; step < substeps && !cargo.stopped; step++) {
    const masses = new Map(joints.map((joint) => [joint.id, 1.2]));
    const forces = new Map(joints.map((joint) => [joint.id, { x: 0, y: 0 }]));
    const deckNeighbors = new Map<number, Array<{ joint: Joint; stiffness: number }>>();

    for (const member of members) {
      if (member.snapped) continue;
      const a = byId.get(member.a);
      const b = byId.get(member.b);
      if (!a || !b) continue;
      masses.set(a.id, masses.get(a.id)! + member.weight * 0.05);
      masses.set(b.id, masses.get(b.id)! + member.weight * 0.05);
      const material = MATERIALS[member.kind];
      if (!material.deck) continue;
      deckNeighbors.set(a.id, [...(deckNeighbors.get(a.id) ?? []), { joint: b, stiffness: material.spring }]);
      deckNeighbors.set(b.id, [...(deckNeighbors.get(b.id) ?? []), { joint: a, stiffness: material.spring }]);
    }

    const deckAtCart = members
      .filter((member) => MATERIALS[member.kind].deck && !member.snapped)
      .map((member) => ({ member, a: byId.get(member.a), b: byId.get(member.b) }))
      .filter((segment): segment is { member: Member; a: Joint; b: Joint } =>
        Boolean(segment.a && segment.b && cargo.x >= Math.min(segment.a.x, segment.b.x) - 4 && cargo.x <= Math.max(segment.a.x, segment.b.x) + 4),
      )
      .sort((one, two) =>
        Math.abs((one.a.x + one.b.x) / 2 - cargo.x) - Math.abs((two.a.x + two.b.x) / 2 - cargo.x),
      )[0];

    let contactLoad = 0;
    let contactFraction = 0;
    let supportY = cargo.y;
    let deckAngle = cargo.angle;
    if (deckAtCart) {
      contactFraction = Math.max(0, Math.min(1, (cargo.x - deckAtCart.a.x) / (deckAtCart.b.x - deckAtCart.a.x || 1)));
      supportY = deckAtCart.a.y + (deckAtCart.b.y - deckAtCart.a.y) * contactFraction;
      deckAngle = Math.atan2(deckAtCart.b.y - deckAtCart.a.y, deckAtCart.b.x - deckAtCart.a.x);
    }

    const targetCargoY = supportY + 7;
    if (deckAtCart && cargo.grounded && targetCargoY <= cargo.y + 3) {
      const suspensionError = targetCargoY - cargo.y;
      cargo.suspension += suspensionError * h * 26;
      cargo.suspension *= Math.exp(-4.8 * h);
      cargo.y += cargo.suspension + suspensionError * h * 14;
      cargo.vy = cargo.suspension / Math.max(h, 1 / 240);
      contactLoad = cargoMass * gravity;
    } else {
      cargo.grounded = false;
      const previousCargoY = cargo.y;
      cargo.vy += gravity * h;
      cargo.y += cargo.vy * h;
      if (deckAtCart && cargo.y >= targetCargoY) {
        const impactSpeed = Math.max(0, cargo.vy);
        const impact = previousCargoY < targetCargoY ? impactSpeed * cargoMass / Math.max(h, 1 / 240) : 0;
        contactLoad = cargoMass * gravity + impact * (1 - restitution);
        cargo.y = targetCargoY;
        cargo.vy = -impactSpeed * restitution;
        cargo.grounded = restitution <= 0.08;
        if (cargo.grounded) cargo.vy = 0;
      }
    }

    for (const joint of joints) {
      if (!joint.fixed) forces.get(joint.id)!.y = masses.get(joint.id)! * gravity;
    }
    if (deckAtCart && contactLoad > 0) {
      forces.get(deckAtCart.a.id)!.y += contactLoad * (1 - contactFraction);
      forces.get(deckAtCart.b.id)!.y += contactLoad * contactFraction;
    }

    const gustStrength = sector.world === "Mountain Storms" || sector.mechanic?.toLowerCase().includes("wind")
      ? 1.15 + Math.sin(cargo.x * 0.04) * 0.35
      : sector.hazard === "shear" ? 0.28 : 0;
    if (gustStrength > 0) {
      for (const joint of joints) {
        if (!joint.fixed) forces.get(joint.id)!.x += gustStrength * (joint.gusset ? 0.35 : 0.7);
      }
      cargo.vy += gustStrength * h * 0.08;
    }

    for (const member of members) {
      if (member.snapped) continue;
      const a = byId.get(member.a);
      const b = byId.get(member.b);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.max(0.001, Math.hypot(dx, dy));
      const nx = dx / length;
      const ny = dy / length;
      const material = MATERIALS[member.kind];
      const stiffness = material.spring * 4;
      const relativeSpeed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      const reducedMass = (masses.get(a.id)! * masses.get(b.id)!) / (masses.get(a.id)! + masses.get(b.id)!);
      const damping = 0.24 * 2 * Math.sqrt(stiffness * reducedMass);
      let axial = (length - member.rest) * stiffness + relativeSpeed * damping;
      member.stressType = axial < 0 ? "compression" : "tension";

      if (material.compressionLimit === 0 && axial < 0) {
        axial = 0;
      } else {
        const fx = nx * axial;
        const fy = ny * axial;
        forces.get(a.id)!.x += fx;
        forces.get(a.id)!.y += fy;
        forces.get(b.id)!.x -= fx;
        forces.get(b.id)!.y -= fy;
      }

      let tensileCapacity = material.tensionLimit + strengthBonus;
      let compressiveCapacity = material.compressionLimit > 0
        ? material.compressionLimit * Math.min(1, (82 / length) ** 2) + strengthBonus
        : 0;
      if (member.kind === "cable" || member.kind === "twinCable") tensileCapacity += cableBonus;
      if (sector.hazard === "rot" && material.deck && member.kind === "deck") {
        tensileCapacity *= 0.76;
        compressiveCapacity *= 0.76;
      }
      if (sector.hazard === "heat" && (member.kind === "cable" || member.kind === "twinCable")) tensileCapacity *= 0.82;
      if (sector.hazard === "shear" && member.kind === "strut") {
        tensileCapacity *= 0.84;
        compressiveCapacity *= 0.84;
      }
      if (sector.hazard === "quarry" && material.deck && axial < 0) compressiveCapacity *= 0.78;

      const axialRatio = axial < 0
        ? compressiveCapacity > 0 ? Math.abs(axial) / compressiveCapacity : 0
        : Math.abs(axial) / Math.max(1, tensileCapacity);
      const bendingDemand = material.deck && deckAtCart?.member.id === member.id
        ? contactLoad * member.rest / 100 * 0.75
        : 0;
      const bendingCapacity = Math.max(1, Math.min(material.tensionLimit, material.compressionLimit || material.tensionLimit));
      member.stress = Math.min(3, Math.max(axialRatio, bendingDemand / bendingCapacity));
      if (member.stress > 1) {
        member.damage += h * (0.55 + (member.stress - 1) * 2);
        if (member.damage >= 1) {
          member.snapped = true;
          result.snapped.push(member);
        }
      } else {
        member.damage = Math.max(0, member.damage - h * 0.12);
      }
    }

    for (const [jointId, neighbors] of deckNeighbors) {
      const joint = byId.get(jointId);
      if (!joint || joint.fixed) continue;
      const leftNeighbor = neighbors
        .filter(({ joint: neighbor }) => neighbor.x < joint.x)
        .sort((one, two) => two.joint.x - one.joint.x)[0];
      const rightNeighbor = neighbors
        .filter(({ joint: neighbor }) => neighbor.x > joint.x)
        .sort((one, two) => one.joint.x - two.joint.x)[0];
      if (!leftNeighbor || !rightNeighbor) continue;
      const span = rightNeighbor.joint.x - leftNeighbor.joint.x;
      if (span < 1) continue;
      const t = (joint.x - leftNeighbor.joint.x) / span;
      const targetY = leftNeighbor.joint.y + (rightNeighbor.joint.y - leftNeighbor.joint.y) * t;
      const targetVy = leftNeighbor.joint.vy + (rightNeighbor.joint.vy - leftNeighbor.joint.vy) * t;
      const stiffness = Math.min(leftNeighbor.stiffness, rightNeighbor.stiffness) * 4;
      const bendForce = (joint.y - targetY) * stiffness + (joint.vy - targetVy) * 1.8;
      forces.get(joint.id)!.y -= bendForce;
      forces.get(leftNeighbor.joint.id)!.y += bendForce * (1 - t) * 0.5;
      forces.get(rightNeighbor.joint.id)!.y += bendForce * t * 0.5;
    }

    for (const joint of joints) {
      if (joint.fixed || joint.fracture >= 1) continue;
      const connectedStress = members
        .filter((member) => !member.snapped && (member.a === joint.id || member.b === joint.id))
        .reduce((sum, member) => sum + member.stress, 0);
      const jointLimit = joint.gusset ? 4.1 : 2.7;
      joint.fracture += Math.max(0, connectedStress - jointLimit) * h * (joint.gusset ? 0.3 : 0.48);
      if (joint.fracture >= 1) {
        result.fractured.push(joint);
        for (const member of members) {
          if (!member.snapped && (member.a === joint.id || member.b === joint.id)) {
            member.snapped = true;
            result.snapped.push(member);
          }
        }
        continue;
      }
      const applied = forces.get(joint.id)!;
      const mass = Math.max(0.1, masses.get(joint.id)!);
      const airDamping = Math.exp(-0.2 * h);
      joint.vx = (joint.vx + applied.x / mass * h) * airDamping;
      joint.vy = (joint.vy + applied.y / mass * h) * airDamping;
      joint.vx = Math.max(-700, Math.min(700, joint.vx));
      joint.vy = Math.max(-700, Math.min(700, joint.vy));
      joint.x += joint.vx * h;
      joint.y += joint.vy * h;
      if (sector.hazard === "shear" && joint.y > groundY - 18) {
        joint.vx += Math.sign(joint.x - 500) * h * 0.25;
      }
    }

    cargo.angle += (deckAngle - cargo.angle) * Math.min(1, h * 8);
    cargo.x += cargo.speed * h;
    if (cargo.y > groundY + 70) {
      result.fell = true;
      cargo.stopped = true;
    } else if (cargo.x >= right + 26) {
      result.finished = true;
      cargo.stopped = true;
    }
  }

  return result;
}

export function bridgeHasContinuousDeck(members: Member[], joints: Joint[], bounds: BridgeBounds): boolean {
  const byId = new Map(joints.map((joint) => [joint.id, joint]));
  const segments = members
    .filter((member) => MATERIALS[member.kind].deck && !member.snapped)
    .map((member) => ({ a: byId.get(member.a), b: byId.get(member.b) }))
    .filter((segment): segment is { a: Joint; b: Joint } => Boolean(segment.a && segment.b))
    .sort((one, two) => Math.min(one.a.x, one.b.x) - Math.min(two.a.x, two.b.x));
  if (segments.length === 0) return false;
  let end = bounds.left;
  for (const segment of segments) {
    const low = Math.min(segment.a.x, segment.b.x);
    const high = Math.max(segment.a.x, segment.b.x);
    if (low > end + 16) return false;
    if (high >= end) end = high;
    if (end >= bounds.right) return true;
  }
  return false;
}

export function nearestPointOnSegment(point: Point, a: Point, b: Point): { point: Point; distance: number; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  const closest = { x: a.x + t * dx, y: a.y + t * dy };
  return { point: closest, distance: Math.hypot(point.x - closest.x, point.y - closest.y), t };
}
