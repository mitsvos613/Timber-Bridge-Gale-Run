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
