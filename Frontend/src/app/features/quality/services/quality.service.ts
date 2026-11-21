import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface QcRejectionLine {
  id?: string;
  quantity: number;
  reason: string;
  action: 'rtv' | 'scrap';
  notes?: string;
}

export interface QcQuarantineLine {
  id?: string;
  quantity: number;
  reason: string;
  notes?: string;
}

export interface QcInspectionTemplateDto {
  id: string;
  code: string;
  name: string;
  targetType: string;
  version: string;
  effectiveDate: string;
  approvalStatus: string;
  notes?: string;
  checklists: Array<{
    id: string;
    sectionName: string;
    items: Array<{
      id: string;
      checkpointName: string;
      description?: string;
      isMandatory: boolean;
      evidenceRequired: boolean;
      resultType: string;
    }>;
  }>;
}

export interface QcInspectionDto {
  id: string;
  inspectionNumber: string;
  grnId: string;
  grnNumber?: string;
  templateId: string;
  templateName?: string;
  itemId: string;
  itemSku?: string;
  itemName?: string;
  batchNumber?: string;
  totalReceivedQuantity: number;
  sampleSize: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  quarantinedQuantity: number;
  outcome: string;
  requiresApprovalForRelease: boolean;
  notes?: string;
  rejectionReasons?: string[];
  rejectionDisposition?: 'rtv' | 'scrap';
  rejectionDispositionNotes?: string;
  rejectionLines?: QcRejectionLine[];
  quarantineLines?: QcQuarantineLine[];
  rtvOrderNumber?: string;
  scrapOrderNumber?: string;
  supplierId?: string;
  supplierName?: string;
  lines: Array<{
    id: string;
    checklistItemId: string;
    checkpointName?: string;
    passed: boolean;
    notes?: string;
    photoUrl?: string;
  }>;
}

export interface NonConformanceReportDto {
  id: string;
  ncrNumber: string;
  title: string;
  severity: string;
  itemSku?: string;
  supplierName?: string;
  rootCauseAnalysis: string;
  status: string;
  issuedAt: string;
  closureEvidence?: string;
  correctiveActions: Array<{
    id: string;
    actionDescription: string;
    assignedTo: string;
    dueDate: string;
    status: string;
  }>;
}

export interface AuthenticityReviewDto {
  id: string;
  reviewNumber: string;
  itemId: string;
  itemSku?: string;
  itemName?: string;
  batchNumber?: string;
  supplierName?: string;
  workflowStatus: string;
  autoQuarantined: boolean;
  decisionReason?: string;
  documents: Array<{
    id: string;
    documentType: string;
    documentReference: string;
    documentUrl: string;
    verified: boolean;
  }>;
  evidences: Array<{
    id: string;
    evidenceType: string;
    description: string;
    photoUrl?: string;
  }>;
}

@Injectable({ providedIn: 'root' })
export class QualityService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/qc`;

  getTemplates(targetType?: string): Observable<QcInspectionTemplateDto[]> {
    let params = new HttpParams();
    if (targetType) params = params.set('targetType', targetType);
    return this.http.get<QcInspectionTemplateDto[]>(`${this.base}/templates`, { params });
  }

  seedDefaultTemplates(): Observable<void> {
    return this.http.post<void>(`${this.base}/templates/seed-defaults`, null);
  }

  getInspections(grnId?: string, outcome?: string): Observable<QcInspectionDto[]> {
    let params = new HttpParams();
    if (grnId) params = params.set('grnId', grnId);
    if (outcome) params = params.set('outcome', outcome);
    return this.http.get<QcInspectionDto[]>(`${this.base}/inspections`, { params });
  }

  recordResults(req: any): Observable<QcInspectionDto> {
    return this.http.post<QcInspectionDto>(`${this.base}/inspections/record-results`, req);
  }

  conditionalRelease(id: string): Observable<QcInspectionDto> {
    return this.http.post<QcInspectionDto>(`${this.base}/inspections/${id}/conditional-release`, null);
  }

  getNcrs(status?: string): Observable<NonConformanceReportDto[]> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<NonConformanceReportDto[]>(`${this.base}/ncrs`, { params });
  }

  createNcr(req: any): Observable<NonConformanceReportDto> {
    return this.http.post<NonConformanceReportDto>(`${this.base}/ncrs`, req);
  }

  closeNcr(req: { ncrId: string; closureEvidence: string }): Observable<NonConformanceReportDto> {
    return this.http.post<NonConformanceReportDto>(`${this.base}/ncrs/close`, req);
  }

  getAuthenticityReviews(status?: string): Observable<AuthenticityReviewDto[]> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<AuthenticityReviewDto[]>(`${this.base}/authenticity`, { params });
  }

  updateAuthenticityStatus(req: { reviewId: string; newStatus: string; decisionReason: string }): Observable<AuthenticityReviewDto> {
    return this.http.post<AuthenticityReviewDto>(`${this.base}/authenticity/status`, req);
  }
}
