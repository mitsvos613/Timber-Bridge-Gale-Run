export const PHYSICS_TICK_HZ = 120;
export const PHYSICS_FIXED_TIMESTEP_SECONDS = 1 / PHYSICS_TICK_HZ;

export interface StructuralState {
  readonly [key: string]: unknown;
}

export interface VehicleState {
  readonly [key: string]: unknown;
}

export interface CollisionState {
  readonly [key: string]: unknown;
}

export interface StepResult {
  readonly events: readonly unknown[];
}

export interface StructuralSimulator<TState extends StructuralState = StructuralState, TInput = unknown> {
  step(state: TState, input: TInput, dtSeconds: number): { state: TState; result: StepResult };
}

export interface VehicleSimulator<TState extends VehicleState = VehicleState, TInput = unknown> {
  step(state: TState, input: TInput, dtSeconds: number): { state: TState; result: StepResult };
}

export interface CollisionDetector<TState extends CollisionState = CollisionState> {
  findContacts(state: TState): readonly unknown[];
}

export interface ConstructionState {
  readonly [key: string]: unknown;
}

export interface ConstructionCommand {
  readonly type: string;
  readonly payload?: unknown;
}

export interface ConstructionModel {
  apply(state: ConstructionState, command: ConstructionCommand): ConstructionState;
}

export interface SessionState {
  readonly [key: string]: unknown;
}

export interface SessionCommand {
  readonly type: string;
  readonly payload?: unknown;
}

export interface SessionOrchestrator {
  apply(state: SessionState, command: SessionCommand): SessionState;
}

// Phase 2-facing proposed API. These declarations are intentionally not an adapter
// around the legacy stepBridge implementation.
export interface ProposedVec2 {
  readonly x: number;
  readonly y: number;
}

export interface ProposedSimulationConfig {
  readonly fixedTimestepSeconds: number;
  readonly seed: number;
  readonly levelId: string;
}

export interface ProposedStructuralState {
  readonly joints: readonly { id: number; position: ProposedVec2; velocity: ProposedVec2; fixed: boolean }[];
  readonly members: readonly { id: number; a: number; b: number; damage: number; stress: number }[];
}

export interface ProposedVehicleState {
  readonly vehicles: readonly { id: number; position: ProposedVec2; velocity: ProposedVec2; active: boolean }[];
}

export interface ProposedCollisionState {
  readonly contacts: readonly unknown[];
}

export interface ProposedSimulationState {
  readonly tick: number;
  readonly structural: ProposedStructuralState;
  readonly vehicles: ProposedVehicleState;
  readonly collisions: ProposedCollisionState;
}

export interface ProposedSimulationInput {
  readonly vehicleControls: ReadonlyMap<number, { throttle: number; brake: number }>;
  readonly environment: readonly unknown[];
}

export type ProposedSimulationEvent =
  | { readonly type: "member-snapped"; readonly memberId: number }
  | { readonly type: "joint-fractured"; readonly jointId: number }
  | { readonly type: "vehicle-completed"; readonly vehicleId: number }
  | { readonly type: "vehicle-failed"; readonly vehicleId: number; readonly reason: string };

export interface ProposedStepResult {
  readonly state: ProposedSimulationState;
  readonly events: readonly ProposedSimulationEvent[];
}

export interface ProposedPhysicsCore {
  create(config: ProposedSimulationConfig): ProposedSimulationState;
  step(state: ProposedSimulationState, input: ProposedSimulationInput): ProposedStepResult;
}

export interface ProposedStructuralEngine {
  step(state: ProposedStructuralState, dtSeconds: number): { state: ProposedStructuralState; events: readonly ProposedSimulationEvent[] };
}

export interface ProposedVehicleEngine {
  step(state: ProposedVehicleState, dtSeconds: number): { state: ProposedVehicleState; events: readonly ProposedSimulationEvent[] };
}

export interface ProposedCollisionDetector {
  findContacts(structural: ProposedStructuralState, vehicles: ProposedVehicleState): ProposedCollisionState;
}

// Phase 2A architecture types. These describe ownership for a future core; they
// are declarations only and are not connected to the live game or prototype.
export interface ProposedSupportConstraint {
  readonly kind: "fixed-position";
  readonly jointId: number;
  readonly position: ProposedVec2;
}

export interface ProposedMaterialProperties {
  readonly id: string;
  readonly density: number;
  readonly axialStiffness: number;
  readonly axialDamping: number;
  readonly tensionLimit: number;
  readonly compressionLimit: number;
  readonly bendingLimit: number;
}

export interface ProposedAppliedLoad {
  readonly id: number;
  readonly target: "joint" | "vehicle";
  readonly targetId: number;
  readonly force: ProposedVec2;
}

export interface ProposedWheelState {
  readonly id: number;
  readonly axleOffset: ProposedVec2;
  readonly suspensionLength: number;
  readonly compression: number;
  readonly radius: number;
  readonly angularVelocity: number;
}

export interface ProposedChassisState {
  readonly id: number;
  readonly position: ProposedVec2;
  readonly velocity: ProposedVec2;
  readonly angle: number;
  readonly angularVelocity: number;
  readonly mass: number;
  readonly wheels: readonly number[];
}

export interface ProposedVehiclePhysicsState {
  readonly chassis: readonly ProposedChassisState[];
  readonly wheels: readonly ProposedWheelState[];
}

export interface ProposedContact {
  readonly id: number;
  readonly kind: "wheel-ground" | "vehicle-structure" | "structure-boundary";
  readonly vehicleId?: number;
  readonly wheelId?: number;
  readonly structuralJointId?: number;
  readonly structuralMemberId?: number;
  readonly point: ProposedVec2;
  readonly normal: ProposedVec2;
  readonly normalImpulse: number;
  readonly tangentImpulse: number;
}

export interface ProposedTerminalState {
  readonly status: "running" | "completed" | "failed";
  readonly reason?: string;
}

export interface ProposedAuthoritativeState {
  readonly tick: number;
  readonly timeSeconds: number;
  readonly fixedTimestepSeconds: number;
  readonly seed: number;
  readonly structuralJoints: readonly (ProposedStructuralState["joints"][number] & { readonly mass: number })[];
  readonly supports: readonly ProposedSupportConstraint[];
  readonly appliedLoads: readonly ProposedAppliedLoad[];
  readonly gravity: ProposedVec2;
  readonly structuralMembers: readonly ProposedStructuralState["members"][number][];
  readonly materials: Readonly<Record<string, ProposedMaterialProperties>>;
  readonly vehicles: ProposedVehiclePhysicsState;
  readonly contacts: readonly ProposedContact[];
  readonly terminal: ProposedTerminalState;
}

export interface ProposedConstructionPhysicsDefinition {
  readonly joints: readonly { readonly id: number; readonly position: ProposedVec2; readonly fixed: boolean }[];
  readonly members: readonly { readonly id: number; readonly a: number; readonly b: number; readonly materialId: string }[];
  readonly supports: readonly ProposedSupportConstraint[];
  readonly loads: readonly ProposedAppliedLoad[];
}

export interface ProposedInitialSimulationConfig {
  readonly fixedTimestepSeconds: number;
  readonly seed: number;
  readonly levelId: string;
  readonly gravity: ProposedVec2;
  readonly construction: ProposedConstructionPhysicsDefinition;
}

export interface ProposedSimulationCreateApi {
  create(config: ProposedInitialSimulationConfig): ProposedAuthoritativeState;
}

export interface ProposedFixedStepApi {
  step(state: ProposedAuthoritativeState, input: ProposedSimulationInput): { state: ProposedAuthoritativeState; events: readonly ProposedSimulationEvent[] };
}

export interface ProposedSerializationApi {
  serialize(state: ProposedAuthoritativeState): string;
  restore(serialized: string): ProposedAuthoritativeState;
}
