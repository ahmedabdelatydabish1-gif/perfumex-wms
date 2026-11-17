import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ManufacturerDto {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  countryCode?: string | null;
  website?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  isActive: boolean;
}

export interface CreateManufacturerRequest {
  code: string;
  name: string;
  nameAr?: string | null;
  countryCode?: string | null;
  website?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
}

export interface UpdateManufacturerRequest {
  name: string;
  nameAr?: string | null;
  countryCode?: string | null;
  website?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  isActive: boolean;
}

export interface UomDto {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  symbol?: string | null;
  category: string;
  decimalPlaces: number;
  isActive: boolean;
}

export interface CreateUomRequest {
  code: string;
  name: string;
  nameAr?: string | null;
  symbol?: string | null;
  category: string;
  decimalPlaces: number;
}

export interface UpdateUomRequest {
  name: string;
  nameAr?: string | null;
  symbol?: string | null;
  category: string;
  decimalPlaces: number;
  isActive: boolean;
}

export interface ProductTypeDto {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  description?: string | null;
  isActive: boolean;
}

export interface TrackingMethodDto {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  requiresBatch: boolean;
  requiresExpiry: boolean;
  requiresSerial: boolean;
  description?: string | null;
  isActive: boolean;
}

@Injectable({ providedIn: 'root' })
export class MasterDataApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  listManufacturers(params: { search?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<ManufacturerDto>> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<PagedResult<ManufacturerDto>>(`${this.base}/manufacturers`, { params: httpParams });
  }

  getManufacturer(id: string): Observable<ManufacturerDto> {
    return this.http.get<ManufacturerDto>(`${this.base}/manufacturers/${id}`);
  }

  createManufacturer(request: CreateManufacturerRequest): Observable<ManufacturerDto> {
    return this.http.post<ManufacturerDto>(`${this.base}/manufacturers`, request);
  }

  updateManufacturer(id: string, request: UpdateManufacturerRequest): Observable<ManufacturerDto> {
    return this.http.put<ManufacturerDto>(`${this.base}/manufacturers/${id}`, request);
  }

  deactivateManufacturer(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/manufacturers/${id}`);
  }

  listUoms(params: { category?: string; search?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<UomDto>> {
    let httpParams = new HttpParams();
    if (params.category) httpParams = httpParams.set('category', params.category);
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<PagedResult<UomDto>>(`${this.base}/uoms`, { params: httpParams });
  }

  getUom(id: string): Observable<UomDto> {
    return this.http.get<UomDto>(`${this.base}/uoms/${id}`);
  }

  createUom(request: CreateUomRequest): Observable<UomDto> {
    return this.http.post<UomDto>(`${this.base}/uoms`, request);
  }

  updateUom(id: string, request: UpdateUomRequest): Observable<UomDto> {
    return this.http.put<UomDto>(`${this.base}/uoms/${id}`, request);
  }

  deactivateUom(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/uoms/${id}`);
  }

  listProductTypes(params: { search?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<ProductTypeDto>> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<PagedResult<ProductTypeDto>>(`${this.base}/product-types`, { params: httpParams });
  }

  listTrackingMethods(params: { search?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<TrackingMethodDto>> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<PagedResult<TrackingMethodDto>>(`${this.base}/tracking-methods`, { params: httpParams });
  }
}
