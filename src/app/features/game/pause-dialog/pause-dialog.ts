import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';

export interface PauseDialogData {
  bookTitle: string;
  /** Already saved: quitting loses nothing. */
  saved: boolean;
}

/** What the player decided while paused. */
export type PauseDialogResult = 'resume' | 'quit' | 'save-and-quit';

/**
 * The game is paused while this dialog is open. If the game is not saved yet,
 * the player can save it on the way out.
 */
@Component({
  imports: [MatButton, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle],
  selector: 'app-pause-dialog',
  template: `
    <h2 mat-dialog-title>Game paused</h2>
    <mat-dialog-content>
      <p>
        Your adventure in <strong>{{ data.bookTitle }}</strong> is on hold.
        @if (data.saved) {
          Your progress is saved: you can continue it later from the library.
        } @else {
          Save it to continue later from the library.
        }
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (data.saved) {
        <button matButton type="button" [mat-dialog-close]="quit">Quit to library</button>
      } @else {
        <button matButton type="button" [mat-dialog-close]="quit">Quit without saving</button>
        <button matButton="outlined" type="button" [mat-dialog-close]="saveAndQuit">
          Save &amp; quit
        </button>
      }
      <button matButton="filled" type="button" class="begin-quest" [mat-dialog-close]="resume">
        Resume
      </button>
    </mat-dialog-actions>
  `,
})
export class PauseDialog {
  protected readonly data = inject<PauseDialogData>(MAT_DIALOG_DATA);
  protected readonly resume: PauseDialogResult = 'resume';
  protected readonly quit: PauseDialogResult = 'quit';
  protected readonly saveAndQuit: PauseDialogResult = 'save-and-quit';
}
