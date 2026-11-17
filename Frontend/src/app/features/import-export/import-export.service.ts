import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ImportExportService {
  private http = inject(HttpClient);
  private baseUrl = '/api/v1/import-export';

  downloadTemplate(entity: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/template/${entity}`, { responseType: 'blob' });
  }

  previewImport(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/preview`, payload);
  }

  commitImport(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/commit`, payload);
  }
}
