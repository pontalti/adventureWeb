import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { GameApi } from './game-api';

describe('GameApi', () => {
  let api: GameApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(GameApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts a game for a book', () => {
    api.start('demo-lost-temple').subscribe();

    const request = http.expectOne('/api/games');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ bookId: 'demo-lost-temple' });
    request.flush({});
  });

  it('gets a game', () => {
    api.get('abc').subscribe();

    expect(http.expectOne('/api/games/abc').request.method).toBe('GET');
  });

  it('sends a choice', () => {
    api.choose('abc', 1).subscribe();

    const request = http.expectOne('/api/games/abc/choices');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ optionIndex: 1 });
    request.flush({});
  });
});
