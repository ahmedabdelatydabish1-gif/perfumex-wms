import { environment } from '../../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ImportRow {
  [column: string]: string;
}

export interface ImportPayload {
  entityType: string;
  fileName: string;
  rows: ImportRow[];
}

export interface ImportRowError {
  rowNumber: number;
  column: string;
  message: string;
  fixHint: string;
}

export interface ImportPreviewResult {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: ImportRowError[];
}

export interface CommitImportPayload extends ImportPayload {
  policy: 'SkipFailed' | 'AbortAll';
}

export interface CommitImportResult {
  batchId: string;
  batchNumber: string;
  importedCount: number;
  failedCount: number;
  status: string;
}

@Injectable({ providedIn: 'root' })
export class ImportExportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/import-export`;

  downloadTemplate(entity: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/template/${encodeURIComponent(entity)}`, { responseType: 'blob' });
  }

  downloadExport(entity: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/export/${encodeURIComponent(entity)}`, { responseType: 'blob' });
  }

  previewImport(payload: ImportPayload): Observable<ImportPreviewResult> {
    return this.http.post<ImportPreviewResult>(`${this.baseUrl}/preview`, payload);
  }

  commitImport(payload: CommitImportPayload): Observable<CommitImportResult> {
    return this.http.post<CommitImportResult>(`${this.baseUrl}/commit`, payload);
  }
}
