import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type AiExtractKind = 'asn' | 'sales-order';

export interface AiExtractField {
  /** The draft property: `supplierId`, `lines[0].itemId`, … */
  path: string;
  /** What the reader found in the document. */
  read: string | null;
  /** What the draft holds (an id after matching), or null. */
  value: string | null;
  confidence: number;
  evidence: string | null;
  matchedName: string | null;
  note: string | null;
}

export interface AsnLineDraft {
  itemId: string | null;
  expectedQuantity: number | null;
  uomId: string | null;
  productVariantId: string | null;
  expectedBatchCode: string | null;
  expectedExpiryDate: string | null;
  notes: string | null;
}

export interface AsnDraft {
  supplierId: string | null;
  poReference: string | null;
  expectedArrivalDate: string | null;
  warehouseId: string | null;
  vehicleInfo: string | null;
  shippingReference: string | null;
  carrierName: string | null;
  notes: string | null;
  lines: AsnLineDraft[];
}

export interface SalesOrderLineDraft {
  itemId: string | null;
  quantity: number | null;
  uomId: string | null;
  productVariantId: string | null;
  specificBatchNumber: string | null;
  minRemainingShelfLifeDays: number | null;
  notes: string | null;
  /** Not read from the message; empty means the item's list price (tasks20 T122). */
  unitPrice?: number | null;
}

export interface SalesOrderDraft {
  customerId: string | null;
  warehouseId: string | null;
  orderDate: string | null;
  requestedDeliveryDate: string | null;
  priority: string | null;
  externalReference: string | null;
  batchRequirement: string | null;
  requiredBatchNumber: string | null;
  minRemainingShelfLifeDays: number | null;
  shippingInstructions: string | null;
  deliveryAddress: string | null;
  carrier: string | null;
  notes: string | null;
  lines: SalesOrderLineDraft[];
}

export interface AiExtractResult {
  extractionId: string;
  kind: AiExtractKind;
  documentId: string | null;
  mode: string;
  source: string | null;
  draft: AsnDraft | SalesOrderDraft;
  fields: AiExtractField[];
  confidence: number;
  needsConfirmation: boolean;
  notes: string[];
  expiresAt: string;
}

export interface AiDraftSaved {
  kind: AiExtractKind;
  id: string;
  number: string;
  status: string;
  createdByAi: boolean;
  sourceDocumentId: string | null;
}

export interface StoredDocument {
  id: string;
  title: string;
}

/** CP-3 Extract (docs/AI_HOOKUP.md): upload, read into a draft, and save the draft a person checked. */
@Injectable({ providedIn: 'root' })
export class AiExtractService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  upload(file: File, documentType: string): Observable<StoredDocument> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('documentType', documentType);
    return this.http.post<StoredDocument>(`${this.base}/documents/upload`, form);
  }

  extract(request: { kind: AiExtractKind; documentId?: string | null; text?: string | null; warehouseId: string | null; locale: string }): Observable<AiExtractResult> {
    return this.http.post<AiExtractResult>(`${this.base}/ai/extract`, request);
  }

  saveAsn(extractionId: string, asn: unknown, confirmedByPerson: boolean): Observable<AiDraftSaved> {
    return this.http.post<AiDraftSaved>(`${this.base}/ai/extract/save/asn`, { extractionId, asn, confirmedByPerson });
  }

  saveSalesOrder(extractionId: string, order: unknown, confirmedByPerson: boolean): Observable<AiDraftSaved> {
    return this.http.post<AiDraftSaved>(`${this.base}/ai/extract/save/sales-order`, { extractionId, order, confirmedByPerson });
  }
}
