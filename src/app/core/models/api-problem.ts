import { HttpErrorResponse } from '@angular/common/http';

import { Violation } from './book';

/** RFC 9457 problem detail returned by the backend on errors. */
export interface ApiProblem {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  /** Present when a book cannot be played (422 "Invalid book"). */
  violations?: Violation[];
}

/**
 * Extracts the problem detail from an HTTP error, with a fallback when the body is not one.
 * Accepts errors coming from a `resource`, which wraps non-`Error` values in `cause`.
 */
export function toApiProblem(error: unknown): ApiProblem {
  const cause = error instanceof Error && error.cause !== undefined ? error.cause : error;
  if (cause instanceof HttpErrorResponse) {
    const body = cause.error as Partial<ApiProblem> | null;
    if (body && typeof body === 'object' && (body.title ?? body.detail)) {
      return { ...body, status: body.status ?? cause.status };
    }
    if (cause.status === 0) {
      return {
        status: 0,
        title: 'Server unreachable',
        detail: 'The adventure server is not responding. Is the backend running?',
      };
    }
    return { status: cause.status, title: cause.statusText, detail: cause.message };
  }
  return { status: 0, title: 'Unexpected error', detail: String(cause) };
}
