import { Component, computed, input, output } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';

import { GameStatus, INITIAL_HEALTH } from '../../../core/models/game';

/** Low health threshold: the meter turns red. */
const LOW_HEALTH = 3;

/**
 * Game header: leave the game, current book, player's health, save and pause.
 */
@Component({
  imports: [MatButton, MatIcon, MatIconButton, MatProgressBar, MatTooltip, RouterLink],
  selector: 'app-game-header',
  styleUrl: './game-header.scss',
  templateUrl: './game-header.html',
})
export class GameHeader {
  readonly bookTitle = input.required<string>();
  readonly health = input.required<number>();
  readonly status = input.required<GameStatus>();
  /** The game is saved in the library (and kept in sync from then on). */
  readonly saved = input(false);

  readonly pauseRequested = output();
  readonly saveRequested = output();

  /** Health can grow beyond the initial points: the scale follows it. */
  protected readonly maxHealth = computed(() => Math.max(INITIAL_HEALTH, this.health()));
  protected readonly healthPercent = computed(() => (this.health() / this.maxHealth()) * 100);
  protected readonly lowHealth = computed(() => this.health() <= LOW_HEALTH);
  protected readonly inProgress = computed(() => this.status() === 'IN_PROGRESS');
}
