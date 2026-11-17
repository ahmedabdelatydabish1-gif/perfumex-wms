import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Observable, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

/** The caller's defaults from GET /me/defaults. Company, branch and warehouse are only set inside the caller's scope. */
export interface MyDefaults {
  companyId: string | null;
  branchId: string | null;
  warehouseId: string | null;
  currencyCode: string | null;
  language: string;
  timeZoneId: string;
  shiftCode: string;
}

/** Where a default value came from, shown next to the field. */
export type DefaultSource = 'document' | 'user' | 'none';

/** One field's default: the user's value, the document's value (which wins), and who may change it. */
export interface DefaultRule {
  /** Form control name. */
  field: string;
  userValue?: unknown;
  documentValue?: unknown;
  /** Permission that lets the user change the field. Without it the field is locked. */
  permission?: string;
  /** Business rule that locks the field, for example after posting. */
  locked?: boolean;
}

export interface DefaultState {
  value: unknown;
  editable: boolean;
  source: DefaultSource;
}

/** Loads the user's defaults once and shares them. */
@Injectable({ providedIn: 'root' })
export class DefaultValuesService {
  private readonly http = inject(HttpClient);
  private readonly cached = signal<MyDefaults | null>(null);
  private request: Observable<MyDefaults> | null = null;

  /** The loaded defaults, or null before the first load. */
  readonly current = this.cached.asReadonly();

  load(): Observable<MyDefaults> {
    const existing = this.cached();
    if (existing) return of(existing);
    this.request ??= this.http.get<MyDefaults>(`${environment.apiBaseUrl}/me/defaults`).pipe(
      tap((defaults) => this.cached.set(defaults)),
      shareReplay(1),
    );
    return this.request;
  }
}

/** The value a field starts with, and whether the user may change it. The document's default beats the user's. */
export function resolveDefault(rule: DefaultRule, granted: readonly string[]): DefaultState {
  const documentValue = rule.documentValue ?? null;
  const userValue = rule.userValue ?? null;
  const value = documentValue ?? userValue;
  const source: DefaultSource = documentValue !== null ? 'document' : userValue !== null ? 'user' : 'none';
  const editable = !rule.locked && (!rule.permission || granted.includes(rule.permission));
  return { value, editable, source };
}

/**
 * Fills empty fields with their resolved defaults, then enables or disables each field by its permission
 * and business rule. Fields the user already typed into are left alone.
 */
export function applyDefaults(form: FormGroup, rules: DefaultRule[], granted: readonly string[]): void {
  for (const rule of rules) {
    const control = form.get(rule.field);
    if (!control) continue;
    const state = resolveDefault(rule, granted);
    const empty = control.value === null || control.value === undefined || control.value === '';
    if (empty && state.value !== null) {
      control.setValue(state.value);
    }
    if (state.editable) {
      control.enable({ emitEvent: false });
    } else {
      control.disable({ emitEvent: false });
    }
  }
}
