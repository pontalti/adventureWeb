import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Book } from '../models/book';
import { BookApi } from './book-api';

describe('BookApi', () => {
  let api: BookApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(BookApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists books without filters', () => {
    const books: Book[] = [];
    let result: Book[] | undefined;

    api.list().subscribe((value) => (result = value));

    const request = http.expectOne('/api/books');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual([]);
    request.flush(books);
    expect(result).toEqual(books);
  });

  it('sends trimmed search and difficulty', () => {
    api.list({ search: '  temple ', difficulty: 'MEDIUM', category: 'Adventure' }).subscribe();

    const request = http.expectOne((req) => req.url === '/api/books');
    expect(request.request.params.get('search')).toBe('temple');
    expect(request.request.params.get('difficulty')).toBe('MEDIUM');
    expect(request.request.params.get('category')).toBe('Adventure');
    request.flush([]);
  });

  it('omits a blank search', () => {
    api.list({ search: '   ', difficulty: null, category: null }).subscribe();

    const request = http.expectOne('/api/books');
    expect(request.request.params.keys()).toEqual([]);
    request.flush([]);
  });

  it('gets a book by id', () => {
    api.get('demo-lost-temple').subscribe();

    http.expectOne('/api/books/demo-lost-temple').flush({});
  });

  it('uploads a book file with its details as multipart', () => {
    const file = new File(['{}'], 'my-quest.json', { type: 'application/json' });

    api
      .upload(file, { description: ' A tale ', category: 'Horror', tags: ['Night', 'Ghosts'] })
      .subscribe();

    const request = http.expectOne('/api/books');
    expect(request.request.method).toBe('POST');
    const form = request.request.body as FormData;
    expect((form.get('file') as File).name).toBe('my-quest.json');
    expect(form.get('description')).toBe('A tale');
    expect(form.get('category')).toBe('Horror');
    expect(form.getAll('tags')).toEqual(['Night', 'Ghosts']);
    request.flush({});
  });

  it('uploads a book file alone', () => {
    api.upload(new File(['{}'], 'plain.json')).subscribe();

    const form = http.expectOne('/api/books').request.body as FormData;
    expect(form.has('description')).toBe(false);
    expect(form.has('category')).toBe(false);
    expect(form.has('tags')).toBe(false);
  });
});
