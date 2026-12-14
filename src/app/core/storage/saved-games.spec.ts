import { TestBed } from '@angular/core/testing';

import { Game } from '../models/game';
import { SavedGames } from './saved-games';

const GAME: Game = {
  gameId: 'game-1',
  bookId: 'demo-lost-temple',
  bookTitle: 'The Lost Temple',
  health: 6,
  status: 'IN_PROGRESS',
  section: { id: 20, text: 'Hall', type: 'NODE', options: [] },
  lastConsequence: null,
  path: [1, 20],
};

describe('SavedGames', () => {
  let saves: SavedGames;

  beforeEach(() => {
    localStorage.clear();
    saves = TestBed.inject(SavedGames);
  });

  /** A fresh instance, as after reloading the page. */
  function reloaded(): SavedGames {
    TestBed.resetTestingModule();
    return TestBed.inject(SavedGames);
  }

  it('saves a game per book', () => {
    saves.save(GAME);

    expect(saves.isSaved('game-1')).toBe(true);
    expect(saves.forBook('demo-lost-temple')).toEqual(
      expect.objectContaining({ gameId: 'game-1', chapter: 2, health: 6 }),
    );
  });

  it('keeps the saves after a page reload', () => {
    saves.save(GAME);

    expect(reloaded().forBook('demo-lost-temple')?.gameId).toBe('game-1');
  });

  it('replaces the saved game of the same book', () => {
    saves.save(GAME);
    saves.save({ ...GAME, gameId: 'game-2' });

    expect(saves.all()).toHaveLength(1);
    expect(saves.forBook('demo-lost-temple')?.gameId).toBe('game-2');
  });

  it('keeps a saved game in sync with its latest state', () => {
    saves.save(GAME);

    saves.sync({ ...GAME, health: 2, path: [1, 20, 40] });

    expect(saves.forBook('demo-lost-temple')).toEqual(
      expect.objectContaining({ chapter: 3, health: 2 }),
    );
  });

  it('does not save a game that was never saved', () => {
    saves.sync(GAME);

    expect(saves.all()).toEqual([]);
  });

  it('drops a saved game once it is over', () => {
    saves.save(GAME);

    saves.sync({ ...GAME, status: 'DEAD', health: 0 });

    expect(saves.isSaved('game-1')).toBe(false);
    expect(reloaded().all()).toEqual([]);
  });

  it('removes a game', () => {
    saves.save(GAME);

    saves.remove('game-1');

    expect(saves.all()).toEqual([]);
  });

  it('starts empty when the stored data is corrupted', () => {
    localStorage.setItem('adventure.saved-games', '{ not json');

    expect(reloaded().all()).toEqual([]);
  });
});
