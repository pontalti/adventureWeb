import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { Game } from '../../../core/models/game';
import { SavedGames } from '../../../core/storage/saved-games';
import { PauseDialog, PauseDialogResult } from '../pause-dialog/pause-dialog';
import { GamePage } from './game-page';

const START: Game = {
  gameId: 'game-1',
  bookId: 'demo-lost-temple',
  bookTitle: 'The Lost Temple',
  health: 10,
  status: 'IN_PROGRESS',
  section: {
    id: 1,
    text: 'You reach a temple.\n\nThe gate is half open.',
    type: 'BEGIN',
    options: [
      { index: 0, description: 'Enter through the main gate' },
      { index: 1, description: 'Climb the wall' },
    ],
  },
  lastConsequence: null,
  path: [1],
};

const HURT: Game = {
  ...START,
  health: 4,
  section: {
    id: 40,
    text: 'You stumble into a corridor.',
    type: 'NODE',
    options: [{ index: 0, description: 'Drink from the spring' }],
  },
  lastConsequence: { type: 'LOSE_HEALTH', value: 6, text: 'Darts hiss from the walls.' },
  path: [1, 20, 40],
};

const DEAD: Game = {
  ...HURT,
  health: 0,
  status: 'DEAD',
  lastConsequence: { type: 'LOSE_HEALTH', value: 4, text: 'Falling stones.' },
};

const WON: Game = {
  ...START,
  status: 'COMPLETED',
  section: { id: 1000, text: 'The treasure is yours.', type: 'END', options: [] },
  path: [1, 20, 50, 80, 1000],
};

describe('GamePage', () => {
  let fixture: ComponentFixture<GamePage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [GamePage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GamePage);
    fixture.componentRef.setInput('gameId', 'game-1');
    element = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => http.verify());

  async function rendered(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Loads the game with the given state (GET /api/games/game-1). */
  async function load(game: Game): Promise<void> {
    TestBed.tick();
    http.expectOne('/api/games/game-1').flush(game);
    await rendered();
  }

  function choices(): HTMLButtonElement[] {
    return Array.from(element.querySelectorAll<HTMLButtonElement>('button.choice'));
  }

  function buttonLabelled(label: string): HTMLButtonElement {
    const found = Array.from(element.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    );
    if (!found) throw new Error(`button "${label}" not found`);
    return found;
  }

  it('shows the section, split in paragraphs, and its numbered choices', async () => {
    await load(START);

    expect(element.querySelector('h1')?.textContent).toContain('Chapter 1');
    expect(element.querySelectorAll('.story__text')).toHaveLength(2);
    expect(
      choices().map((choice) => choice.querySelector('.choice__number')?.textContent?.trim()),
    ).toEqual(['1', '2']);
    expect(
      choices().map((choice) => choice.querySelector('.choice__text')?.textContent?.trim()),
    ).toEqual(['Enter through the main gate', 'Climb the wall']);
    expect(element.querySelector('[role=meter]')?.textContent).toContain('10 / 10');
  });

  it('sends the choice and shows the consequence', async () => {
    await load(START);

    choices()[0]?.click();
    const request = http.expectOne('/api/games/game-1/choices');
    expect(request.request.body).toEqual({ optionIndex: 0 });
    request.flush(HURT);
    await rendered();

    expect(element.querySelector('h1')?.textContent).toContain('Chapter 3');
    expect(element.querySelector('.consequence')?.textContent).toContain(
      'Darts hiss from the walls.',
    );
    expect(element.querySelector('.consequence__value')?.textContent).toContain('−6');
    expect(element.querySelector('[role=meter]')?.textContent).toContain('4 / 10');
  });

  it('ends the game on death, without choices', async () => {
    await load(DEAD);

    expect(element.querySelector('.ending--dead')?.textContent).toContain('You have perished');
    expect(choices()).toHaveLength(0);
  });

  it('celebrates an ending', async () => {
    await load(WON);

    expect(element.querySelector('.ending--won')?.textContent).toContain('The End');
    expect(choices()).toHaveLength(0);
  });

  it('starts the same book again', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await load(DEAD);

    buttonLabelled('Play again').click();
    const request = http.expectOne('/api/games');
    expect(request.request.body).toEqual({ bookId: 'demo-lost-temple' });
    request.flush({ ...START, gameId: 'game-2' });

    expect(navigate).toHaveBeenCalledWith(['/play', 'game-2']);
  });

  it('quits to the library from the pause dialog', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
      afterClosed: () => of<PauseDialogResult>('quit'),
    } as MatDialogRef<PauseDialog, PauseDialogResult>);
    await load(START);

    element.querySelector<HTMLButtonElement>('button[aria-label="Pause the game"]')?.click();

    expect(open).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('resynchronises with the server when a choice is refused', async () => {
    await load(START);

    choices()[0]?.click();
    http
      .expectOne('/api/games/game-1/choices')
      .flush({ title: 'Game over', status: 409 }, { status: 409, statusText: 'Conflict' });
    TestBed.tick();
    http.expectOne('/api/games/game-1').flush(DEAD);
    await rendered();

    expect(element.querySelector('.ending--dead')).not.toBeNull();
  });

  it('tells when the game does not exist', async () => {
    TestBed.tick();
    http
      .expectOne('/api/games/game-1')
      .flush(
        { title: 'Not found', status: 404, detail: "Game 'game-1' not found" },
        { status: 404, statusText: 'Not Found' },
      );
    await rendered();

    expect(element.querySelector('[role=alert] h1')?.textContent).toContain('Adventure not found');
  });

  it('saves the game in the library', async () => {
    await load(START);

    element.querySelector<HTMLButtonElement>('button[aria-label="Save progress"]')?.click();
    await rendered();

    expect(TestBed.inject(SavedGames).forBook('demo-lost-temple')?.gameId).toBe('game-1');
    expect(element.querySelector('.game-header__saved')).not.toBeNull();
  });

  it('keeps a saved game in sync after each choice', async () => {
    const saves = TestBed.inject(SavedGames);
    saves.save(START);
    await load(START);

    choices()[0]?.click();
    http.expectOne('/api/games/game-1/choices').flush(HURT);
    await rendered();

    expect(saves.forBook('demo-lost-temple')).toEqual(
      expect.objectContaining({ chapter: 3, health: 4 }),
    );
  });

  it('drops the saved game when the player dies', async () => {
    const saves = TestBed.inject(SavedGames);
    saves.save(START);

    await load(DEAD);

    expect(saves.isSaved('game-1')).toBe(false);
  });

  it('drops a saved game that no longer exists on the server', async () => {
    const saves = TestBed.inject(SavedGames);
    saves.save(START);

    TestBed.tick();
    http
      .expectOne('/api/games/game-1')
      .flush({ title: 'Not found', status: 404 }, { status: 404, statusText: 'Not Found' });
    await rendered();

    expect(saves.isSaved('game-1')).toBe(false);
  });

  it('saves and quits from the pause dialog', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue({
      afterClosed: () => of<PauseDialogResult>('save-and-quit'),
    } as MatDialogRef<PauseDialog, PauseDialogResult>);
    await load(START);

    element.querySelector<HTMLButtonElement>('button[aria-label="Pause the game"]')?.click();

    expect(TestBed.inject(SavedGames).isSaved('game-1')).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/']);
  });
});
