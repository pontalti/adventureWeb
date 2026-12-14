/** Mirrors the backend `GameResponse` (/api/games). */

export type GameStatus = 'IN_PROGRESS' | 'COMPLETED' | 'DEAD';

/** Health a player starts with (backend `Health.INITIAL_POINTS`). */
export const INITIAL_HEALTH = 10;

export type SectionType = 'BEGIN' | 'NODE' | 'END';

export type ConsequenceType = 'LOSE_HEALTH' | 'GAIN_HEALTH';

/** Consequences stay hidden until chosen: an option only exposes its index and text. */
export interface GameOption {
  /** Zero-based index to send back when choosing. */
  index: number;
  description: string;
}

export interface Section {
  id: number;
  text: string;
  type: SectionType;
  options: GameOption[];
}

export interface Consequence {
  type: ConsequenceType;
  value: number;
  text: string;
}

export interface Game {
  gameId: string;
  bookId: string;
  bookTitle: string;
  health: number;
  status: GameStatus;
  section: Section;
  /** Consequence of the last choice, `null` when it had none. */
  lastConsequence: Consequence | null;
  /** Ids of the visited sections, in order. */
  path: number[];
}
