import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface SalesOrderLineDto {
  id: string;
  lineNumber: number;
  itemId: string;
  itemSku: string;
  itemName: string;
  productVariantId?: string;
  variantName?: string;
  orderedQuantity: number;
  allocatedQuantity: number;
  pickedQuantity: number;
  shippedQuantity: number;
  uomId: string;
  uomCode: string;
  specificBatchNumber?: string;
  minRemainingShelfLifeDays: number;
  notes?: string;
  status: string;
  unitPrice?: number;
  netAmount?: number;
  vatAmount?: number;
  lineTotal?: number;
}

export interface SalesOrderDto {
  id: string;
  orderNumber: string;
  externalReference?: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  warehouseId: string;
  warehouseName: string;
  orderDate: string;
  requestedDeliveryDate?: string;
  status: string;
  priority: string;
  batchRequirement: string;
  requiredBatchNumber?: string;
  minRemainingShelfLifeDays: number;
  shippingInstructions?: string;
  deliveryAddress?: string;
  carrier?: string;
  totalQuantity: number;
  allocatedQuantity: number;
  pickedQuantity: number;
  shippedQuantity: number;
  notes?: string;
  lines: SalesOrderLineDto[];
  currencyCode?: string;
  vatRate?: number;
  subtotal?: number;
  vatTotal?: number;
  grandTotal?: number;
  /** tasks20 T124, T125 */
  creditHold?: boolean;
  creditExposure?: number | null;
  creditLimitAtCheck?: number | null;
  creditReleasedBy?: string | null;
  creditReleasedAt?: string | null;
  creditReleaseReason?: string | null;
}

export interface CreateSalesOrderLineRequest {
  itemId: string;
  quantity: number;
  uomId: string;
  productVariantId?: string;
  specificBatchNumber?: string;
  minRemainingShelfLifeDays?: number;
  notes?: string;
  /** Per unit, in the order currency (tasks20 T122). Left out: the item's list price. */
  unitPrice?: number;
}

export interface CreateSalesOrderRequest {
  customerId: string;
  warehouseId: string;
  orderDate?: string;
  requestedDeliveryDate?: string;
  priority?: string;
  externalReference?: string;
  batchRequirement?: string;
  requiredBatchNumber?: string;
  minRemainingShelfLifeDays?: number;
  shippingInstructions?: string;
  deliveryAddress?: string;
  carrier?: string;
  notes?: string;
  lines: CreateSalesOrderLineRequest[];
}

@Injectable({ providedIn: 'root' })
export class SalesOrderService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/sales-orders`;

  getOrders(filter?: {
    customerId?: string;
    warehouseId?: string;
    status?: string;
    priority?: string;
    externalReference?: string;
    searchTerm?: string;
  }): Observable<SalesOrderDto[]> {
    let params = new HttpParams();
    if (filter?.customerId) params = params.set('customerId', filter.customerId);
    if (filter?.warehouseId) params = params.set('warehouseId', filter.warehouseId);
    if (filter?.status) params = params.set('status', filter.status);
    if (filter?.priority) params = params.set('priority', filter.priority);
    if (filter?.externalReference) params = params.set('externalReference', filter.externalReference);
    if (filter?.searchTerm) params = params.set('searchTerm', filter.searchTerm);

    return this.http.get<SalesOrderDto[]>(this.base, { params });
  }

  getOrderById(id: string): Observable<SalesOrderDto> {
    return this.http.get<SalesOrderDto>(`${this.base}/${id}`);
  }

  createOrder(req: CreateSalesOrderRequest): Observable<SalesOrderDto> {
    return this.http.post<SalesOrderDto>(this.base, req);
  }

  confirmOrder(id: string): Observable<SalesOrderDto> {
    return this.http.post<SalesOrderDto>(`${this.base}/${id}/confirm`, null);
  }

  /** Releases a credit hold with a reason and confirms the order (tasks20 T125). */
  releaseCredit(id: string, reason: string): Observable<SalesOrderDto> {
    return this.http.post<SalesOrderDto>(`${this.base}/${id}/credit-release`, { reason });
  }

  cancelOrder(id: string, reason: string): Observable<SalesOrderDto> {
    return this.http.post<SalesOrderDto>(`${this.base}/${id}/cancel`, null, {
      params: new HttpParams().set('reason', reason),
    });
  }
}
