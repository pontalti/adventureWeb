import { TitleCasePipe, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatChipListbox, MatChipListboxChange, MatChipOption } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField, MatPrefix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize, map } from 'rxjs';

import { BookApi } from '../../../core/api/book-api';
import { GameApi } from '../../../core/api/game-api';
import { toApiProblem } from '../../../core/models/api-problem';
import { Book, DIFFICULTIES, Difficulty } from '../../../core/models/book';
import { SavedGame, SavedGames } from '../../../core/storage/saved-games';
import { AddBookDialog, AddBookDialogData } from '../add-book-dialog/add-book-dialog';
import { BookCard } from '../book-card/book-card';

/** Wait for the user to stop typing before searching. */
export const SEARCH_DEBOUNCE_MS = 300;

function isDifficulty(value: unknown): value is Difficulty {
  return DIFFICULTIES.includes(value as Difficulty);
}

/**
 * Home page (Objective 1): presents the game and lists the books, with search and
 * category and difficulty filters. Invalid books are listed too, with the reasons they
 * cannot be played.
 */
@Component({
  imports: [
    BookCard,
    MatButton,
    MatChipListbox,
    MatChipOption,
    MatFormField,
    MatIcon,
    MatInput,
    MatPrefix,
    MatProgressBar,
    TitleCasePipe,
  ],
  selector: 'app-library-page',
  styleUrl: './library-page.scss',
  templateUrl: './library-page.html',
})
export class LibraryPage {
  private readonly bookApi = inject(BookApi);
  private readonly gameApi = inject(GameApi);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  protected readonly savedGames = inject(SavedGames);

  /**
   * The page is prerendered at build time, when the API is not running:
   * books are only fetched in the browser.
   */
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly difficulties = DIFFICULTIES;
  protected readonly searchText = signal('');
  protected readonly difficulty = signal<Difficulty | null>(null);
  protected readonly category = signal<string | null>(null);
  protected readonly startingBookId = signal<string | null>(null);

  private readonly search = toSignal(
    toObservable(this.searchText).pipe(
      debounceTime(SEARCH_DEBOUNCE_MS),
      map((text) => text.trim()),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  /** Every book, for the counter in the hero. */
  protected readonly catalog = rxResource({
    params: () => (this.isBrowser ? {} : undefined),
    stream: () => this.bookApi.list(),
  });

  /** Categories of the whole catalog, offered as filters. */
  protected readonly categories = computed(() => {
    const books = this.catalog.hasValue() ? this.catalog.value() : [];
    return [...new Set(books.map((book) => book.category).filter((c) => c !== null))].sort();
  });

  /** Books matching the current search and filters. */
  protected readonly books = rxResource({
    params: () =>
      this.isBrowser
        ? { search: this.search(), difficulty: this.difficulty(), category: this.category() }
        : undefined,
    stream: ({ params }) => this.bookApi.list(params),
  });

  protected readonly problem = computed(() => {
    const error = this.books.error();
    return error ? toApiProblem(error) : null;
  });

  protected readonly filtered = computed(
    () => this.search() !== '' || this.difficulty() !== null || this.category() !== null,
  );

  protected onSearch(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  protected onDifficultyChange(event: MatChipListboxChange): void {
    const value: unknown = event.value;
    this.difficulty.set(isDifficulty(value) ? value : null);
  }

  protected onCategoryChange(event: MatChipListboxChange): void {
    const value: unknown = event.value;
    this.category.set(typeof value === 'string' ? value : null);
  }

  protected clearFilters(): void {
    this.searchText.set('');
    this.difficulty.set(null);
    this.category.set(null);
  }

  protected reload(): void {
    this.books.reload();
    this.catalog.reload();
  }

  /** Objective 5: upload a book, then refresh the library. */
  protected addBook(): void {
    this.dialog
      .open<AddBookDialog, AddBookDialogData, Book>(AddBookDialog, {
        data: { categories: this.categories() },
        width: '560px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe((book) => {
        if (!book) {
          return;
        }
        this.reload();
        const problems = book.violations.length;
        this.snackBar.open(
          book.playable
            ? `"${book.title}" was added to the library.`
            : `"${book.title}" was added, but it cannot be played (${problems} ${problems === 1 ? 'problem' : 'problems'}).`,
          'OK',
          { duration: 6000 },
        );
      });
  }

  protected continueQuest(saved: SavedGame): void {
    void this.router.navigate(['/play', saved.gameId]);
  }

  protected startQuest(book: Book): void {
    if (!book.playable || this.startingBookId() !== null) {
      return;
    }
    this.startingBookId.set(book.id);
    this.gameApi
      .start(book.id)
      .pipe(finalize(() => this.startingBookId.set(null)))
      .subscribe({
        next: (game) => void this.router.navigate(['/play', game.gameId]),
        error: (error: unknown) => {
          const problem = toApiProblem(error);
          this.snackBar.open(problem.detail ?? 'The adventure could not be started.', 'Dismiss', {
            duration: 6000,
          });
        },
      });
  }
}
