import { environment } from '../../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface IntegrationMessageDto {
  id: string;
  messageId: string;
  direction: string | number;
  messageType: string;
  status: string | number;
  retryCount: number;
  maxRetries: number;
  createdAt?: string | null;
  processedAt?: string | null;
  errorMessage?: string | null;
}

@Injectable({ providedIn: 'root' })
export class IntegrationService {
  private readonly http = inject(HttpClient);

  getMessages(): Observable<IntegrationMessageDto[]> {
    return this.http.get<IntegrationMessageDto[]>(`${environment.apiBaseUrl}/integration/messages`);
  }

}
