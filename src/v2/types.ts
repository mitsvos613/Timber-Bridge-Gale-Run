export type MaterialId = "timber" | "reinforced" | "steel";

export interface JointState {
  id: number;
  x: number;
  y: number;
  fixed: boolean;
}

export interface MemberState {
  id: number;
  a: number;
  b: number;
  material: MaterialId;
}

export interface ConstructionState {
  joints: JointState[];
  members: MemberState[];
  budget: number;
  spend: number;
}

export interface SnapshotBody {
  x: number;
  y: number;
  angle: number;
  length?: number;
}

export interface WorldSnapshot {
  joints: JointState[];
  members: Array<MemberState & SnapshotBody>;
  wheels: SnapshotBody[];
  chassis: SnapshotBody;
  brokenMembers: number[];
}
