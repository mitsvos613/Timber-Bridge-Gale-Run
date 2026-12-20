import type { MaterialId } from "./types.ts";

export interface MaterialSpec {
  label: string;
  costPerUnit: number;
  density: number;
  strength: number;
  stiffness: number;
  color: string;
}

export const V2_MATERIALS: Record<MaterialId, MaterialSpec> = {
  timber: { label: "Timber", costPerUnit: 1.2, density: 0.8, strength: 850, stiffness: 0.55, color: "#c58b48" },
  reinforced: { label: "Reinforced", costPerUnit: 2.1, density: 1.1, strength: 1200, stiffness: 0.75, color: "#9ca3af" },
  steel: { label: "Steel", costPerUnit: 3.2, density: 1.5, strength: 1800, stiffness: 1, color: "#64748b" },
};
