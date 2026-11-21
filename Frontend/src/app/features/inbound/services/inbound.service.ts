import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface AsnDto {
  id: string;
  asnNumber: string;
  supplierId: string;
  supplierName?: string;
  poReference?: string;
  expectedArrivalDate: string;
  warehouseId: string;
  warehouseName?: string;
  vehicleInfo?: string;
  shippingReference?: string;
  carrierName?: string;
  status: string;
  notes?: string;
  arrivedAt?: string;
  completedAt?: string;
  lines: AsnLineDto[];
}

export interface AsnLineDto {
  id: string;
  asnId: string;
  itemId: string;
  itemSku?: string;
  itemName?: string;
  productVariantId?: string;
  expectedQuantity: number;
  receivedQuantity: number;
  uomId: string;
  uomCode?: string;
  expectedBatchCode?: string;
  expectedExpiryDate?: string;
  notes?: string;
}

export interface InboundAppointmentDto {
  id: string;
  appointmentNumber: string;
  asnId?: string;
  asnNumber?: string;
  warehouseId: string;
  warehouseName?: string;
  dockLocationId: string;
  dockBarcode?: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  vehicleInfo?: string;
  driverName?: string;
  driverContact?: string;
  expectedPallets: number;
  expectedCartons: number;
  assignedTeam?: string;
  status: string;
  notes?: string;
}

export interface ReceivingSessionDto {
  id: string;
  sessionNumber: string;
  warehouseId: string;
  warehouseName?: string;
  asnId?: string;
  appointmentId?: string;
  receivingLocationId?: string;
  receivingLocationBarcode?: string;
  isUnplanned: boolean;
  status: string;
  startedAt: string;
}

export interface GrnLineDto {
  id: string;
  grnId: string;
  itemId: string;
  itemSku?: string;
  itemName?: string;
  expectedQuantity: number;
  receivedQuantity: number;
  uomId: string;
  uomCode?: string;
  batchId?: string;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  serialId?: string;
  serialNumber?: string;
  destinationLocationBarcode?: string;
  notes?: string;
}

export interface ReceivingVarianceDto {
  id: string;
  grnId: string;
  itemId: string;
  itemSku?: string;
  expectedQuantity: number;
  receivedQuantity: number;
  varianceType: string;
  varianceQuantity: number;
  requiresApproval: boolean;
  approvalStatus: string;
  notes?: string;
}

export interface GrnDto {
  id: string;
  grnNumber: string;
  warehouseId: string;
  warehouseName?: string;
  supplierId?: string;
  supplierName?: string;
  asnId?: string;
  asnNumber?: string;
  receivingSessionId?: string;
  poReference?: string;
  isUnplanned: boolean;
  receivedAt: string;
  postingStatus: string;
  postedStockTransactionId?: string;
  notes?: string;
  lines: GrnLineDto[];
  variances: ReceivingVarianceDto[];
}

export interface CrossDockOrderDto {
  id: string;
  crossDockNumber: string;
  grnId: string;
  grnNumber?: string;
  salesOrderId: string;
  itemId: string;
  itemSku?: string;
  itemName?: string;
  quantity: number;
  uomCode?: string;
  stagingLocationBarcode?: string;
  requiresQcPass: boolean;
  qcPassed: boolean;
  status: string;
  notes?: string;
}

export interface ConfirmDispatchSupplierReturnRequest {
  supplierId?: string | null;
  notes?: string | null;
}

export interface SupplierReturnDto {
  id: string;
  returnNumber: string;
  supplierId: string;
  supplierName?: string;
  warehouseId: string;
  warehouseName?: string;
  originalGrnId?: string;
  originalGrnNumber?: string;
  reasonCode: string;
  status: string;
  approvedByUserId?: string;
  approvedAt?: string;
  postedStockTransactionId?: string;
  notes?: string;
  lines: Array<{
    id: string;
    itemId: string;
    itemSku?: string;
    itemName?: string;
    quantity: number;
    uomCode?: string;
    batchNumber?: string;
    serialNumber?: string;
    reason?: string;
    isPicked: boolean;
  }>;
}

@Injectable({ providedIn: 'root' })
export class InboundService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  // ASN
  createAsn(req: any): Observable<AsnDto> {
    return this.http.post<AsnDto>(`${this.base}/asns`, req);
  }

  getAsns(warehouseId?: string, status?: string): Observable<AsnDto[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    if (status) params = params.set('status', status);
    return this.http.get<AsnDto[]>(`${this.base}/asns`, { params });
  }

  getAsnById(id: string): Observable<AsnDto> {
    return this.http.get<AsnDto>(`${this.base}/asns/${id}`);
  }

  transitionAsnStatus(id: string, status: string): Observable<AsnDto> {
    let params = new HttpParams().set('status', status);
    return this.http.patch<AsnDto>(`${this.base}/asns/${id}/status`, null, { params });
  }

  // Appointments
  scheduleAppointment(req: any): Observable<InboundAppointmentDto> {
    return this.http.post<InboundAppointmentDto>(`${this.base}/inbound-appointments`, req);
  }

  getAppointments(warehouseId?: string, startDate?: string, endDate?: string): Observable<InboundAppointmentDto[]> {
    let params = new HttpParams();
    if (warehouseId && warehouseId !== '00000000-0000-0000-0000-000000000001') {
      params = params.set('warehouseId', warehouseId);
    }
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<InboundAppointmentDto[]>(`${this.base}/inbound-appointments`, { params });
  }

  markAppointmentArrived(id: string): Observable<InboundAppointmentDto> {
    return this.http.post<InboundAppointmentDto>(`${this.base}/inbound-appointments/${id}/arrived`, null);
  }

  convertAppointmentToReceiving(id: string, receivingLocationId?: string): Observable<ReceivingSessionDto> {
    let params = new HttpParams();
    if (receivingLocationId) params = params.set('receivingLocationId', receivingLocationId);
    return this.http.post<ReceivingSessionDto>(`${this.base}/inbound-appointments/${id}/convert-to-receiving`, null, { params });
  }

  // Receiving & GRN
  startSession(req: any): Observable<ReceivingSessionDto> {
    return this.http.post<ReceivingSessionDto>(`${this.base}/receiving/sessions`, req);
  }

  scanLine(req: any): Observable<GrnLineDto> {
    return this.http.post<GrnLineDto>(`${this.base}/receiving/scan-line`, req);
  }

  postGrn(req: any): Observable<GrnDto> {
    return this.http.post<GrnDto>(`${this.base}/receiving/grn/post`, req);
  }

  getGrnById(id: string): Observable<GrnDto> {
    return this.http.get<GrnDto>(`${this.base}/receiving/grn/${id}`);
  }

  getGrns(warehouseId?: string): Observable<GrnDto[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    return this.http.get<GrnDto[]>(`${this.base}/receiving/grn`, { params });
  }

  reviewVariance(id: string, approve: boolean, rejectionReason?: string): Observable<void> {
    let params = new HttpParams().set('approve', approve);
    if (rejectionReason) params = params.set('rejectionReason', rejectionReason);
    return this.http.post<void>(`${this.base}/receiving/variances/${id}/review`, null, { params });
  }

  // Cross-Dock
  createCrossDock(req: any): Observable<CrossDockOrderDto> {
    return this.http.post<CrossDockOrderDto>(`${this.base}/cross-dock`, req);
  }

  getCrossDocks(grnId?: string): Observable<CrossDockOrderDto[]> {
    let params = new HttpParams();
    if (grnId) params = params.set('grnId', grnId);
    return this.http.get<CrossDockOrderDto[]>(`${this.base}/cross-dock`, { params });
  }

  passCrossDockQc(id: string): Observable<CrossDockOrderDto> {
    return this.http.post<CrossDockOrderDto>(`${this.base}/cross-dock/${id}/pass-qc`, null);
  }

  // Supplier Returns
  createSupplierReturn(req: any): Observable<SupplierReturnDto> {
    return this.http.post<SupplierReturnDto>(`${this.base}/supplier-returns`, req);
  }

  getSupplierReturns(warehouseId?: string): Observable<SupplierReturnDto[]> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouseId', warehouseId);
    return this.http.get<SupplierReturnDto[]>(`${this.base}/supplier-returns`, { params });
  }

  approveSupplierReturn(id: string): Observable<SupplierReturnDto> {
    return this.http.post<SupplierReturnDto>(`${this.base}/supplier-returns/${id}/approve`, null);
  }

  confirmDispatchSupplierReturn(id: string, req?: ConfirmDispatchSupplierReturnRequest): Observable<SupplierReturnDto> {
    return this.http.post<SupplierReturnDto>(`${this.base}/supplier-returns/${id}/confirm-dispatch`, req ?? {});
  }
}
