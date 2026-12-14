import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { AddBookDialog, MAX_BOOK_FILE_BYTES } from './add-book-dialog';

describe('AddBookDialog', () => {
  let fixture: ComponentFixture<AddBookDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;
  const close = vi.fn();

  beforeEach(async () => {
    close.mockClear();
    TestBed.configureTestingModule({
      imports: [AddBookDialog],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MAT_DIALOG_DATA, useValue: { categories: ['Adventure', 'Fantasy'] } },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AddBookDialog);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function chooseFile(file: File): void {
    const input = element.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('file input not found');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    // FileList.item() is what the component reads
    Object.defineProperty(input.files, 'item', { value: (i: number) => [file][i] ?? null });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function type(selector: string, value: string): void {
    const field = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector);
    if (!field) throw new Error(`${selector} not found`);
    field.value = value;
    field.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector<HTMLButtonElement>('button[type=submit]')?.click();
    fixture.detectChanges();
  }

  it('asks for a file before uploading', () => {
    submit();

    expect(element.querySelector('[role=alert]')?.textContent).toContain('Choose a book file');
    http.expectNone('/api/books');
  });

  it('refuses a file larger than the server limit', () => {
    chooseFile(new File([new Uint8Array(MAX_BOOK_FILE_BYTES + 1)], 'huge.json'));
    submit();

    expect(element.querySelector('[role=alert]')?.textContent).toContain('larger than 1 MB');
    http.expectNone('/api/books');
  });

  it('uploads the file with its details and closes with the added book', async () => {
    chooseFile(new File(['{}'], 'night-watch.json'));
    type('input[formcontrolname=category]', 'Horror');
    type('input[formcontrolname=tags]', 'Night, , Ghosts ');
    type('textarea[formcontrolname=description]', 'A dark tale.');
    expect(element.querySelector('#book-file-name')?.textContent).toContain('night-watch.json');

    submit();
    const request = http.expectOne('/api/books');
    const form = request.request.body as FormData;
    expect(form.get('category')).toBe('Horror');
    expect(form.getAll('tags')).toEqual(['Night', 'Ghosts']);
    expect(form.get('description')).toBe('A dark tale.');
    const added = { id: 'night-watch', title: 'Night Watch', playable: true, violations: [] };
    request.flush(added);
    await fixture.whenStable();

    expect(close).toHaveBeenCalledWith(added);
  });

  it('shows why the server refused the file and stays open', async () => {
    chooseFile(new File([''], 'dragon-quest.json'));
    submit();

    http
      .expectOne('/api/books')
      .flush(
        { title: 'Invalid book file', status: 400, detail: 'The file is empty' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = element.querySelector('[role=alert]');
    expect(alert?.textContent).toContain('Invalid book file');
    expect(alert?.textContent).toContain('The file is empty');
    expect(close).not.toHaveBeenCalled();
  });

  it('suggests the existing categories matching what is typed', async () => {
    const input = element.querySelector<HTMLInputElement>('input[formcontrolname=category]');
    if (!input) throw new Error('category input not found');
    input.focus();
    type('input[formcontrolname=category]', 'fan');
    fixture.detectChanges();
    await fixture.whenStable();

    const options = Array.from(document.querySelectorAll('mat-option')).map((o) =>
      o.textContent?.trim(),
    );
    expect(options).toEqual(['Fantasy']);
  });
});
