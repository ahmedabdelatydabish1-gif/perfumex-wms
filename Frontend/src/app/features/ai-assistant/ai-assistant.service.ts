import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AiQueryResponse {
  answer: string;
  sql: string;
  columns: string[];
  rows: unknown[][];
  truncated: boolean;
}

/** Sends a question to the warehouse assistant endpoint, which answers with read-only data. */
@Injectable({ providedIn: 'root' })
export class AiAssistantService {
  private readonly http = inject(HttpClient);

  ask(question: string): Observable<AiQueryResponse> {
    return this.http.post<AiQueryResponse>(`${environment.apiBaseUrl}/ai-assistant/query`, { question });
  }
}
