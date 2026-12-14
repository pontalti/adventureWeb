import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, Service, computed, inject, signal } from '@angular/core';

import { Game } from '../models/game';

/** What the library needs to offer "Continue" without calling the API. */
export interface SavedGame {
  gameId: string;
  bookId: string;
  bookTitle: string;
  chapter: number;
  health: number;
  /** ISO-8601 */
  savedAt: string;
}

const STORAGE_KEY = 'adventure.saved-games';

/**
 * Games the player saved, one per book, kept in this browser.
 *
 * The game itself lives on the server (stored after every choice); this only
 * remembers which games belong to this player, since there are no user accounts.
 * Once a game is saved it stays in sync with every choice, and it is dropped
 * when the game ends or no longer exists on the server.
 */
@Service()
export class SavedGames {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly byBook = signal<Record<string, SavedGame>>(this.read());

  readonly all = computed(() => Object.values(this.byBook()));

  forBook(bookId: string): SavedGame | undefined {
    return this.byBook()[bookId];
  }

  isSaved(gameId: string): boolean {
    return this.all().some((saved) => saved.gameId === gameId);
  }

  /** Saves a game, replacing any other saved game of the same book. */
  save(game: Game): void {
    this.update((saves) => ({
      ...saves,
      [game.bookId]: {
        gameId: game.gameId,
        bookId: game.bookId,
        bookTitle: game.bookTitle,
        chapter: game.path.length,
        health: game.health,
        savedAt: new Date().toISOString(),
      },
    }));
  }

  /** Keeps an already saved game in sync with its latest state; drops it once it is over. */
  sync(game: Game): void {
    if (!this.isSaved(game.gameId)) {
      return;
    }
    if (game.status === 'IN_PROGRESS') {
      this.save(game);
    } else {
      this.remove(game.gameId);
    }
  }

  remove(gameId: string): void {
    this.update((saves) =>
      Object.fromEntries(Object.entries(saves).filter(([, saved]) => saved.gameId !== gameId)),
    );
  }

  private update(change: (saves: Record<string, SavedGame>) => Record<string, SavedGame>): void {
    this.byBook.update(change);
    this.write(this.byBook());
  }

  private read(): Record<string, SavedGame> {
    if (!this.isBrowser) {
      return {};
    }
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? (JSON.parse(stored) as Record<string, SavedGame>) : {};
    } catch {
      // Storage disabled or corrupted: start empty rather than break the page
      return {};
    }
  }

  private write(saves: Record<string, SavedGame>): void {
    if (!this.isBrowser) {
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
    } catch {
      // Storage full or disabled: the save still lasts for this session
    }
  }
}
