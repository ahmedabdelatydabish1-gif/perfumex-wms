import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface WarehouseTaskDto {
  id: string;
  taskNumber: string;
  warehouseId: string;
  zoneName?: string;
  type: string;
  status: string;
  priority: string;
  sourceLocationBarcode?: string;
  destinationLocationBarcode?: string;
  itemSku?: string;
  itemName?: string;
  quantity: number;
  uomCode?: string;
  assignedUserId?: string;
  assignedUserName?: string;
  startedAt?: string;
  completedAt?: string;
  failureReason?: string;
  isBlocked: boolean;
}

export interface PutawayTaskDto {
  id: string;
  warehouseTaskId: string;
  taskNumber: string;
  sourceLocationBarcode: string;
  suggestedDestinationLocationBarcode: string;
  actualDestinationLocationBarcode?: string;
  itemSku: string;
  itemName: string;
  quantity: number;
  isOverridden: boolean;
  overrideReason?: string;
  status: string;
}

export interface InternalTransferDto {
  id: string;
  transferNumber: string;
  warehouseId: string;
  sourceLocationBarcode: string;
  destinationLocationBarcode: string;
  itemSku: string;
  itemName: string;
  quantity: number;
  status: string;
  reasonCode: string;
  batchId?: string;
  batchNumber?: string;
}

export interface ItemOption {
  id: string;
  sku: string;
  nameEn?: string;
  nameAr?: string;
  brandName?: string;
  baseUomId: string;
}

export interface LocationOption {
  id: string;
  code: string;
  name: string;
  barcode: string;
}

export interface BatchOption {
  id: string;
  number: string;
  expiryDate?: string;
  status: string;
  isExpired: boolean;
}

export interface InterWarehouseTransferDto {
  id: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  destinationWarehouseId: string;
  destinationWarehouseName: string;
  status: string;
  shippingCarrier?: string;
  trackingNumber?: string;
  inboundAsnNumber?: string;
  grnNumber?: string;
  qcStatus?: string;
  lines: Array<{
    id: string;
    itemSku: string;
    itemName: string;
    requestedQuantity: number;
    shippedQuantity: number;
    receivedQuantity: number;
    status: string;
  }>;
  variances: Array<{
    id: string;
    itemSku: string;
    shippedQuantity: number;
    receivedQuantity: number;
    varianceQuantity: number;
    investigationStatus: string;
  }>;
}

export interface WarehouseExceptionDto {
  id: string;
  exceptionNumber: string;
  warehouseId: string;
  exceptionType: string;
  severity: string;
  description: string;
  status: string;
  resolutionAction?: string;
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  // Warehouse Tasks
  getMyTasks(userId: string): Observable<WarehouseTaskDto[]> {
    return this.http.get<WarehouseTaskDto[]>(`${this.base}/tasks/my-tasks`, { params: new HttpParams().set('userId', userId) });
  }

  getSupervisorQueue(warehouseId: string, type?: string, priority?: string, status?: string): Observable<WarehouseTaskDto[]> {
    let params = new HttpParams().set('warehouseId', warehouseId);
    if (type) params = params.set('type', type);
    if (priority) params = params.set('priority', priority);
    if (status) params = params.set('status', status);
    return this.http.get<WarehouseTaskDto[]>(`${this.base}/tasks/supervisor-queue`, { params });
  }

  acceptTask(id: string): Observable<WarehouseTaskDto> {
    return this.http.post<WarehouseTaskDto>(`${this.base}/tasks/${id}/accept`, null);
  }

  startTask(id: string): Observable<WarehouseTaskDto> {
    return this.http.post<WarehouseTaskDto>(`${this.base}/tasks/${id}/start`, null);
  }

  pauseTask(id: string, reason?: string): Observable<WarehouseTaskDto> {
    let params = new HttpParams();
    if (reason) params = params.set('reason', reason);
    return this.http.post<WarehouseTaskDto>(`${this.base}/tasks/${id}/pause`, null, { params });
  }

  completeTask(id: string): Observable<WarehouseTaskDto> {
    return this.http.post<WarehouseTaskDto>(`${this.base}/tasks/${id}/complete`, null);
  }

  failTask(req: { taskId: string; reason: string }): Observable<WarehouseTaskDto> {
    return this.http.post<WarehouseTaskDto>(`${this.base}/tasks/fail`, req);
  }

  assignTask(req: { taskId: string; userId: string; reason?: string }): Observable<WarehouseTaskDto> {
    return this.http.post<WarehouseTaskDto>(`${this.base}/tasks/assign`, req);
  }

  // Putaway
  getPutawayTasks(warehouseId?: string | null, status?: string): Observable<PutawayTaskDto[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    if (status) params = params.set('status', status);
    return this.http.get<PutawayTaskDto[]>(`${this.base}/putaway`, { params });
  }

  executePutawayScan(req: any): Observable<PutawayTaskDto> {
    return this.http.post<PutawayTaskDto>(`${this.base}/putaway/execute-scan`, req);
  }

  // Transfers
  relocateStock(req: any): Observable<InternalTransferDto> {
    return this.http.post<InternalTransferDto>(`${this.base}/transfers/relocate`, req);
  }

  getWarehouseLocations(warehouseId: string): Observable<{ items: LocationOption[] }> {
    const params = new HttpParams().set('warehouseId', warehouseId).set('pageSize', '500');
    return this.http.get<{ items: LocationOption[] }>(`${this.base}/locations`, { params });
  }

  searchItemsForTransfer(search: string): Observable<{ items: ItemOption[] }> {
    const params = new HttpParams().set('search', search).set('pageSize', '20');
    return this.http.get<{ items: ItemOption[] }>(`${this.base}/items`, { params });
  }

  getItemBatches(itemId: string): Observable<BatchOption[]> {
    return this.http.get<BatchOption[]>(`${this.base}/batches/by-item/${itemId}`);
  }

  getAvailableStock(warehouseId: string, locationId: string, itemId: string, batchId?: string): Observable<number> {
    let params = new HttpParams().set('warehouseId', warehouseId).set('locationId', locationId).set('itemId', itemId);
    if (batchId) params = params.set('batchId', batchId);
    return this.http.get<number>(`${this.base}/stock/available`, { params });
  }

  getInternalTransfers(warehouseId: string): Observable<InternalTransferDto[]> {
    return this.http.get<InternalTransferDto[]>(`${this.base}/transfers/internal`, { params: new HttpParams().set('warehouseId', warehouseId) });
  }

  getInterWarehouseTransfers(warehouseId?: string | null, status?: string): Observable<InterWarehouseTransferDto[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('sourceWarehouseId', warehouseId);
    if (status) params = params.set('status', status);
    return this.http.get<InterWarehouseTransferDto[]>(`${this.base}/transfers/inter-warehouse`, { params });
  }

  approveTransfer(id: string): Observable<InterWarehouseTransferDto> {
    return this.http.post<InterWarehouseTransferDto>(`${this.base}/transfers/inter-warehouse/${id}/approve`, null);
  }

  dispatchTransfer(id: string, carrier?: string, tracking?: string): Observable<InterWarehouseTransferDto> {
    let params = new HttpParams();
    if (carrier) params = params.set('carrier', carrier);
    if (tracking) params = params.set('tracking', tracking);
    return this.http.post<InterWarehouseTransferDto>(`${this.base}/transfers/inter-warehouse/${id}/dispatch`, null, { params });
  }

  receiveTransferScan(req: any): Observable<InterWarehouseTransferDto> {
    return this.http.post<InterWarehouseTransferDto>(`${this.base}/transfers/inter-warehouse/receive-scan`, req);
  }

  createInterWarehouseTransfer(req: any): Observable<InterWarehouseTransferDto> {
    return this.http.post<InterWarehouseTransferDto>(`${this.base}/transfers/inter-warehouse`, req);
  }

  reconcileTransferVariance(req: any): Observable<InterWarehouseTransferDto> {
    return this.http.post<InterWarehouseTransferDto>(`${this.base}/transfers/inter-warehouse/reconcile-variance`, req);
  }

  getWarehouses(): Observable<any> {
    return this.http.get<any>(`${this.base}/warehouses`);
  }

  closeTransfer(id: string): Observable<InterWarehouseTransferDto> {
    return this.http.post<InterWarehouseTransferDto>(`${this.base}/transfers/inter-warehouse/${id}/close`, null);
  }

  // Exceptions
  getExceptions(warehouseId: string, status?: string): Observable<WarehouseExceptionDto[]> {
    let params = new HttpParams().set('warehouseId', warehouseId);
    if (status) params = params.set('status', status);
    return this.http.get<WarehouseExceptionDto[]>(`${this.base}/warehouse-exceptions`, { params });
  }

  resolveException(req: any): Observable<WarehouseExceptionDto> {
    return this.http.post<WarehouseExceptionDto>(`${this.base}/warehouse-exceptions/resolve`, req);
  }
}
