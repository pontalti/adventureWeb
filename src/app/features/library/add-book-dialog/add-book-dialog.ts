import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatAutocomplete, MatAutocompleteTrigger, MatOption } from '@angular/material/autocomplete';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { finalize } from 'rxjs';

import { BookApi } from '../../../core/api/book-api';
import { ApiProblem, toApiProblem } from '../../../core/models/api-problem';
import { Book } from '../../../core/models/book';

export interface AddBookDialogData {
  /** Existing categories, suggested while typing. */
  categories: string[];
}

/** Same limit as the backend (spring.servlet.multipart.max-file-size). */
export const MAX_BOOK_FILE_BYTES = 1024 * 1024;

/**
 * Objective 5: uploads a book file, in the same format as the provided books, with
 * optional description, category and tags. Closes with the added book.
 */
@Component({
  imports: [
    MatAutocomplete,
    MatAutocompleteTrigger,
    MatButton,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
    MatFormField,
    MatHint,
    MatIcon,
    MatInput,
    MatLabel,
    MatOption,
    MatProgressBar,
    ReactiveFormsModule,
  ],
  selector: 'app-add-book-dialog',
  styleUrl: './add-book-dialog.scss',
  templateUrl: './add-book-dialog.html',
})
export class AddBookDialog {
  private readonly bookApi = inject(BookApi);
  private readonly dialogRef = inject<MatDialogRef<AddBookDialog, Book>>(MatDialogRef);
  protected readonly data = inject<AddBookDialogData>(MAT_DIALOG_DATA);

  protected readonly form = inject(NonNullableFormBuilder).group({
    category: '',
    tags: '',
    description: '',
  });

  private readonly categoryText = toSignal(this.form.controls.category.valueChanges, {
    initialValue: '',
  });

  /** Existing categories matching what is typed. */
  protected readonly suggestions = computed(() => {
    const text = this.categoryText().trim().toLowerCase();
    return this.data.categories.filter((category) => category.toLowerCase().includes(text));
  });

  protected readonly file = signal<File | null>(null);
  protected readonly fileError = signal<string | null>(null);
  protected readonly problem = signal<ApiProblem | null>(null);
  protected readonly uploading = signal(false);

  protected onFileSelected(event: Event): void {
    const selected = (event.target as HTMLInputElement).files?.item(0) ?? null;
    this.problem.set(null);
    this.file.set(selected);
    this.fileError.set(
      selected && selected.size > MAX_BOOK_FILE_BYTES ? 'The file is larger than 1 MB.' : null,
    );
  }

  protected submit(): void {
    const file = this.file();
    if (!file) {
      this.fileError.set('Choose a book file to upload.');
      return;
    }
    if (this.fileError() || this.uploading()) {
      return;
    }
    const { category, tags, description } = this.form.getRawValue();
    this.uploading.set(true);
    this.problem.set(null);
    this.bookApi
      .upload(file, {
        category,
        description,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter((tag) => tag !== ''),
      })
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: (book) => this.dialogRef.close(book),
        error: (error: unknown) => this.problem.set(toApiProblem(error)),
      });
  }
}
