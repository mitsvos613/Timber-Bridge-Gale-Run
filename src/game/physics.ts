import type { CartKind, Joint, Member, Point, Sector } from "./model.ts";
import { MATERIALS } from "./sectors.ts";

export interface Cargo {
  x: number;
  y: number;
  vy: number;
  vx: number;
  grounded: boolean;
  speed: number;
  load: number;
  kind: CartKind;
  stopped: boolean;
  active: boolean;
  angle: number;
  suspension: number;
  wheelRotation: number;
  startX: number;
  startY: number;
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
  leftPlatformY: number;
  rightPlatformY: number;
  leftOuterY: number;
  rightOuterY: number;
}

function getDeckSupportXs(joints: Joint[], members: Member[], bounds: BridgeBounds): number[] {
  const liveMembers = members.filter((member) => !member.snapped);
  const deckJointIds = new Set<number>();
  for (const member of liveMembers) {
    if (!MATERIALS[member.kind].vehicleSurface) continue;
    deckJointIds.add(member.a);
    deckJointIds.add(member.b);
  }

  const structuralMembers = liveMembers.filter((member) => !MATERIALS[member.kind].vehicleSurface);
  const anchoredJointIds = new Set(joints.filter((joint) => joint.fixed).map((joint) => joint.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const member of structuralMembers) {
      if (anchoredJointIds.has(member.a) && !anchoredJointIds.has(member.b)) {
        anchoredJointIds.add(member.b);
        changed = true;
      } else if (anchoredJointIds.has(member.b) && !anchoredJointIds.has(member.a)) {
        anchoredJointIds.add(member.a);
        changed = true;
      }
    }
  }

  const supports = new Set<number>([bounds.left, bounds.right]);
  const byId = new Map(joints.map((joint) => [joint.id, joint]));
  for (const joint of joints) {
    if (joint.fixed && deckJointIds.has(joint.id)) supports.add(joint.x);
  }
  for (const member of structuralMembers) {
    if (!anchoredJointIds.has(member.a) || !anchoredJointIds.has(member.b)) continue;
    if (deckJointIds.has(member.a)) supports.add(byId.get(member.a)!.x);
    if (deckJointIds.has(member.b)) supports.add(byId.get(member.b)!.x);
  }
  return [...supports].sort((a, b) => a - b);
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
  const { left, right, groundY } = bounds;
  const gravity = 9.81;
  const substeps = Math.min(8, Math.max(1, Math.ceil(dt * 120)));
  const h = dt / substeps;
  const vehicleMassScale: Record<CartKind, number> = { scout: 0.68, cart: 1, keg: 1.12, ram: 1.24 };
  const cargoMass = cargo.load * 8.15 * vehicleMassScale[cargo.kind];
  const wheelRadius = 7.5;
  const wheelOffsets = [-19, 19];

  for (let step = 0; step < substeps && cargo.active && !cargo.stopped; step++) {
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
      if (!material.vehicleSurface || material.bendingStiffness === undefined) continue;
      deckNeighbors.set(a.id, [...(deckNeighbors.get(a.id) ?? []), { joint: b, stiffness: material.bendingStiffness }]);
      deckNeighbors.set(b.id, [...(deckNeighbors.get(b.id) ?? []), { joint: a, stiffness: material.bendingStiffness }]);
    }

    const wheelContacts: Array<{
      wheelX: number;
      targetY: number;
      member?: Member;
      a?: Joint;
      b?: Joint;
      fraction: number;
    }> = [];
    const deckSupportXs = getDeckSupportXs(joints, members, bounds);
    for (const offset of wheelOffsets) {
      const wheelX = cargo.x + offset;
      const candidates = members
        .filter((member) => MATERIALS[member.kind].vehicleSurface && !member.snapped)
        .map((member) => ({ member, a: byId.get(member.a), b: byId.get(member.b) }))
        .filter((segment): segment is { member: Member; a: Joint; b: Joint } =>
          Boolean(segment.a && segment.b && Math.abs(segment.b.x - segment.a.x) > 1 &&
            wheelX >= Math.min(segment.a.x, segment.b.x) - 1 &&
            wheelX <= Math.max(segment.a.x, segment.b.x) + 1),
        )
        .map((segment) => {
          const fraction = Math.max(0, Math.min(1, (wheelX - segment.a.x) / (segment.b.x - segment.a.x)));
          const deckY = segment.a.y + (segment.b.y - segment.a.y) * fraction;
          return {
            ...segment,
            fraction,
            targetY: deckY - 6 - wheelRadius,
          };
        })
        .sort((one, two) => Math.abs(one.targetY - cargo.y) - Math.abs(two.targetY - cargo.y));
      const deck = candidates[0];
      if (deck) {
        wheelContacts.push({ wheelX, targetY: deck.targetY, member: deck.member, a: deck.a, b: deck.b, fraction: deck.fraction });
      } else if (wheelX <= left) {
        const rampFraction = Math.max(0, Math.min(1, wheelX / Math.max(1, left)));
        const surfaceY = bounds.leftOuterY + (bounds.leftPlatformY - bounds.leftOuterY) * rampFraction;
        wheelContacts.push({ wheelX, targetY: surfaceY - wheelRadius, fraction: 0 });
      } else if (wheelX >= right) {
        const rampFraction = Math.max(0, Math.min(1, (wheelX - right) / Math.max(1, 1000 - right)));
        const surfaceY = bounds.rightPlatformY + (bounds.rightOuterY - bounds.rightPlatformY) * rampFraction;
        wheelContacts.push({ wheelX, targetY: surfaceY - wheelRadius, fraction: 0 });
      }
    }

    const bridgeContacts = wheelContacts.filter(
      (contact): contact is typeof contact & { member: Member; a: Joint; b: Joint } =>
        Boolean(contact.member && contact.a && contact.b),
    );
    let contactLoad = 0;
    const memberContactLoads = new Map<number, number>();
    const targetCargoY = wheelContacts.length
      ? wheelContacts.reduce((sum, contact) => sum + contact.targetY, 0) / wheelContacts.length
      : undefined;
    let targetAngle = cargo.angle;
    const orderedContacts = [...wheelContacts].sort((one, two) => one.wheelX - two.wheelX);
    if (orderedContacts.length >= 2) {
      const rear = orderedContacts[0];
      const front = orderedContacts[orderedContacts.length - 1];
      targetAngle = Math.atan2(front.targetY - rear.targetY, front.wheelX - rear.wheelX);
    }
    cargo.vy += gravity * h;
    if (targetCargoY !== undefined) {
      const error = targetCargoY - cargo.y;
      cargo.suspension += (error - cargo.suspension) * Math.min(1, h * 18);
      if (Math.abs(error) < 14) {
        const suspensionAcceleration = Math.max(-900, Math.min(900, cargo.suspension * 150 - cargo.vy * 22));
        cargo.vy += suspensionAcceleration * h;
      }
      const nextY = cargo.y + cargo.vy * h;
      if (nextY >= targetCargoY) {
        cargo.y = targetCargoY;
        cargo.vy = 0;
        cargo.grounded = true;
      } else {
        cargo.y = nextY;
        cargo.grounded = false;
      }
    } else {
      cargo.y += cargo.vy * h;
      cargo.grounded = false;
      cargo.suspension *= Math.exp(-4 * h);
    }

    for (const joint of joints) {
      if (!joint.fixed) forces.get(joint.id)!.y = masses.get(joint.id)! * gravity;
    }
    if (cargo.grounded && bridgeContacts.length > 0) {
      contactLoad = cargoMass * gravity;
      const driveAcceleration = Math.max(
        -gravity * 0.6,
        Math.min(gravity * 0.6, cargo.speed * 1.65 + gravity * Math.sin(targetAngle)),
      );
      const transfer = Math.max(-0.25, Math.min(0.25, driveAcceleration * 0.45 / (wheelOffsets[1]! * 2 * gravity)));
      for (const contact of bridgeContacts) {
        const wheelLoad = wheelContacts.length === 2
          ? contactLoad * (contact.wheelX < cargo.x ? 0.5 + transfer : 0.5 - transfer)
          : contactLoad / wheelContacts.length;
        forces.get(contact.a.id)!.y += wheelLoad * (1 - contact.fraction);
        forces.get(contact.b.id)!.y += wheelLoad * contact.fraction;
        memberContactLoads.set(contact.member.id, (memberContactLoads.get(contact.member.id) ?? 0) + wheelLoad);
      }
    }

    const gustStrength = sector.world === "Mountain Storms" || sector.mechanic?.toLowerCase().includes("wind")
      ? 1.15 + Math.sin(cargo.x * 0.04) * 0.35
      : sector.hazard === "shear" ? 0.28 : 0;
    if (gustStrength > 0) {
      for (const joint of joints) {
        if (!joint.fixed) forces.get(joint.id)!.x += gustStrength * (joint.gusset ? 0.35 : 0.7);
      }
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
        ? material.compressionLimit * Math.min(1, (material.maxLength / length) ** 2) + strengthBonus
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
      let bendingDemand = 0;
      if (material.deck && memberContactLoads.has(member.id)) {
        const midpoint = (a.x + b.x) / 2;
        let supportLeft = left;
        let supportRight = right;
        for (const supportX of deckSupportXs) {
          if (supportX <= midpoint && supportX > supportLeft) supportLeft = supportX;
          if (supportX > midpoint && supportX < supportRight) supportRight = supportX;
        }
        bendingDemand = memberContactLoads.get(member.id)! * (supportRight - supportLeft) / 100 * 1.5;
      }
      const bendingCapacity = Math.max(1, material.bendingLimit);
      member.stress = Math.min(3, Math.max(axialRatio, bendingDemand / bendingCapacity));
      if (member.stress > 1) {
        member.damage += h * (0.55 + (member.stress - 1) * 2) * material.damageMultiplier;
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
      const jointLimit = joint.gusset ? 4.8 : 2.7;
      joint.fracture += Math.max(0, connectedStress - jointLimit) * h * (joint.gusset ? 0.26 : 0.48);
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

    cargo.angle += (targetAngle - cargo.angle) * Math.min(1, h * 12);
    if (cargo.grounded && wheelContacts.length > 0) {
      const slopeAcceleration = gravity * Math.sin(targetAngle);
      cargo.vx = Math.max(0, Math.min(cargo.speed * 1.3, cargo.vx + (cargo.speed * 1.65 + slopeAcceleration) * h));
      cargo.vx *= Math.exp(-0.08 * h);
    } else {
      cargo.vx *= Math.exp(-0.12 * h);
    }
    cargo.x += cargo.vx * h;
    cargo.wheelRotation += cargo.vx * h / wheelRadius;
    const unsupportedAcrossSpan = wheelContacts.length === 0 &&
      cargo.x > left + wheelOffsets[1]! && cargo.x < right - wheelOffsets[1]!;
    if (cargo.y > groundY + 70 || unsupportedAcrossSpan) {
      result.fell = true;
      cargo.stopped = true;
    } else if (cargo.x >= right + 26 && cargo.grounded) {
      result.finished = true;
      cargo.stopped = true;
    }
  }

  return result;
}

export function bridgeHasContinuousDeck(members: Member[], joints: Joint[], bounds: BridgeBounds): boolean {
  const byId = new Map(joints.map((joint) => [joint.id, joint]));
  const segments = members
    .filter((member) => MATERIALS[member.kind].vehicleSurface && !member.snapped)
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
