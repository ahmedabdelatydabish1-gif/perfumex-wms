import { HttpClient, HttpParams } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";

export interface AllocationPreviewItemDto {
  salesOrderLineId: string;
  itemId: string;
  itemSku: string;
  requestedQuantity: number;
  eligibleQuantity: number;
  locationId: string;
  locationCode: string;
  batchId?: string;
  batchNumber?: string;
  expiryDate?: string;
  remainingShelfLifeDays: number;
  strategyUsed: string;
  stockBalanceId?: string | null;
  /** Why less than requested was found (tasks20 T126, T127). */
  note?: string | null;
}

export interface AllocationDto {
  id: string;
  salesOrderId: string;
  salesOrderLineId: string;
  warehouseId: string;
  locationId: string;
  locationCode: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  allocatedQuantity: number;
  status: string;
  strategyUsed: string;
  batchNumber?: string;
  batchExpiryDate?: string;
  notes?: string;
}

export interface WaveDto {
  id: string;
  waveNumber: string;
  warehouseId: string;
  pickingMethod: string;
  status: string;
  priority: number;
  assignedTeam?: string;
  totalQuantity: number;
  totalOrders: number;
  totalLines: number;
  releasedAt?: string;
  orders?: WaveOrderDto[];
}

export interface WaveOrderDto {
  id: string;
  salesOrderId: string;
  orderNumber: string;
  sequenceOrder: number;
  status: string;
}

export interface PickingTaskDto {
  id: string;
  taskNumber: string;
  warehouseId: string;
  pickingMethod: string;
  zone?: string;
  status: string;
  totalRequestedQuantity: number;
  totalPickedQuantity: number;
  lines: PickingLineDto[];
}

export interface PickingLineDto {
  id: string;
  pickingTaskId: string;
  salesOrderLineId: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  fromLocationId: string;
  fromLocationCode: string;
  fromLocationBarcode: string;
  batchNumber?: string;
  requestedQuantity: number;
  pickedQuantity: number;
  sequenceNumber: number;
  toteBarcode?: string;
  status: string;
}

export interface PackingOrderDto {
  id: string;
  packingOrderNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  status: string;
  totalPackages: number;
  totalWeight: number;
  packages: PackageDto[];
}

export interface PackageDto {
  id: string;
  packingOrderId: string;
  packageBarcode: string;
  packageTypeCode?: string;
  grossWeight: number;
  estimatedWeight: number;
  status: string;
  contents: PackageContentDto[];
}

export interface PackageContentDto {
  id: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  quantity: number;
  batchNumber?: string;
}

export interface KittingTemplateDto {
  id: string;
  templateCode: string;
  name: string;
  outputItemId: string;
  outputItemSku: string;
  outputItemName: string;
  assemblyInstructions?: string;
  components: {
    id: string;
    componentItemId: string;
    componentItemSku: string;
    componentItemName: string;
    quantity: number;
  }[];
}

export interface ShipmentDto {
  id: string;
  shipmentNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  carrier?: string;
  trackingNumber?: string;
  status: string;
  totalPackages: number;
  totalWeight: number;
  shippedAt?: string;
  deliveredAt?: string;
}

@Injectable({ providedIn: "root" })
export class OutboundService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  // Allocation & Reservation
  previewAllocation(orderId: string, strategy?: string): Observable<AllocationPreviewItemDto[]> {
    let params = new HttpParams();
    if (strategy) params = params.set("strategy", strategy);
    return this.http.get<AllocationPreviewItemDto[]>(`${this.baseUrl}/allocations/preview/${orderId}`, { params });
  }

  allocateOrder(request: { salesOrderId: string; preferredStrategy?: string; allowPartial?: boolean; notes?: string }): Observable<AllocationDto[]> {
    return this.http.post<AllocationDto[]>(`${this.baseUrl}/allocations`, request);
  }

  overrideBatch(request: { allocationId: string; newBatchId: string; reason: string }): Observable<AllocationDto> {
    return this.http.post<AllocationDto>(`${this.baseUrl}/allocations/override-batch`, request);
  }

  getAllocationsByOrder(orderId: string): Observable<AllocationDto[]> {
    return this.http.get<AllocationDto[]>(`${this.baseUrl}/allocations/by-order/${orderId}`);
  }

  deallocateOrder(orderId: string, reason: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/allocations/deallocate/${orderId}?reason=${encodeURIComponent(reason)}`, {});
  }

  // Waves
  createWave(request: { warehouseId: string; pickingMethod: number; salesOrderIds: string[]; priority?: number; assignedTeam?: string }): Observable<WaveDto> {
    return this.http.post<WaveDto>(`${this.baseUrl}/waves`, request);
  }

  releaseWave(waveId: string): Observable<WaveDto> {
    return this.http.post<WaveDto>(`${this.baseUrl}/waves/${waveId}/release`, {});
  }

  getWaves(warehouseId: string, status?: number): Observable<WaveDto[]> {
    let params = new HttpParams().set("warehouseId", warehouseId);
    if (status !== undefined) params = params.set("status", status);
    return this.http.get<WaveDto[]>(`${this.baseUrl}/waves`, { params });
  }

  // Picking
  getPickingTasks(warehouseId: string): Observable<PickingTaskDto[]> {
    return this.http.get<PickingTaskDto[]>(`${this.baseUrl}/picking/tasks`, { params: { warehouseId } });
  }

  getPickingTaskById(taskId: string): Observable<PickingTaskDto> {
    return this.http.get<PickingTaskDto>(`${this.baseUrl}/picking/tasks/${taskId}`);
  }

  recordScanPick(request: { pickingTaskId: string; pickingLineId: string; scannedLocationBarcode: string; scannedItemBarcode: string; quantity: number }): Observable<PickingLineDto> {
    return this.http.post<PickingLineDto>(`${this.baseUrl}/picking/scan`, request);
  }

  recordShortPick(request: { pickingTaskId: string; pickingLineId: string; pickedQuantity: number; reason: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/picking/short-pick`, request);
  }

  completePickingTask(taskId: string): Observable<PickingTaskDto> {
    return this.http.post<PickingTaskDto>(`${this.baseUrl}/picking/tasks/${taskId}/complete`, {});
  }

  // Packing
  getOrCreatePackingOrder(salesOrderId: string, packingStation?: string): Observable<PackingOrderDto> {
    let params = new HttpParams();
    if (packingStation) params = params.set("packingStation", packingStation);
    return this.http.get<PackingOrderDto>(`${this.baseUrl}/packing/order-by-sales-order/${salesOrderId}`, { params });
  }

  createPackage(request: { packingOrderId: string; packageTypeId?: string; estimatedWeight: number }): Observable<PackageDto> {
    return this.http.post<PackageDto>(`${this.baseUrl}/packing/packages`, request);
  }

  packItem(request: { packageId: string; scannedBarcode: string; quantity: number }): Observable<PackageDto> {
    return this.http.post<PackageDto>(`${this.baseUrl}/packing/pack-item`, request);
  }

  sealPackage(request: { packageId: string; actualWeight: number }): Observable<PackageDto> {
    return this.http.post<PackageDto>(`${this.baseUrl}/packing/seal-package`, request);
  }

  completePackingOrder(id: string): Observable<PackingOrderDto> {
    return this.http.post<PackingOrderDto>(`${this.baseUrl}/packing/orders/${id}/complete`, {});
  }

  // Kitting
  getKittingTemplates(): Observable<KittingTemplateDto[]> {
    return this.http.get<KittingTemplateDto[]>(`${this.baseUrl}/kitting/templates`);
  }

  executeKitting(request: { kittingTemplateId: string; warehouseId: string; sourceLocationId: string; targetLocationId: string; quantityToProduce: number }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/kitting/execute`, request);
  }

  // Shipments & Dispatch
  getShipments(warehouseId: string): Observable<ShipmentDto[]> {
    return this.http.get<ShipmentDto[]>(`${this.baseUrl}/shipments`, { params: { warehouseId } });
  }

  createShipment(request: { salesOrderId: string; warehouseId: string; carrier?: string }): Observable<ShipmentDto> {
    return this.http.post<ShipmentDto>(`${this.baseUrl}/shipments`, request);
  }

  dispatchShipment(request: { shipmentId: string; vehicleNumber: string; driverName: string; driverPhone?: string; sealNumber?: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/dispatch`, request);
  }

  startLoadingSession(request: { shipmentId: string; vehicleNumber: string; totalExpectedPackages: number }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/dispatch/loading-sessions`, request);
  }

  scanLoadingPackage(request: { loadingSessionId: string; scannedPackageBarcode: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/dispatch/loading-sessions/scan`, request);
  }

  confirmDelivery(request: { shipmentId: string; status: string; receivedBy?: string; proofOfDeliveryNotes?: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/dispatch/deliveries/confirm`, request);
  }
}
