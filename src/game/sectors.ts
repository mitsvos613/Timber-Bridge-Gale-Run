import type { MaterialKind, Sector } from "./model.ts";

export const SECTORS: Sector[] = [
  { name: "First Span", subtitle: "Two banks. One honest plank.", world: "Green Valley", difficulty: 1, mechanic: "Basic deck", budget: 420, par: 260, cart: "cart", load: 1, reward: 18, span: 300, terrain: "slate" },
  { name: "Ratchet Hollow", subtitle: "A long reach wants a little triangulation.", world: "Green Valley", difficulty: 1, mechanic: "Triangular bracing", budget: 620, par: 390, cart: "scout", load: 0.9, reward: 22, span: 360, terrain: "basalt" },
  { name: "Keg Run", subtitle: "Powder is heavy. The driver is not patient.", world: "Green Valley", difficulty: 1, mechanic: "Joint loads", budget: 670, par: 430, cart: "keg", load: 1.45, reward: 25, span: 320, terrain: "quarry" },
  { name: "Timber Trestle", subtitle: "Tall supports turn a small gap into a lesson.", world: "Green Valley", difficulty: 2, mechanic: "Trestle pier", budget: 760, par: 500, cart: "cart", load: 1.15, reward: 30, span: 350, piers: [0.5], terrain: "slate" },
  { name: "Willow Crossing", subtitle: "Keep the center calm and let the banks do less work.", world: "Green Valley", difficulty: 2, mechanic: "Balanced truss", budget: 820, par: 540, cart: "scout", load: 1.2, reward: 32, span: 375, terrain: "aqueduct" },
  { name: "Rot-Plank Gap", subtitle: "Sound timber is dearer than a second try.", world: "Green Valley", difficulty: 2, mechanic: "Weak timber", budget: 730, par: 460, cart: "cart", load: 1.1, reward: 28, span: 345, hazard: "rot", terrain: "slate" },
  { name: "Mill Weir", subtitle: "A narrow pier splits the river's strongest current.", world: "Green Valley", difficulty: 2, mechanic: "Offset pier", budget: 850, par: 560, cart: "keg", load: 1.35, reward: 34, span: 390, piers: [0.42], terrain: "aqueduct" },
  { name: "Two Oak Gates", subtitle: "Build past the gateposts, not only between them.", world: "Green Valley", difficulty: 2, mechanic: "Gusset reinforcement", budget: 900, par: 590, cart: "cart", load: 1.3, reward: 36, span: 400, piers: [0.28, 0.72], terrain: "slate" },
  { name: "Scout's Way", subtitle: "A light, quick load exposes weak joints.", world: "Green Valley", difficulty: 2, mechanic: "Light cargo", budget: 780, par: 510, cart: "scout", load: 0.95, reward: 31, span: 365, terrain: "basalt" },
  { name: "Valley Crown", subtitle: "Your first true span must carry the whole convoy.", world: "Green Valley", difficulty: 3, mechanic: "Graduation test", budget: 980, par: 640, cart: "keg", load: 1.55, reward: 40, span: 420, piers: [0.5], terrain: "arch" },
  { name: "Iron Convoy", subtitle: "Make room for a siege ram.", world: "Rugged Canyons", difficulty: 2, mechanic: "Heavy cargo", budget: 900, par: 600, cart: "ram", load: 1.8, reward: 34, span: 360, terrain: "foundry" },
  { name: "Thermal Chimney", subtitle: "Hot stone takes the temper from iron.", world: "Rugged Canyons", difficulty: 3, mechanic: "Heat-weakened cables", budget: 890, par: 590, cart: "keg", load: 1.55, reward: 36, span: 340, hazard: "heat", terrain: "foundry" },
  { name: "Shear Gorge", subtitle: "Offset banks punish lazy geometry.", world: "Rugged Canyons", difficulty: 3, mechanic: "Offset banks", budget: 990, par: 650, cart: "ram", load: 1.75, reward: 42, span: 385, bankHeights: [16, 0], hazard: "shear", terrain: "basalt" },
  { name: "Basalt Belt", subtitle: "Steep walls demand long compression members.", world: "Rugged Canyons", difficulty: 3, mechanic: "Long steel", budget: 1080, par: 710, cart: "cart", load: 1.65, reward: 44, span: 405, terrain: "basalt" },
  { name: "Twin-Pier Basin", subtitle: "Stone piers divide the basin into measured bays.", world: "Rugged Canyons", difficulty: 3, mechanic: "Two piers", budget: 1060, par: 700, cart: "scout", load: 1.25, reward: 48, span: 410, piers: [0.34, 0.67], terrain: "slate" },
  { name: "Shattered Aqueduct", subtitle: "A broken watercourse leaves no easy middle footing.", world: "Rugged Canyons", difficulty: 3, mechanic: "Uneven supports", budget: 1190, par: 790, cart: "keg", load: 1.8, reward: 54, span: 435, hazard: "shear", terrain: "aqueduct" },
  { name: "Red Quartz Divide", subtitle: "A broad opening rewards a high, rigid crown.", world: "Rugged Canyons", difficulty: 3, mechanic: "Compression arches", budget: 1240, par: 820, cart: "ram", load: 2.05, reward: 56, span: 440, hazard: "quarry", terrain: "quarry" },
  { name: "Crownbridge Gale", subtitle: "The crown's last convoy needs a sound span.", world: "Rugged Canyons", difficulty: 4, mechanic: "Strong wind", budget: 1200, par: 780, cart: "ram", load: 2, reward: 55, span: 400, terrain: "arch" },
  { name: "Knife Edge", subtitle: "The deck has just enough room for a careful truss.", world: "Rugged Canyons", difficulty: 4, mechanic: "Narrow deck", budget: 1270, par: 840, cart: "scout", load: 1.6, reward: 58, span: 450, piers: [0.5], hazard: "rot", terrain: "basalt" },
  { name: "Canyon Finals", subtitle: "Steel, timber and judgment meet one steep gulf.", world: "Rugged Canyons", difficulty: 4, mechanic: "Mixed materials", budget: 1320, par: 870, cart: "ram", load: 2.2, reward: 60, span: 460, piers: [0.32, 0.68], terrain: "foundry" },
  { name: "Foundry Lift", subtitle: "Raise the deck before the ram enters the works.", world: "Industrial Frontier", difficulty: 3, mechanic: "Elevated deck", budget: 1180, par: 780, cart: "keg", load: 1.7, reward: 50, span: 390, hazard: "heat", terrain: "foundry" },
  { name: "Ironworks Span", subtitle: "Heavy rivets must hold a heavier cargo.", world: "Industrial Frontier", difficulty: 3, mechanic: "Reinforced deck", budget: 1260, par: 830, cart: "ram", load: 2.05, reward: 56, span: 420, terrain: "foundry" },
  { name: "Foundry Viaduct", subtitle: "Hot rivets, a high deck, and a ram in a hurry.", world: "Industrial Frontier", difficulty: 4, mechanic: "Heat and piers", budget: 1320, par: 900, cart: "ram", load: 2.15, reward: 62, span: 445, hazard: "heat", piers: [0.5], terrain: "foundry" },
  { name: "Quarry Tram", subtitle: "A loaded tram needs a stiff lower chord.", world: "Industrial Frontier", difficulty: 3, mechanic: "Heavy tram", budget: 1280, par: 850, cart: "keg", load: 2.1, reward: 58, span: 430, hazard: "quarry", terrain: "quarry" },
  { name: "Cableworks", subtitle: "Use cable where tension is free and steel where it is not.", world: "Industrial Frontier", difficulty: 4, mechanic: "Suspension cables", budget: 1360, par: 920, cart: "cart", load: 1.9, reward: 64, span: 455, piers: [0.25, 0.75], terrain: "aqueduct" },
  { name: "Rivet Row", subtitle: "Many joints share the same bad habit: too much stress.", world: "Industrial Frontier", difficulty: 4, mechanic: "Gusset network", budget: 1400, par: 940, cart: "ram", load: 2.25, reward: 66, span: 460, hazard: "shear", terrain: "foundry" },
  { name: "Slag Channel", subtitle: "Keep the cargo clear of the burning lower yard.", world: "Industrial Frontier", difficulty: 4, mechanic: "High-water clearance", budget: 1450, par: 980, cart: "keg", load: 2.2, reward: 68, span: 468, hazard: "heat", piers: [0.34, 0.66], terrain: "foundry" },
  { name: "Twin Gantries", subtitle: "Two strong towers can support one flexible deck.", world: "Industrial Frontier", difficulty: 4, mechanic: "Twin towers", budget: 1480, par: 1010, cart: "ram", load: 2.35, reward: 70, span: 470, piers: [0.28, 0.72], terrain: "arch" },
  { name: "Freight Junction", subtitle: "Route the load over more than one supporting bay.", world: "Industrial Frontier", difficulty: 4, mechanic: "Long multi-bay", budget: 1520, par: 1040, cart: "ram", load: 2.4, reward: 72, span: 475, piers: [0.22, 0.5, 0.78], terrain: "quarry" },
  { name: "Smelter Crown", subtitle: "The foundry sends a final, overloaded shipment.", world: "Industrial Frontier", difficulty: 5, mechanic: "Combined stresses", budget: 1600, par: 1100, cart: "ram", load: 2.55, reward: 78, span: 480, hazard: "heat", piers: [0.3, 0.7], terrain: "foundry" },
  { name: "Storm Approach", subtitle: "Crosswinds arrive as soon as the deck goes up.", world: "Mountain Storms", difficulty: 3, mechanic: "Crosswind", budget: 1180, par: 790, cart: "scout", load: 1.45, reward: 52, span: 410, terrain: "basalt" },
  { name: "Glacier Foot", subtitle: "Short piers and long tension lines share the river.", world: "Mountain Storms", difficulty: 3, mechanic: "Cold cable", budget: 1320, par: 880, cart: "cart", load: 1.75, reward: 58, span: 430, piers: [0.38, 0.62], terrain: "aqueduct" },
  { name: "Avalanche Gap", subtitle: "Build low while keeping the deck clear of debris.", world: "Mountain Storms", difficulty: 4, mechanic: "Low clearance", budget: 1380, par: 930, cart: "keg", load: 2, reward: 64, span: 450, hazard: "shear", terrain: "quarry" },
  { name: "Windbreak", subtitle: "Brace against a load that changes sideways.", world: "Mountain Storms", difficulty: 4, mechanic: "Side loads", budget: 1420, par: 960, cart: "ram", load: 2.15, reward: 66, span: 455, piers: [0.28, 0.72], terrain: "basalt" },
  { name: "Cloud Shelf", subtitle: "Uneven banks leave only the middle for support.", world: "Mountain Storms", difficulty: 4, mechanic: "Offset support", budget: 1460, par: 990, cart: "scout", load: 1.85, reward: 68, span: 465, bankHeights: [0, -14], hazard: "rot", piers: [0.5], terrain: "slate" },
  { name: "Thunder Bridge", subtitle: "A violent storm tests every compression chord.", world: "Mountain Storms", difficulty: 4, mechanic: "Storm gust", budget: 1520, par: 1030, cart: "ram", load: 2.3, reward: 72, span: 470, hazard: "shear", terrain: "arch" },
  { name: "Snowline Truss", subtitle: "Keep weight low above a deep and narrow notch.", world: "Mountain Storms", difficulty: 4, mechanic: "Light structure", budget: 1550, par: 1050, cart: "keg", load: 2.05, reward: 74, span: 475, piers: [0.33, 0.67], terrain: "slate" },
  { name: "Rime Arch", subtitle: "Combine a cold arch with hanging tension members.", world: "Mountain Storms", difficulty: 5, mechanic: "Arch and cables", budget: 1620, par: 1120, cart: "ram", load: 2.45, reward: 80, span: 480, hazard: "quarry", terrain: "arch" },
  { name: "Summit Relay", subtitle: "One moving load must cross a long exposed deck.", world: "Mountain Storms", difficulty: 5, mechanic: "Moving load", budget: 1680, par: 1160, cart: "ram", load: 2.55, reward: 84, span: 485, piers: [0.25, 0.5, 0.75], terrain: "basalt" },
  { name: "Gale King's Bridge", subtitle: "Endure the strongest mountain wind in the campaign.", world: "Mountain Storms", difficulty: 5, mechanic: "Maximum wind", budget: 1750, par: 1200, cart: "ram", load: 2.65, reward: 88, span: 490, hazard: "shear", piers: [0.3, 0.7], terrain: "basalt" },
  { name: "Grand Entrance", subtitle: "Three bays introduce the final engineering trials.", world: "Grand Engineering", difficulty: 4, mechanic: "Three bays", budget: 1600, par: 1100, cart: "cart", load: 2.15, reward: 78, span: 470, piers: [0.25, 0.5, 0.75], terrain: "arch" },
  { name: "Meridian Span", subtitle: "A balanced deck must carry a very heavy ram.", world: "Grand Engineering", difficulty: 4, mechanic: "Balanced load", budget: 1680, par: 1160, cart: "ram", load: 2.6, reward: 82, span: 475, piers: [0.34, 0.66], terrain: "aqueduct" },
  { name: "Crown Suspension", subtitle: "Towers, cables and a stiff deck share the burden.", world: "Grand Engineering", difficulty: 5, mechanic: "Suspension bridge", budget: 1720, par: 1180, cart: "keg", load: 2.5, reward: 86, span: 480, piers: [0.22, 0.78], terrain: "arch" },
  { name: "The Long Foundry", subtitle: "Heat, length and cargo combine into one stern test.", world: "Grand Engineering", difficulty: 5, mechanic: "Heat and length", budget: 1780, par: 1220, cart: "ram", load: 2.7, reward: 90, span: 485, hazard: "heat", piers: [0.28, 0.72], terrain: "foundry" },
  { name: "Quarry Royal", subtitle: "Four support points turn fractured stone into an asset.", world: "Grand Engineering", difficulty: 5, mechanic: "Four supports", budget: 1820, par: 1260, cart: "ram", load: 2.75, reward: 92, span: 490, hazard: "quarry", piers: [0.2, 0.4, 0.6, 0.8], terrain: "quarry" },
  { name: "Twin Crownway", subtitle: "A broad upper crown controls a flexible lower deck.", world: "Grand Engineering", difficulty: 5, mechanic: "Double truss", budget: 1880, par: 1300, cart: "keg", load: 2.65, reward: 96, span: 495, piers: [0.25, 0.75], terrain: "arch" },
  { name: "Engineer's Gorge", subtitle: "No single material can solve every force in this span.", world: "Grand Engineering", difficulty: 5, mechanic: "Mixed-material test", budget: 1920, par: 1340, cart: "ram", load: 2.85, reward: 100, span: 500, hazard: "shear", piers: [0.32, 0.68], terrain: "basalt" },
  { name: "Grand Archway", subtitle: "One last arch must carry the crown's heaviest convoy.", world: "Grand Engineering", difficulty: 5, mechanic: "Grand arch", budget: 1480, par: 1010, cart: "ram", load: 2.45, reward: 75, span: 465, hazard: "quarry", terrain: "arch" },
  { name: "Imperial Crossing", subtitle: "Every prior mechanic is waiting inside this last gulf.", world: "Grand Engineering", difficulty: 5, mechanic: "Combined finale", budget: 2050, par: 1420, cart: "ram", load: 3, reward: 110, span: 505, hazard: "shear", piers: [0.22, 0.44, 0.66, 0.78], terrain: "foundry" },
  { name: "The Galeworks Crown", subtitle: "Build a bridge worthy of the final engineering medal.", world: "Grand Engineering", difficulty: 5, mechanic: "Campaign final", budget: 2200, par: 1520, cart: "ram", load: 3.2, reward: 125, span: 510, hazard: "quarry", piers: [0.18, 0.36, 0.64, 0.82], terrain: "arch" },
];

const terrainProfiles: NonNullable<Sector["profile"]>[] = [
  "river-gorge",
  "v-canyon",
  "terraces",
  "island-pier",
  "overhead",
  "inverted-arch",
  "suspension",
  "waterfall",
  "forest-ridge",
  "rock-reef",
];

const convoyManifests: Record<number, NonNullable<Sector["manifest"]>> = {
  4: [{ cart: "scout", load: 0.8 }, { cart: "cart", load: 1.05 }],
  9: [{ cart: "cart", load: 1.05 }, { cart: "keg", load: 1.5 }],
  14: [{ cart: "scout", load: 0.9 }, { cart: "ram", load: 1.6 }],
  19: [{ cart: "cart", load: 1.1 }, { cart: "ram", load: 1.9 }],
  24: [{ cart: "scout", load: 0.9 }, { cart: "cart", load: 1.3 }, { cart: "ram", load: 1.8 }],
  29: [{ cart: "keg", load: 1.6 }, { cart: "ram", load: 2.2 }],
  34: [{ cart: "scout", load: 1.05 }, { cart: "cart", load: 1.55 }, { cart: "ram", load: 2.15 }],
  39: [{ cart: "cart", load: 1.4 }, { cart: "ram", load: 2.4 }],
  44: [{ cart: "keg", load: 1.8 }, { cart: "ram", load: 2.55 }],
  49: [{ cart: "scout", load: 1.2 }, { cart: "cart", load: 1.9 }, { cart: "ram", load: 2.8 }],
};

SECTORS.forEach((sector, index) => {
  const profileIndex = index % terrainProfiles.length;
  sector.profile = terrainProfiles[profileIndex];
  if (profileIndex === 3 && !sector.piers) sector.piers = [0.5];
  if (profileIndex === 9 && !sector.piers) sector.piers = [0.42, 0.58];
  if (profileIndex === 4) sector.clearanceY = -96 - (Math.floor(index / 10) % 2) * 12;
  if (profileIndex === 5) sector.anchorPockets = [{ fraction: 0.22, offsetY: -92 }, { fraction: 0.78, offsetY: -92 }];
  if (profileIndex === 6) sector.anchorPockets = [{ fraction: 0.16, offsetY: -112 }, { fraction: 0.84, offsetY: -112 }];
  const manifest = convoyManifests[index];
  if (manifest) {
    sector.manifest = manifest;
    sector.cart = manifest[0]!.cart;
    sector.load = manifest[0]!.load;
  }
});

export interface MaterialSpec {
  label: string;
  costPer100: number;
  weightPerUnit: number;
  tensionLimit: number;
  compressionLimit: number;
  bendingLimit: number;
  damageMultiplier: number;
  maxLength: number;
  spring: number;
  bendingStiffness?: number;
  deck: boolean;
  vehicleSurface: boolean;
}

export const MATERIALS: Record<MaterialKind, MaterialSpec> = {
  road: { label: "Road block", costPer100: 40, weightPerUnit: 0.18, tensionLimit: 130, compressionLimit: 100, bendingLimit: 60, damageMultiplier: 1, maxLength: 82, spring: 9, bendingStiffness: 24, deck: true, vehicleSurface: true },
  deck: { label: "Timber beam", costPer100: 22, weightPerUnit: 0.09, tensionLimit: 72, compressionLimit: 52, bendingLimit: 52, damageMultiplier: 1, maxLength: 112, spring: 3, deck: true, vehicleSurface: false },
  reinforced: { label: "Reinforced oak", costPer100: 52, weightPerUnit: 0.19, tensionLimit: 165, compressionLimit: 158, bendingLimit: 158, damageMultiplier: 1, maxLength: 126, spring: 7.2, deck: true, vehicleSurface: false },
  strut: { label: "Steel strut", costPer100: 42, weightPerUnit: 0.14, tensionLimit: 140, compressionLimit: 260, bendingLimit: 140, damageMultiplier: 1, maxLength: 172, spring: 6, deck: false, vehicleSurface: false },
  cable: { label: "Tension cable", costPer100: 20, weightPerUnit: 0.055, tensionLimit: 165, compressionLimit: 0, bendingLimit: 165, damageMultiplier: 1, maxLength: 260, spring: 4.2, deck: false, vehicleSurface: false },
  twinCable: { label: "Twin-strand rope", costPer100: 38, weightPerUnit: 0.1, tensionLimit: 230, compressionLimit: 0, bendingLimit: 230, damageMultiplier: 1, maxLength: 310, spring: 5.6, deck: false, vehicleSurface: false },
};

export const PIN_COST = 50;
export const GUSSET_COST = 40;

export const UPGRADE_COSTS = {
  economy: 70,
  cable: 95,
  stress: 120,
  repair: 42,
} as const;
