import type { CartGame } from "../game/game";
import type { BoardPort } from "./score-adapter";

interface CrazyGamesSDK {
  init?: () => Promise<void> | void;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
  };
  ad?: {
    requestAd?: (type: "midgame" | "rewarded", callbacks: {
      adStarted?: () => void;
      adFinished?: () => void;
      adError?: (error: unknown) => void;
    }) => void;
  };
  leaderboards?: BoardPort;
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
    TIMBER_BRIDGE_SCORE_CONFIG?: {
      enabled: boolean;
      leaderboardName: string;
      encrypt?: (score: number) => Promise<string>;
    };
  }
}

export class CrazyGamesPlatform {
  private initialized = false;
  private loadingState?: boolean;
  private gameplayState?: boolean;

  get sdk(): CrazyGamesSDK | undefined {
    return window.CrazyGames?.SDK;
  }

  get adsAvailable(): boolean {
    return this.initialized && typeof this.sdk?.ad?.requestAd === "function";
  }

  initialize(): void {
    if (this.sdk) {
      void this.initializeSdk();
      return;
    }
    const embeddedOnCrazyGames =
      /(^|\.)crazygames\.com$/i.test(window.location.hostname) ||
      /(^|\.)crazygames\.com\//i.test(document.referrer);
    if (!embeddedOnCrazyGames) return;

    const script = document.createElement("script");
    script.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
    script.async = true;
    script.onload = () => { void this.initializeSdk(); };
    script.onerror = (error) => {
      console.warn("CrazyGames SDK could not load; continuing with local saves and no ads.", error);
    };
    document.head.append(script);
  }

  private async initializeSdk(): Promise<void> {
    let initialized = true;
    try {
      await this.sdk?.init?.();
    } catch (error) {
      initialized = false;
      console.warn("CrazyGames SDK initialization failed; continuing without platform services.", error);
    }
    this.initialized = initialized;
    if (!this.initialized) return;
    if (this.loadingState === false) {
      this.call(() => this.sdk?.game?.loadingStart?.());
      this.call(() => this.sdk?.game?.loadingStop?.());
    } else if (this.loadingState === true) {
      this.call(() => this.sdk?.game?.loadingStart?.());
    }
    if (this.gameplayState !== undefined) this.dispatchGameplay(this.gameplayState);
  }

  loading(started: boolean): void {
    this.loadingState = started;
    if (!this.initialized) return;
    this.call(started
      ? () => this.sdk?.game?.loadingStart?.()
      : () => this.sdk?.game?.loadingStop?.());
  }

  gameplay(active: boolean): void {
    this.gameplayState = active;
    if (!this.initialized) return;
    this.dispatchGameplay(active);
  }

  private dispatchGameplay(active: boolean): void {
    this.call(active
      ? () => this.sdk?.game?.gameplayStart?.()
      : () => this.sdk?.game?.gameplayStop?.());
  }

  happyTime(): void {
    this.call(() => this.sdk?.game?.happytime?.());
  }

  requestMidgame(game: CartGame): void {
    this.requestAd("midgame", game);
  }

  requestRewarded(game: CartGame, reward: () => void): void {
    this.requestAd("rewarded", game, reward);
  }

  private requestAd(type: "midgame" | "rewarded", game: CartGame, reward?: () => void): void {
    const request = this.sdk?.ad?.requestAd;
    if (!request) return;
    const wasTesting = game.mode === "test";
    game.pauseForAd(true);
    try {
      request.call(this.sdk?.ad, type, {
        adStarted: () => game.pauseForAd(true),
        adFinished: () => {
          game.pauseForAd(false, wasTesting);
          if (type === "rewarded") reward?.();
        },
        adError: (error) => {
          console.warn(`CrazyGames ${type} ad was not available.`, error);
          game.pauseForAd(false, wasTesting);
        },
      });
    } catch (error) {
      console.warn(`CrazyGames ${type} ad request failed.`, error);
      game.pauseForAd(false, wasTesting);
    }
  }

  private call(callback: (() => void) | undefined): void {
    if (!callback) return;
    try {
      callback();
    } catch (error) {
      console.warn("CrazyGames SDK hook failed; continuing without platform services.", error);
    }
  }
}
