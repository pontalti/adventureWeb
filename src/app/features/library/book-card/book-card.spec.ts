import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Book } from '../../../core/models/book';
import { SavedGame } from '../../../core/storage/saved-games';
import { BookCard } from './book-card';

const VALID: Book = {
  id: 'demo-lost-temple',
  title: 'The Lost Temple',
  author: 'Adventure Book Demo',
  difficulty: 'MEDIUM',
  description: 'A temple swallowed by the jungle.',
  category: 'Adventure',
  tags: ['Jungle', 'Temple'],
  sectionCount: 10,
  estimatedMinutes: 4,
  playable: true,
  violations: [],
};

const INVALID: Book = {
  ...VALID,
  id: 'the-prisoner',
  title: 'The Prisoner',
  difficulty: 'HARD',
  playable: false,
  violations: [
    { rule: 'NON_ENDING_SECTION_WITHOUT_OPTIONS', message: 'Section 666 has no options' },
  ],
};

describe('BookCard', () => {
  let fixture: ComponentFixture<BookCard>;
  let element: HTMLElement;

  const SAVED: SavedGame = {
    gameId: 'game-1',
    bookId: 'demo-lost-temple',
    bookTitle: 'The Lost Temple',
    chapter: 3,
    health: 4,
    savedAt: '2026-12-12T10:00:00Z',
  };

  async function render(book: Book, busy = false, savedGame?: SavedGame): Promise<void> {
    fixture = TestBed.createComponent(BookCard);
    fixture.componentRef.setInput('book', book);
    fixture.componentRef.setInput('busy', busy);
    fixture.componentRef.setInput('savedGame', savedGame);
    await fixture.whenStable();
    element = fixture.nativeElement as HTMLElement;
  }

  function button(): HTMLButtonElement {
    const found = element.querySelector<HTMLButtonElement>('button');
    if (!found) throw new Error('button not found');
    return found;
  }

  it('shows the book details', async () => {
    await render(VALID);

    expect(element.querySelector('h3')?.textContent).toContain('The Lost Temple');
    expect(element.textContent).toContain('by Adventure Book Demo');
    expect(element.querySelector('.badge--medium')?.textContent).toContain('Medium');
    expect(element.textContent).toContain('10 chapters');
    expect(element.textContent).toContain('~4 min');
    expect(element.querySelector('.card__description')?.textContent).toContain(
      'swallowed by the jungle',
    );
    expect(element.querySelector('.badge--category')?.textContent).toContain('Adventure');
    expect(
      Array.from(element.querySelectorAll('.tag')).map((tag) => tag.textContent?.trim()),
    ).toEqual(['Jungle', 'Temple']);
  });

  it('emits beginQuest when a playable book is clicked', async () => {
    await render(VALID);
    let emitted = 0;
    fixture.componentInstance.beginQuest.subscribe(() => emitted++);

    button().click();

    expect(button().disabled).toBe(false);
    expect(emitted).toBe(1);
  });

  it('disables an invalid book and explains why', async () => {
    await render(INVALID);

    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('Unavailable');
    expect(element.querySelector('.badge--invalid')).not.toBeNull();
    expect(element.querySelector('.card__problems')?.textContent).toContain(
      'Section 666 has no options',
    );
  });

  it('is disabled while another quest is starting', async () => {
    await render(VALID, true);

    expect(button().disabled).toBe(true);
  });

  it('offers to continue a saved game, or to start over', async () => {
    await render(VALID, false, SAVED);
    let continued = 0;
    let started = 0;
    fixture.componentInstance.continueQuest.subscribe(() => continued++);
    fixture.componentInstance.beginQuest.subscribe(() => started++);

    expect(element.querySelector('.card__saved')?.textContent).toContain('Chapter 3');
    const [continueButton, startOver] = Array.from(element.querySelectorAll('button'));
    continueButton?.click();
    startOver?.click();

    expect(continueButton?.textContent).toContain('Continue');
    expect(startOver?.textContent).toContain('Start over');
    expect(continued).toBe(1);
    expect(started).toBe(1);
  });

  it('does not offer to continue a book that became invalid', async () => {
    await render(INVALID, false, { ...SAVED, bookId: 'the-prisoner' });

    expect(element.querySelector('.card__saved')).toBeNull();
    expect(button().textContent).toContain('Unavailable');
  });

  it('leaves out the metadata a book does not have', async () => {
    await render({ ...VALID, description: '', category: null, tags: [] });

    expect(element.querySelector('.card__description')).toBeNull();
    expect(element.querySelector('.badge--category')).toBeNull();
    expect(element.querySelector('.card__tags')).toBeNull();
  });
});
