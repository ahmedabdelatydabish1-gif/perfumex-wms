import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ImportExportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/import-export';

  downloadTemplate(entity: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/template/${encodeURIComponent(entity)}`, { responseType: 'blob' });
  }

  downloadExport(entity: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/export/${encodeURIComponent(entity)}`, { responseType: 'blob' });
  }

  previewImport(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/preview`, payload);
  }

  commitImport(payload: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/commit`, payload);
  }
}
