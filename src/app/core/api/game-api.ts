import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

import { Game } from '../models/game';

@Service()
export class GameApi {
  private readonly http = inject(HttpClient);

  start(bookId: string): Observable<Game> {
    return this.http.post<Game>(`${environment.apiUrl}/games`, { bookId });
  }

  get(gameId: string): Observable<Game> {
    return this.http.get<Game>(`${environment.apiUrl}/games/${encodeURIComponent(gameId)}`);
  }

  /** @param optionIndex zero-based index from `section.options[].index` */
  choose(gameId: string, optionIndex: number): Observable<Game> {
    return this.http.post<Game>(
      `${environment.apiUrl}/games/${encodeURIComponent(gameId)}/choices`,
      {
        optionIndex,
      },
    );
  }
}
