import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PlatformService {
  private http = inject(HttpClient);

  getSequences(): Observable<any[]> {
    return this.http.get<any[]>('/api/v1/numbering-sequences');
  }

  globalSearch(term: string): Observable<any[]> {
    return this.http.get<any[]>('/api/v1/global-search', { params: { q: term } });
  }

  getSystemHealth(): Observable<any> {
    return this.http.get<any>('/api/v1/platform/health');
  }
}
