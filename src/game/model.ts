export type MaterialKind = "deck" | "reinforced" | "strut" | "cable" | "twinCable";
export type ToolKind = MaterialKind | "pin" | "gusset" | "delete";
export type GameMode = "draft" | "test";
export type Screen = "title" | "levels" | "builder" | "shop" | "result" | "gauntlet";
export type CartKind = "cart" | "keg" | "ram" | "scout";
export type TerrainKind = "slate" | "basalt" | "quarry" | "foundry" | "aqueduct" | "arch";

export interface Point {
  x: number;
  y: number;
}

export interface Joint extends Point {
  id: number;
  fixed: boolean;
  vx: number;
  vy: number;
  fracture: number;
  paid: number;
  gusset: boolean;
}

export interface Member {
  id: number;
  a: number;
  b: number;
  kind: MaterialKind;
  rest: number;
  cost: number;
  weight: number;
  stress: number;
  stressType: "tension" | "compression";
  snapped: boolean;
  damage: number;
}

export interface Sector {
  name: string;
  subtitle: string;
  budget: number;
  par: number;
  cart: CartKind;
  load: number;
  reward: number;
  span: number;
  world?: "Green Valley" | "Rugged Canyons" | "Industrial Frontier" | "Mountain Storms" | "Grand Engineering";
  difficulty?: 1 | 2 | 3 | 4 | 5;
  mechanic?: string;
  terrain?: TerrainKind;
  piers?: number[];
  anchorY?: [number, number];
  allowedPins?: Array<{ x: number; y: number }>;
  restrictedMaterials?: MaterialKind[];
  objective?: string;
  movingLoad?: boolean;
  wind?: number;
  hazard?: "rot" | "heat" | "shear" | "quarry";
}

export interface PersistentData {
  scrap: number;
  bestCosts: Record<string, number>;
  medals: Record<string, number>;
  upgrades: string[];
  repairs: number;
  muted: boolean;
  campaignUnlocked: number;
  gauntletUnlocked: boolean;
  gauntletBest: number;
  cumulativeSavings: number;
  riskEnabled: boolean;
  completedSectors: string[];
}

export interface Particle extends Point {
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
