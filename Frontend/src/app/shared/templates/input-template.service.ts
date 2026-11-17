import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type TemplateVisibility = 'Private' | 'Shared';

export interface InputTemplate {
  id: string;
  formType: string;
  name: string;
  payloadJson: string;
  visibility: TemplateVisibility;
  ownerUserId: string;
  isOwner: boolean;
  updatedAt: string;
}

export interface SaveInputTemplate {
  formType: string;
  name: string;
  payloadJson: string;
  visibility: TemplateVisibility;
}

/** Input Templates API client. Private templates are seen by their owner; shared ones by the company. */
@Injectable({ providedIn: 'root' })
export class InputTemplateService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/input-templates`;

  list(formType: string): Observable<InputTemplate[]> {
    return this.http.get<InputTemplate[]>(this.base, { params: new HttpParams().set('formType', formType) });
  }

  create(request: SaveInputTemplate): Observable<InputTemplate> {
    return this.http.post<InputTemplate>(this.base, request);
  }

  update(id: string, request: Partial<Omit<SaveInputTemplate, 'formType'>>): Observable<InputTemplate> {
    return this.http.put<InputTemplate>(`${this.base}/${encodeURIComponent(id)}`, request);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${encodeURIComponent(id)}`);
  }
}
