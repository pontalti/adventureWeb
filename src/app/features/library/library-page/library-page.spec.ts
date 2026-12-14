import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatChipListbox } from '@angular/material/chips';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';

import { Book } from '../../../core/models/book';
import { SavedGames } from '../../../core/storage/saved-games';
import { AddBookDialog } from '../add-book-dialog/add-book-dialog';
import { LibraryPage, SEARCH_DEBOUNCE_MS } from './library-page';

const BOOKS: Book[] = [
  {
    id: 'demo-lost-temple',
    title: 'The Lost Temple',
    author: 'Adventure Book Demo',
    difficulty: 'MEDIUM',
    description: '',
    category: 'Adventure',
    tags: [],
    sectionCount: 10,
    estimatedMinutes: 4,
    playable: true,
    violations: [],
  },
  {
    id: 'the-prisoner',
    title: 'The Prisoner',
    author: 'Daniel El Fuego',
    difficulty: 'HARD',
    description: '',
    category: 'Mystery',
    tags: [],
    sectionCount: 6,
    estimatedMinutes: 2,
    playable: false,
    violations: [{ rule: 'NON_ENDING_SECTION_WITHOUT_OPTIONS', message: 'Section 666' }],
  },
];

describe('LibraryPage', () => {
  let fixture: ComponentFixture<LibraryPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [LibraryPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LibraryPage);
    element = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => http.verify());

  /** Lets the resources issue their requests (synchronous: requests are still pending). */
  function settle(): void {
    TestBed.tick();
    fixture.detectChanges();
  }

  /** Waits for the answered requests to reach the view. */
  async function rendered(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Answers the initial catalog + list requests (both GET /api/books, no params). */
  async function answerInitialLoad(books: Book[] = BOOKS): Promise<void> {
    settle();
    const requests = http.match((req) => req.url === '/api/books');
    expect(requests).toHaveLength(2);
    requests.forEach((request) => request.flush(books));
    await rendered();
  }

  function titles(): string[] {
    return Array.from(element.querySelectorAll('app-book-card h3')).map(
      (title) => title.textContent?.trim() ?? '',
    );
  }

  it('shows the hero counter and every book', async () => {
    await answerInitialLoad();

    expect(element.querySelector('.hero__count')?.textContent).toContain('2 Epic Adventures');
    expect(titles()).toEqual(['The Lost Temple', 'The Prisoner']);
  });

  it('filters by difficulty', async () => {
    await answerInitialLoad();

    // Material's own click handling is covered by Material; we test our reaction to it
    fixture.debugElement
      .queryAll(By.directive(MatChipListbox))
      .at(-1)
      ?.triggerEventHandler('change', { value: 'HARD' });
    settle();

    const request = http.expectOne((req) => req.url === '/api/books');
    expect(request.request.params.get('difficulty')).toBe('HARD');
    request.flush([BOOKS[1]]);
    await rendered();

    expect(titles()).toEqual(['The Prisoner']);
  });

  it('offers the categories of the catalog and filters by them', async () => {
    await answerInitialLoad();

    const categoryChips = Array.from(
      element.querySelectorAll('mat-chip-listbox')[0]?.querySelectorAll('mat-chip-option') ?? [],
    ).map((chip) => chip.textContent?.trim());
    expect(categoryChips).toEqual(['Adventure', 'Mystery']);

    fixture.debugElement
      .queryAll(By.directive(MatChipListbox))[0]
      ?.triggerEventHandler('change', { value: 'Mystery' });
    settle();

    const request = http.expectOne((req) => req.url === '/api/books');
    expect(request.request.params.get('category')).toBe('Mystery');
    request.flush([BOOKS[1]]);
    await rendered();

    expect(titles()).toEqual(['The Prisoner']);
  });

  it('searches after the user stops typing', async () => {
    await answerInitialLoad();

    const input = element.querySelector<HTMLInputElement>('input[type=search]');
    if (!input) throw new Error('search input not found');
    input.value = 'temple';
    input.dispatchEvent(new Event('input'));
    settle();
    http.expectNone((req) => req.params.has('search'));

    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 20));
    settle();

    const request = http.expectOne((req) => req.url === '/api/books');
    expect(request.request.params.get('search')).toBe('temple');
    request.flush([BOOKS[0]]);
    await rendered();

    expect(titles()).toEqual(['The Lost Temple']);
  });

  it('tells when nothing matches', async () => {
    await answerInitialLoad([]);

    expect(element.querySelector('.library__message')?.textContent).toContain(
      'No adventures available yet',
    );
  });

  it('shows an error with a retry when the API is down', async () => {
    settle();
    http
      .match((req) => req.url === '/api/books')
      .forEach((request) => request.error(new ProgressEvent('error'), { status: 0 }));
    await rendered();

    const message = element.querySelector('[role=alert]');
    expect(message?.textContent).toContain('Server unreachable');
    expect(message?.querySelector('button')?.textContent).toContain('Try again');
  });

  it('starts a quest and opens the game', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await answerInitialLoad();

    element.querySelector<HTMLButtonElement>('app-book-card button')?.click();
    settle();

    const request = http.expectOne('/api/games');
    expect(request.request.body).toEqual({ bookId: 'demo-lost-temple' });
    request.flush({ gameId: 'game-1' });

    expect(navigate).toHaveBeenCalledWith(['/play', 'game-1']);
  });

  it('continues a saved game without starting a new one', async () => {
    TestBed.inject(SavedGames).save({
      gameId: 'saved-game',
      bookId: 'demo-lost-temple',
      bookTitle: 'The Lost Temple',
      health: 4,
      status: 'IN_PROGRESS',
      section: { id: 40, text: '', type: 'NODE', options: [] },
      lastConsequence: null,
      path: [1, 20, 40],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await answerInitialLoad();

    const continueButton = Array.from(
      element.querySelectorAll<HTMLButtonElement>('app-book-card button'),
    ).find((button) => button.textContent?.includes('Continue'));
    continueButton?.click();

    expect(navigate).toHaveBeenCalledWith(['/play', 'saved-game']);
    http.expectNone('/api/games');
  });

  it('adds a book and refreshes the library', async () => {
    const added: Book = { ...BOOKS[0], id: 'night-watch', title: 'Night Watch' } as Book;
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
      afterClosed: () => of(added),
    } as MatDialogRef<AddBookDialog, Book>);
    await answerInitialLoad();

    Array.from(element.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Add a book'))
      ?.click();
    settle();

    expect(open).toHaveBeenCalledWith(
      AddBookDialog,
      expect.objectContaining({ data: { categories: ['Adventure', 'Mystery'] } }),
    );
    // Both the list and the hero counter are refreshed
    const requests = http.match((req) => req.url === '/api/books');
    expect(requests).toHaveLength(2);
    requests.forEach((request) => request.flush([...BOOKS, added]));
    await rendered();

    expect(titles()).toContain('Night Watch');
  });
});
