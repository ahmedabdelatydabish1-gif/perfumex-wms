import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal, Signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { catchError, debounceTime, EMPTY, filter, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiError } from '../../core/http/api-error';

export interface DraftDto {
  formType: string;
  payloadJson: string;
  updatedAt: string;
}

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'conflict' | 'error';

export interface AutosaveHandle {
  readonly status: Signal<AutosaveStatus>;
  readonly savedAt: Signal<string | null>;
  /** The saved draft that conflicts with this form, when status is "conflict". */
  readonly remote: Signal<DraftDto | null>;
  /** Call with the draft's updatedAt when the form was loaded from it. */
  markLoaded(updatedAt: string): void;
  /** Overwrites the saved draft with what is on the form. */
  keepMine(): void;
  /** Replaces the form with the saved draft. */
  loadSaved(): void;
  dispose(): void;
}

/** Drafts API client and autosave. Drafts are per user and per form type. */
@Injectable({ providedIn: 'root' })
export class DraftService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/drafts`;

  list(): Observable<DraftDto[]> {
    return this.http.get<DraftDto[]>(this.base);
  }

  /** The saved draft, or null when there is none. */
  get(formType: string): Observable<DraftDto | null> {
    return this.http.get<DraftDto>(`${this.base}/${encodeURIComponent(formType)}`).pipe(
      catchError((error: unknown) =>
        error instanceof ApiError && error.status === 404 ? of(null) : throwError(() => error),
      ),
    );
  }

  save(formType: string, payload: unknown): Observable<DraftDto> {
    return this.http.put<DraftDto>(`${this.base}/${encodeURIComponent(formType)}`, {
      payloadJson: JSON.stringify(payload),
    });
  }

  discard(formType: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${encodeURIComponent(formType)}`);
  }

  /**
   * Saves the form as a draft while it changes (debounced).
   * Conflict handling: before each save the saved draft is read. If it changed since this form last loaded or
   * saved it (another tab or another person), autosave pauses with status "conflict" and the user chooses
   * keepMine() or loadSaved(). A saved draft the form never loaded also counts as a conflict.
   */
  autosave(formType: string, form: FormGroup, debounceMs = 1500): AutosaveHandle {
    const status = signal<AutosaveStatus>('idle');
    const savedAt = signal<string | null>(null);
    const remote = signal<DraftDto | null>(null);
    let known: string | null = null;
    let paused = false;

    const runSave = (): Observable<DraftDto> =>
      this.get(formType).pipe(
        switchMap((server) => {
          if (server && server.updatedAt !== known) {
            paused = true;
            remote.set(server);
            status.set('conflict');
            return EMPTY;
          }
          status.set('saving');
          return this.save(formType, form.getRawValue()).pipe(
            tap((saved) => {
              known = saved.updatedAt;
              savedAt.set(saved.updatedAt);
              status.set('saved');
            }),
          );
        }),
      );

    const subscription = form.valueChanges
      .pipe(
        debounceTime(debounceMs),
        filter(() => !paused),
        switchMap(() =>
          runSave().pipe(
            catchError(() => {
              status.set('error');
              return EMPTY;
            }),
          ),
        ),
      )
      .subscribe();

    return {
      status: status.asReadonly(),
      savedAt: savedAt.asReadonly(),
      remote: remote.asReadonly(),
      markLoaded: (updatedAt: string) => {
        known = updatedAt;
      },
      keepMine: () => {
        const server = remote();
        known = server?.updatedAt ?? known;
        paused = false;
        remote.set(null);
        status.set('idle');
        form.updateValueAndValidity();
      },
      loadSaved: () => {
        const server = remote();
        if (!server) return;
        known = server.updatedAt;
        paused = false;
        remote.set(null);
        status.set('idle');
        form.patchValue(JSON.parse(server.payloadJson) as Record<string, unknown>);
      },
      dispose: () => subscription.unsubscribe(),
    };
  }
}
