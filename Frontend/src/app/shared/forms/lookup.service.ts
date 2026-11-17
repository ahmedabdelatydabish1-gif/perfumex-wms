import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LookupItem, LookupPage, LookupSearch } from './lookup.models';

/** Calls the server-side lookup API used by every searchable control. */
@Injectable({ providedIn: 'root' })
export class LookupService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/lookups`;

  /** One page of search results. Inactive items are not returned by search. */
  search(name: string, query: LookupSearch = {}): Observable<LookupPage> {
    let params = new HttpParams();
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.page) params = params.set('page', query.page);
    if (query.pageSize) params = params.set('pageSize', query.pageSize);
    if (query.parentId) params = params.set('parentId', query.parentId);
    if (query.context) params = params.set('context', query.context);
    return this.http.get<LookupPage>(`${this.base}/${encodeURIComponent(name)}`, { params });
  }

  /** Labels for saved ids. Inactive records are included so a saved value can be shown and flagged. */
  resolve(name: string, ids: readonly string[]): Observable<LookupItem[]> {
    const unique = [...new Set(ids.filter((id) => id.length > 0))];
    if (unique.length === 0) {
      return of([]);
    }
    const params = new HttpParams().set('ids', unique.join(','));
    return this.http
      .get<LookupPage>(`${this.base}/${encodeURIComponent(name)}`, { params })
      .pipe(map((page) => page.items));
  }

  /** True when the child record belongs to the parent record (for example a location to its warehouse). */
  validateParent(name: string, childId: string, parentId: string): Observable<boolean> {
    const params = new HttpParams().set('childId', childId).set('parentId', parentId);
    return this.http
      .get<{ valid: boolean }>(`${this.base}/${encodeURIComponent(name)}/validate-parent`, { params })
      .pipe(map((result) => result.valid));
  }
}
