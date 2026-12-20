export type PhysicsEngineId = "legacy" | "standalone";

export interface PhysicsEngineSwitch {
  requested: PhysicsEngineId;
  active: PhysicsEngineId;
  reason?: string;
}

export function resolvePhysicsEngine(options: {
  development: boolean;
  search: string;
  couplingValidated: boolean;
  stored?: string | null;
}): PhysicsEngineSwitch {
  const requestedValue = new URLSearchParams(options.search).get("physics") ?? options.stored;
  const requested: PhysicsEngineId = requestedValue === "standalone" ? "standalone" : "legacy";
  if (requested === "legacy") return { requested: "legacy", active: "legacy" };
  if (!options.development) return { requested: "standalone", active: "legacy", reason: "Standalone physics is development-only" };
  if (!options.couplingValidated) return { requested: "standalone", active: "legacy", reason: "Standalone structure/vehicle coupling is not reliable enough for live play" };
  return { requested: "standalone", active: "standalone" };
}
