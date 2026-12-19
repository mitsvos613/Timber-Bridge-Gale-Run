export interface BoardPort {
  submitScore(options: { leaderboardName: string; score: number; extraData?: Record<string, string> }): Promise<void> | void;
}

export interface ScoreAdapterOptions {
  enabled: boolean;
  leaderboardName: string;
  board?: BoardPort | (() => BoardPort | undefined);
  encrypt?: (score: number) => Promise<string>;
}

export class ScoreAdapter {
  constructor(private options: ScoreAdapterOptions) {}

  async submit(score: number): Promise<boolean> {
    const { enabled, leaderboardName, encrypt } = this.options;
    const boardOption = this.options.board;
    const board = typeof boardOption === "function" ? boardOption() : boardOption;
    if (!enabled || !board) return false;
    try {
      const extraData = encrypt ? { encryptedScore: await encrypt(score) } : undefined;
      await board.submitScore({ leaderboardName, score, extraData });
      return true;
    } catch (error) {
      console.warn("Leaderboard submission failed; the local best score remains saved.", error);
      return false;
    }
  }
}
