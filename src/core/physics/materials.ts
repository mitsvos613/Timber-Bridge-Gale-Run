export interface StructuralMaterial {
  id: string;
  label: string;
  density: number;
  stiffness: number;
  damping: number;
  tensionStrength: number;
  compressionStrength: number;
  bendingStiffness: number;
  costPer100: number;
  damageMultiplier: number;
  maxLength: number;
  gameBalancing: true;
}

// Values are prototypes derived from the existing game's balancing constants,
// not realistic engineering material data.
export const STRUCTURAL_MATERIALS: Record<string, StructuralMaterial> = {
  road: { id: "road", label: "Road block", density: 0.18, stiffness: 9, damping: 0.24, tensionStrength: 130, compressionStrength: 100, bendingStiffness: 24, costPer100: 40, damageMultiplier: 1, maxLength: 82, gameBalancing: true },
  deck: { id: "deck", label: "Timber beam", density: 0.09, stiffness: 3, damping: 0.24, tensionStrength: 72, compressionStrength: 52, bendingStiffness: 52, costPer100: 22, damageMultiplier: 1, maxLength: 112, gameBalancing: true },
  reinforced: { id: "reinforced", label: "Reinforced oak", density: 0.19, stiffness: 7.2, damping: 0.24, tensionStrength: 165, compressionStrength: 158, bendingStiffness: 158, costPer100: 52, damageMultiplier: 1, maxLength: 126, gameBalancing: true },
  strut: { id: "strut", label: "Steel strut", density: 0.14, stiffness: 6, damping: 0.24, tensionStrength: 140, compressionStrength: 260, bendingStiffness: 140, costPer100: 42, damageMultiplier: 1, maxLength: 172, gameBalancing: true },
  cable: { id: "cable", label: "Tension cable", density: 0.055, stiffness: 4.2, damping: 0.24, tensionStrength: 165, compressionStrength: 0, bendingStiffness: 165, costPer100: 20, damageMultiplier: 1, maxLength: 260, gameBalancing: true },
  twinCable: { id: "twinCable", label: "Twin-strand rope", density: 0.1, stiffness: 5.6, damping: 0.24, tensionStrength: 230, compressionStrength: 0, bendingStiffness: 230, costPer100: 38, damageMultiplier: 1, maxLength: 310, gameBalancing: true },
};

export function getStructuralMaterial(id: string): StructuralMaterial {
  const material = STRUCTURAL_MATERIALS[id];
  if (!material) throw new Error(`Unknown structural material ${id}`);
  return material;
}
