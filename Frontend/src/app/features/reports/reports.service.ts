import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private http = inject(HttpClient);
  private baseUrl = '/api/v1/reports';

  getInventoryReport(params: any): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/inventory`, { params });
  }

  getKpiSummary(params?: any): Observable<any> {
    return this.http.get<any>('/api/v1/kpis/summary', { params });
  }

  exportReport(payload: any): Observable<Blob> {
    return this.http.post(`${this.baseUrl}/export`, payload, { responseType: 'blob' });
  }
}
