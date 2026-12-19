import type { PersistentData } from "./model";
import { SECTORS } from "./sectors";

const STORAGE_KEY = "timber-bridge-gale-run-v2";
const LEGACY_STORAGE_KEY = "timber-bridge-gale-run-v1";

const freshData = (): PersistentData => ({
  scrap: 90,
  bestCosts: {},
  medals: {},
  upgrades: [],
  repairs: 0,
  muted: false,
  campaignUnlocked: 0,
  gauntletUnlocked: false,
  gauntletBest: 0,
  cumulativeSavings: 0,
  riskEnabled: false,
  completedSectors: [],
});

export class SaveStore {
  data: PersistentData;

  constructor() {
    this.data = this.load();
  }

  private load(): PersistentData {
    try {
      let saved = localStorage.getItem(STORAGE_KEY);
      const migrated = !saved;
      if (!saved) {
        saved = localStorage.getItem(LEGACY_STORAGE_KEY);
      }
      if (!saved) return freshData();
      const parsed = JSON.parse(saved) as Partial<PersistentData>;
      const data = { ...freshData(), ...parsed };
      data.completedSectors = Array.isArray(data.completedSectors) ? data.completedSectors : [];
      data.campaignUnlocked = Math.max(0, Math.min(SECTORS.length - 1, Number(data.campaignUnlocked) || 0));
      data.gauntletUnlocked = Boolean(data.gauntletUnlocked && data.completedSectors.includes(`sector-${SECTORS.length - 1}`));
      data.cumulativeSavings = SECTORS.reduce((total, sector, index) => {
        const best = data.bestCosts[`sector-${index}`];
        return total + (typeof best === "number" ? Math.max(0, sector.budget - best) : 0);
      }, 0);
      if (migrated && saved) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
      return data;
    } catch (error) {
      console.warn("Save data could not be read; using a fresh local profile.", error);
      return freshData();
    }
  }

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (error) {
      console.warn("Save data could not be written; progress will last for this session.", error);
    }
  }
}
