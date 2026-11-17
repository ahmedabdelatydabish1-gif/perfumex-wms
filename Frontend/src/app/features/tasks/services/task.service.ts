import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface WarehouseTaskDto {
  id: string;
  taskNumber: string;
  warehouseId: string;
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
  private readonly base = `${environment.apiBaseUrl}/api/v1`;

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
  getPutawayTasks(warehouseId: string, status?: string): Observable<PutawayTaskDto[]> {
    let params = new HttpParams().set('warehouseId', warehouseId);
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

  getInternalTransfers(warehouseId: string): Observable<InternalTransferDto[]> {
    return this.http.get<InternalTransferDto[]>(`${this.base}/transfers/internal`, { params: new HttpParams().set('warehouseId', warehouseId) });
  }

  getInterWarehouseTransfers(warehouseId?: string, status?: string): Observable<InterWarehouseTransferDto[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('sourceWarehouseId', warehouseId);
    if (status) params = params.set('status', status);
    return this.http.get<InterWarehouseTransferDto[]>(`${this.base}/transfers/inter-warehouse`, { params });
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
