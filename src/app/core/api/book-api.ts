import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

import { Book, BookFilter, NewBookDetails } from '../models/book';

@Service()
export class BookApi {
  private readonly http = inject(HttpClient);

  list(filter: BookFilter = {}): Observable<Book[]> {
    let params = new HttpParams();
    const search = filter.search?.trim();
    if (search) {
      params = params.set('search', search);
    }
    if (filter.difficulty) {
      params = params.set('difficulty', filter.difficulty);
    }
    if (filter.category) {
      params = params.set('category', filter.category);
    }
    return this.http.get<Book[]>(`${environment.apiUrl}/books`, { params });
  }

  get(bookId: string): Observable<Book> {
    return this.http.get<Book>(`${environment.apiUrl}/books/${encodeURIComponent(bookId)}`);
  }

  /**
   * Adds a book from a JSON file (multipart). The id comes from the file name.
   * The answer says whether the book can be played.
   */
  upload(file: File, details: NewBookDetails = {}): Observable<Book> {
    const form = new FormData();
    form.append('file', file, file.name);
    const description = details.description?.trim();
    if (description) {
      form.append('description', description);
    }
    const category = details.category?.trim();
    if (category) {
      form.append('category', category);
    }
    for (const tag of details.tags ?? []) {
      form.append('tags', tag);
    }
    return this.http.post<Book>(`${environment.apiUrl}/books`, form);
  }
}
