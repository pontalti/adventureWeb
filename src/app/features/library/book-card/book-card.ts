import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

import { Book } from '../../../core/models/book';
import { SavedGame } from '../../../core/storage/saved-games';

let nextId = 0;

/**
 * One book of the library. Presentational: it only reports the click,
 * the page decides what starting a quest means.
 */
@Component({
  imports: [DatePipe, MatButton, MatIcon, MatProgressSpinner, TitleCasePipe],
  selector: 'app-book-card',
  styleUrl: './book-card.scss',
  templateUrl: './book-card.html',
})
export class BookCard {
  readonly book = input.required<Book>();
  /** This card's quest is being started (shows a spinner). */
  readonly starting = input(false);
  /** Another quest is being started: block every card meanwhile. */
  readonly busy = input(false);
  /** A saved game of this book, if the player has one. */
  readonly savedGame = input<SavedGame>();

  readonly beginQuest = output();
  readonly continueQuest = output();

  protected readonly titleId = `book-card-title-${nextId++}`;
  protected readonly difficultyClass = computed(
    () => `badge--${this.book().difficulty.toLowerCase()}`,
  );
  protected readonly canStart = computed(() => this.book().playable && !this.busy());
  /** A saved game is only offered while the book can still be played. */
  protected readonly resumable = computed(() =>
    this.book().playable ? this.savedGame() : undefined,
  );
}
