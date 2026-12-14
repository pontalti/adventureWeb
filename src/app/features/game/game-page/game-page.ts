import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { GameApi } from '../../../core/api/game-api';
import { toApiProblem } from '../../../core/models/api-problem';
import { Game, GameOption } from '../../../core/models/game';
import { SavedGames } from '../../../core/storage/saved-games';
import { GameHeader } from '../game-header/game-header';
import { PauseDialog, PauseDialogData, PauseDialogResult } from '../pause-dialog/pause-dialog';

/**
 * Game screen (Objectives 2 and 3): reads the current section, lets the player choose,
 * shows the consequence of each choice and ends on an ending section or on death.
 *
 * All rules live in the backend: this page only displays the state it returns.
 */
@Component({
  imports: [GameHeader, MatButton, MatIcon, MatProgressBar, NgTemplateOutlet, RouterLink],
  selector: 'app-game-page',
  styleUrl: './game-page.scss',
  templateUrl: './game-page.html',
})
export class GamePage {
  private readonly gameApi = inject(GameApi);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly injector = inject(Injector);
  private readonly savedGames = inject(SavedGames);

  /** Bound from the `play/:gameId` route parameter. */
  readonly gameId = input.required<string>();

  protected readonly game = rxResource({
    params: () => this.gameId(),
    stream: ({ params }) => this.gameApi.get(params),
  });

  protected readonly choosing = signal(false);
  protected readonly restarting = signal(false);

  protected readonly problem = computed(() => {
    const error = this.game.error();
    return error ? toApiProblem(error) : null;
  });

  /** Section text split into paragraphs on blank lines. */
  protected readonly paragraphs = computed(() =>
    // hasValue() first: a resource in error throws on value()
    this.game.hasValue()
      ? this.game
          .value()
          .section.text.split(/\n\s*\n/)
          .map((paragraph) => paragraph.trim())
          .filter((paragraph) => paragraph !== '')
      : [],
  );

  /** The game is saved in the library. */
  protected readonly saved = computed(
    () => this.game.hasValue() && this.savedGames.isSaved(this.game.value().gameId),
  );

  private readonly chapterTitle = viewChild<ElementRef<HTMLElement>>('chapterTitle');

  constructor() {
    // Keep a saved game in sync with the server: updated on every new state,
    // dropped when the game is over or no longer exists.
    effect(() => {
      if (this.game.hasValue()) {
        const game = this.game.value();
        untracked(() => this.savedGames.sync(game));
      } else if (this.problem()?.status === 404) {
        const gameId = this.gameId();
        untracked(() => this.savedGames.remove(gameId));
      }
    });
  }

  protected save(game: Game): void {
    this.savedGames.save(game);
    this.snackBar.open('Progress saved. Continue anytime from the library.', 'OK', {
      duration: 4000,
    });
  }

  protected choose(game: Game, option: GameOption): void {
    if (this.choosing() || game.status !== 'IN_PROGRESS') {
      return;
    }
    this.choosing.set(true);
    this.gameApi
      .choose(game.gameId, option.index)
      .pipe(finalize(() => this.choosing.set(false)))
      .subscribe({
        next: (next) => {
          this.game.set(next);
          this.focusChapter();
        },
        error: (error: unknown) => {
          this.notify(error, 'Your choice could not be applied.');
          // The server holds the truth: resynchronise with it
          this.game.reload();
        },
      });
  }

  protected pause(game: Game): void {
    this.dialog
      .open<PauseDialog, PauseDialogData, PauseDialogResult>(PauseDialog, {
        data: { bookTitle: game.bookTitle, saved: this.saved() },
        autoFocus: 'last-tabbable',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result === 'save-and-quit') {
          this.savedGames.save(game);
        }
        if (result === 'quit' || result === 'save-and-quit') {
          void this.router.navigate(['/']);
        }
      });
  }

  /** Starts a new game of the same book. */
  protected playAgain(game: Game): void {
    if (this.restarting()) {
      return;
    }
    this.restarting.set(true);
    this.gameApi
      .start(game.bookId)
      .pipe(finalize(() => this.restarting.set(false)))
      .subscribe({
        next: (next) => void this.router.navigate(['/play', next.gameId]),
        error: (error: unknown) => this.notify(error, 'A new adventure could not be started.'),
      });
  }

  /** Moves focus (and screen readers) to the new chapter after each choice. */
  private focusChapter(): void {
    afterNextRender(() => this.chapterTitle()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private notify(error: unknown, fallback: string): void {
    this.snackBar.open(toApiProblem(error).detail ?? fallback, 'Dismiss', { duration: 6000 });
  }
}
