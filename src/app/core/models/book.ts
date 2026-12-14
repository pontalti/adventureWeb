/** Mirrors the backend `BookResponse` (GET /api/books). */

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export const DIFFICULTIES: readonly Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

export interface Violation {
  rule: string;
  message: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  difficulty: Difficulty;
  /** Empty when the book has no description. */
  description: string;
  /** `null` when the book has no category. */
  category: string | null;
  tags: string[];
  /** Number of sections, shown as "chapters". */
  sectionCount: number;
  /** Time to read the whole book (computed by the backend). */
  estimatedMinutes: number;
  playable: boolean;
  violations: Violation[];
}

export interface BookFilter {
  search?: string;
  difficulty?: Difficulty | null;
  category?: string | null;
}

/** Optional data sent with an uploaded book file. */
export interface NewBookDetails {
  description?: string;
  category?: string;
  tags?: string[];
}
