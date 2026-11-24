import { environment } from '../../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiBaseUrl}/reports`;
  private readonly reportPaths: Record<string, string> = {
    inventory: 'inventory',
    'inventory-aging': 'inventory-aging',
    brand: 'brand-authenticity',
    inbound: 'inbound',
    outbound: 'outbound',
    transfers: 'transfers',
    'perfume-ops': 'perfume-ops',
    warehouse: 'warehouse',
    counting: 'counting',
    labor: 'labor',
  };

  getReport(reportType: string, params: any = {}): Observable<any[]> {
    const path = this.reportPaths[reportType];
    if (!path) throw new Error(`Unknown report type: ${reportType}`);
    return this.http.get<any[]>(`${this.baseUrl}/${path}`, { params });
  }

  getInventoryReport(params: any): Observable<any[]> {
    return this.getReport('inventory', params);
  }

  getKpiSummary(params?: any): Observable<any> {
    return this.http.get<any>(`${environment.apiBaseUrl}/kpis/summary`, { params });
  }

  exportReport(payload: any): Observable<Blob> {
    return this.http.post(`${this.baseUrl}/export`, payload, { responseType: 'blob' });
  }
}
