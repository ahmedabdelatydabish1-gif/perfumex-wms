import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface StockOverviewItem {
  balanceId: string;
  itemId: string;
  itemSku: string;
  itemNameEn: string;
  itemNameAr?: string;
  brandId?: string;
  brandName?: string;
  productVariantId?: string;
  variantSku?: string;
  warehouseId: string;
  warehouseName: string;
  locationId: string;
  locationBarcode: string;
  batchId?: string;
  batchNumber?: string;
  expiryDate?: string;
  serialId?: string;
  serialNumber?: string;
  uomId: string;
  uomCode: string;
  stockStatusId: string;
  stockStatusCode: string;
  stockStatusName: string;
  isAvailableStatus: boolean;
  productConditionId?: string;
  conditionName?: string;
  onHandQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  quarantinedQuantity: number;
  damagedQuantity: number;
  inTransitQuantity: number;
}

export interface StockLedgerItem {
  id: string;
  transactionId: string;
  transactionNumber: string;
  transactionType: string;
  documentRef?: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  brandId?: string;
  brandName?: string;
  productVariantId?: string;
  variantSku?: string;
  warehouseId: string;
  warehouseName: string;
  locationId: string;
  locationBarcode: string;
  batchId?: string;
  batchNumber?: string;
  serialId?: string;
  serialNumber?: string;
  stockStatusId: string;
  stockStatusCode: string;
  uomId: string;
  uomCode: string;
  quantityDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  timestamp: string;
  userId?: string;
  reason?: string;
  approvalRef?: string;
  isReversal: boolean;
  reversedLedgerId?: string;
  notes?: string;
}

export interface BatchItem {
  id: string;
  number: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  brandId?: string;
  brandName?: string;
  supplierId?: string;
  supplierName?: string;
  manufacturerId?: string;
  manufacturerName?: string;
  supplierBatchCode?: string;
  internalBatchCode?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  receivingDate?: string;
  qcStatus: string;
  status: string;
  isExpired: boolean;
  notes?: string;
}

export interface BrandBatchRule {
  id: string;
  brandId: string;
  brandName: string;
  pattern: string;
  format: string;
  description?: string;
  mfgExtractionRule?: string;
  expiryExtractionRule?: string;
  version: string;
  effectiveDate: string;
  reviewStatus: string;
  reviewedBy?: string;
  reviewedAt?: string;
  notes?: string;
}

export interface BatchParseResult {
  success: boolean;
  batchCode: string;
  ruleVersion: string;
  extractedMfgDate?: string;
  extractedExpiryDate?: string;
  matchedPattern?: string;
  message?: string;
  requiresUserConfirmation: boolean;
}

export interface BatchTraceabilityNode {
  stage: string;
  timestamp: string;
  documentRef?: string;
  location?: string;
  quantity: number;
  details?: string;
  userId?: string;
}

export interface BatchTraceability {
  batch: BatchItem;
  totalReceived: number;
  totalOnHand: number;
  totalDispatched: number;
  traceabilityTimeline: BatchTraceabilityNode[];
}

export interface SerialItem {
  id: string;
  number: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  productVariantId?: string;
  variantSku?: string;
  batchId?: string;
  batchNumber?: string;
  receiptRef?: string;
  warehouseId?: string;
  warehouseName?: string;
  locationId?: string;
  locationBarcode?: string;
  status: string;
  notes?: string;
}

export interface SerialTimeline {
  serial: SerialItem;
  history: Array<{
    movementId: string;
    type: string;
    timestamp: string;
    documentRef?: string;
    fromLocation?: string;
    toLocation?: string;
    fromStatus?: string;
    toStatus?: string;
    userId?: string;
    reason?: string;
  }>;
}

export interface AgingBucket {
  bucketName: string;
  batchCount: number;
  totalQuantity: number;
  totalEstimatedValue: number;
}

export interface ExpiryDashboard {
  totalActiveBatches: number;
  expiredBatchesCount: number;
  criticalBatchesCount: number;
  totalExpiredQuantity: number;
  totalCriticalQuantity: number;
  buckets: AgingBucket[];
  expiringSoonBatches: BatchItem[];
}

export interface FefoRecommendation {
  batchId: string;
  batchNumber: string;
  expiryDate?: string;
  daysToExpiry: number;
  availableQuantity: number;
  locationId: string;
  locationBarcode: string;
  allocationPriority: number;
}

export interface PackagingUnitItem {
  id: string;
  type: string;
  barcode: string;
  parentId?: string;
  parentBarcode?: string;
  childUnitsCount: number;
  itemId?: string;
  itemSku?: string;
  itemName?: string;
  productVariantId?: string;
  variantSku?: string;
  batchId?: string;
  batchNumber?: string;
  quantity: number;
  uomId: string;
  uomCode: string;
  warehouseId: string;
  warehouseName: string;
  locationId: string;
  locationBarcode: string;
  status: string;
  isOpened: boolean;
  openedAt?: string;
  openedByUserId?: string;
  notes?: string;
}

export interface PackagingPolicy {
  warehouseId?: string;
  allowMixedPallets: boolean;
  allowMixedBatches: boolean;
  allowPartialCartonOpening: boolean;
  requireScanToOpen: boolean;
  notes?: string;
}

export interface ReplenishmentRuleItem {
  id: string;
  warehouseId: string;
  warehouseName: string;
  destinationLocationId: string;
  destinationLocationBarcode: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  productVariantId?: string;
  variantSku?: string;
  strategy: string;
  minQuantity: number;
  maxQuantity: number;
  replenishQuantity: number;
  sourceZoneId?: string;
  sourceZoneName?: string;
  sourceLocationId?: string;
  sourceLocationBarcode?: string;
  priority: number;
  isActive: boolean;
  notes?: string;
}

export interface ReplenishmentTaskItem {
  id: string;
  taskNumber: string;
  ruleId?: string;
  strategy: string;
  warehouseId: string;
  warehouseName: string;
  sourceLocationId: string;
  sourceLocationBarcode: string;
  destinationLocationId: string;
  destinationLocationBarcode: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  productVariantId?: string;
  variantSku?: string;
  batchId?: string;
  batchNumber?: string;
  packagingUnitId?: string;
  packagingBarcode?: string;
  requestedQuantity: number;
  completedQuantity: number;
  uomId: string;
  uomCode: string;
  status: string;
  priority: number;
  assignedToUserId?: string;
  createdAt: string;
  completedAt?: string;
  notes?: string;
}

export interface QuarantineItem {
  balanceId: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  warehouseId: string;
  warehouseName: string;
  locationId: string;
  locationBarcode: string;
  batchId?: string;
  batchNumber?: string;
  expiryDate?: string;
  quantity: number;
  uomId: string;
  uomCode: string;
  reason: string;
  quarantinedAt: string;
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api/v1`;

  postTransaction(req: any): Observable<any> {
    return this.http.post(`${this.base}/stock/post`, req);
  }

  reverseTransaction(txId: string, req: { reason: string; notes?: string }): Observable<any> {
    return this.http.post(`${this.base}/stock/reverse/${txId}`, req);
  }

  getAvailable(warehouseId: string, locationId: string, itemId: string): Observable<{ availableQuantity: number }> {
    const params = new HttpParams().set('warehouseId', warehouseId).set('locationId', locationId).set('itemId', itemId);
    return this.http.get<{ availableQuantity: number }>(`${this.base}/stock/available`, { params });
  }

  getStockOverview(filter: any): Observable<PagedResult<StockOverviewItem>> {
    let params = new HttpParams();
    Object.keys(filter || {}).forEach((k) => {
      if (filter[k] !== undefined && filter[k] !== null && filter[k] !== '') {
        params = params.set(k, filter[k]);
      }
    });
    return this.http.get<PagedResult<StockOverviewItem>>(`${this.base}/stock/overview`, { params });
  }

  getStockLedger(filter: any): Observable<PagedResult<StockLedgerItem>> {
    let params = new HttpParams();
    Object.keys(filter || {}).forEach((k) => {
      if (filter[k] !== undefined && filter[k] !== null && filter[k] !== '') {
        params = params.set(k, filter[k]);
      }
    });
    return this.http.get<PagedResult<StockLedgerItem>>(`${this.base}/stock/ledger`, { params });
  }

  requestStatusChange(req: { stockBalanceId: string; toStockStatusId: string; quantity: number; reason: string; notes?: string }): Observable<any> {
    return this.http.post(`${this.base}/stock/status-change/request`, req);
  }

  reviewStatusChange(id: string, req: { approve: boolean; rejectionReason?: string; notes?: string }): Observable<any> {
    return this.http.post(`${this.base}/stock/status-change/${id}/review`, req);
  }

  getQuarantineStock(warehouseId?: string): Observable<QuarantineItem[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    return this.http.get<QuarantineItem[]>(`${this.base}/stock/quarantine`, { params });
  }

  getBatches(params?: any): Observable<PagedResult<BatchItem>> {
    return this.http.get<PagedResult<BatchItem>>(`${this.base}/batches`, { params });
  }

  createBatch(req: any): Observable<BatchItem> {
    return this.http.post<BatchItem>(`${this.base}/batches`, req);
  }

  getBatchTraceability(batchId: string): Observable<BatchTraceability> {
    return this.http.get<BatchTraceability>(`${this.base}/batches/${batchId}/traceability`);
  }

  getBrandRules(brandId?: string): Observable<BrandBatchRule[]> {
    let params = new HttpParams();
    if (brandId) params = params.set('brandId', brandId);
    return this.http.get<BrandBatchRule[]>(`${this.base}/batches/rules`, { params });
  }

  createBrandRule(req: any): Observable<BrandBatchRule> {
    return this.http.post<BrandBatchRule>(`${this.base}/batches/rules`, req);
  }

  reviewBrandRule(id: string, approve: boolean, notes?: string): Observable<void> {
    let params = new HttpParams().set('approve', approve);
    if (notes) params = params.set('notes', notes);
    return this.http.post<void>(`${this.base}/batches/rules/${id}/review`, null, { params });
  }

  parseBatchCode(brandId: string, batchCode: string): Observable<BatchParseResult> {
    return this.http.post<BatchParseResult>(`${this.base}/batches/parse-code`, { brandId, batchCode });
  }

  getSerials(params?: any): Observable<PagedResult<SerialItem>> {
    return this.http.get<PagedResult<SerialItem>>(`${this.base}/serials`, { params });
  }

  registerSerial(req: any): Observable<SerialItem> {
    return this.http.post<SerialItem>(`${this.base}/serials`, req);
  }

  getSerialTimeline(serialNumber: string): Observable<SerialTimeline> {
    return this.http.get<SerialTimeline>(`${this.base}/serials/${serialNumber}/tracking`);
  }

  getExpiryDashboard(warehouseId?: string): Observable<ExpiryDashboard> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    return this.http.get<ExpiryDashboard>(`${this.base}/expiry/dashboard`, { params });
  }

  getFefoRecommendations(itemId: string, requiredQuantity: number, warehouseId?: string): Observable<FefoRecommendation[]> {
    let params = new HttpParams().set('itemId', itemId).set('requiredQuantity', requiredQuantity);
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    return this.http.get<FefoRecommendation[]>(`${this.base}/expiry/fefo`, { params });
  }

  runDailyExpiryCheck(): Observable<{ expiredBatchesProcessed: number }> {
    return this.http.post<{ expiredBatchesProcessed: number }>(`${this.base}/expiry/run-daily-check`, null);
  }

  getPackagingUnits(params?: any): Observable<PagedResult<PackagingUnitItem>> {
    return this.http.get<PagedResult<PackagingUnitItem>>(`${this.base}/packaging-units`, { params });
  }

  createPallet(req: any): Observable<PackagingUnitItem> {
    return this.http.post<PackagingUnitItem>(`${this.base}/packaging-units/pallet`, req);
  }

  addCartonToPallet(palletId: string, req: any): Observable<PackagingUnitItem> {
    return this.http.post<PackagingUnitItem>(`${this.base}/packaging-units/${palletId}/add-carton`, req);
  }

  openCarton(req: { barcode: string; partialQuantity: number; reason: string }): Observable<PackagingUnitItem> {
    return this.http.post<PackagingUnitItem>(`${this.base}/packaging-units/open-carton`, req);
  }

  movePackagingUnit(req: { barcode: string; targetWarehouseId: string; targetLocationId: string; reason?: string }): Observable<PackagingUnitItem> {
    return this.http.post<PackagingUnitItem>(`${this.base}/packaging-units/move`, req);
  }

  getPackagingPolicy(warehouseId?: string): Observable<PackagingPolicy> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    return this.http.get<PackagingPolicy>(`${this.base}/packaging-units/policy`, { params });
  }

  updatePackagingPolicy(policy: PackagingPolicy): Observable<PackagingPolicy> {
    return this.http.put<PackagingPolicy>(`${this.base}/packaging-units/policy`, policy);
  }

  getReplenishmentRules(params?: any): Observable<PagedResult<ReplenishmentRuleItem>> {
    return this.http.get<PagedResult<ReplenishmentRuleItem>>(`${this.base}/replenishment/rules`, { params });
  }

  createReplenishmentRule(req: any): Observable<ReplenishmentRuleItem> {
    return this.http.post<ReplenishmentRuleItem>(`${this.base}/replenishment/rules`, req);
  }

  evaluateReplenishment(warehouseId: string, strategy?: string): Observable<ReplenishmentTaskItem[]> {
    let params = new HttpParams().set('warehouseId', warehouseId);
    if (strategy) params = params.set('strategy', strategy);
    return this.http.post<ReplenishmentTaskItem[]>(`${this.base}/replenishment/evaluate`, null, { params });
  }

  getReplenishmentTasks(params?: any): Observable<PagedResult<ReplenishmentTaskItem>> {
    return this.http.get<PagedResult<ReplenishmentTaskItem>>(`${this.base}/replenishment/tasks`, { params });
  }

  executeReplenishmentTask(req: {
    taskId: string;
    scannedSourceLocation: string;
    scannedItemOrBarcode: string;
    scannedDestinationLocation: string;
    actualQuantity: number;
    batchId?: string;
    notes?: string;
  }): Observable<ReplenishmentTaskItem> {
    return this.http.post<ReplenishmentTaskItem>(`${this.base}/replenishment/tasks/execute`, req);
  }
}
