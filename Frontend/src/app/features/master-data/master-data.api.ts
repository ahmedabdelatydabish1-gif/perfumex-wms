
export interface ItemStatusHistoryDto {
  id: string;
  oldStatus: string;
  newStatus: string;
  reason?: string | null;
  changedByUser?: string | null;
  changedAt: string;
}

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

export interface ItemDto { id: string; sku: string; nameEn: string; nameAr?: string | null; description?: string | null; categoryId: string; categoryName?: string | null; brandId?: string | null; brandName?: string | null; manufacturerId?: string | null; manufacturerName?: string | null; productTypeId: string; productTypeName?: string | null; baseUomId: string; baseUomCode?: string | null; trackingMethodId: string; trackingMethodName?: string | null; weightKg?: number | null; lengthCm?: number | null; widthCm?: number | null; heightCm?: number | null; temperatureMin?: number | null; temperatureMax?: number | null; humidityMin?: number | null; humidityMax?: number | null; storageType?: string | null; minStock?: number | null; maxStock?: number | null; reorderPoint?: number | null; safetyStock?: number | null; status: string; barcode?: string | null; size?: string | null; concentration?: string | null; isDraft: boolean; listPrice?: number | null; }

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

// Categories
export interface ItemCategoryDto {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  parentId?: string | null;
  parentName?: string | null;
  defaultStorageType?: string | null;
  defaultTrackingMethodId?: string | null;
  defaultTrackingMethodName?: string | null;
  defaultUomId?: string | null;
  defaultUomCode?: string | null;
  description?: string | null;
  isActive: boolean;
  childrenCount: number;
}

export interface ItemCategoryTreeNode {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  parentId?: string | null;
  defaultStorageType?: string | null;
  defaultTrackingMethodId?: string | null;
  defaultUomId?: string | null;
  isActive: boolean;
  children: ItemCategoryTreeNode[];
}

export interface CreateItemCategoryRequest {
  code: string;
  name: string;
  nameAr?: string | null;
  parentId?: string | null;
  defaultStorageType?: string | null;
  defaultTrackingMethodId?: string | null;
  defaultUomId?: string | null;
  description?: string | null;
}

export interface UpdateItemCategoryRequest {
  code?: string | null;
  name: string;
  nameAr?: string | null;
  parentId?: string | null;
  defaultStorageType?: string | null;
  defaultTrackingMethodId?: string | null;
  defaultUomId?: string | null;
  description?: string | null;
  isActive: boolean;
}

// Brands
export interface BrandDto {
  id: string;
  code: string;
  name: string;
  nameAr?: string | null;
  logoUrl?: string | null;
  countryCode?: string | null;
  manufacturerId?: string | null;
  manufacturerName?: string | null;
  website?: string | null;
  classification?: string | null;
  description?: string | null;
  isActive: boolean;
  suppliersCount: number;
  documentsCount: number;
}

export interface CreateBrandRequest {
  code: string;
  name: string;
  nameAr?: string | null;
  countryCode?: string | null;
  manufacturerId?: string | null;
  website?: string | null;
  classification?: string | null;
  description?: string | null;
}

export interface UpdateBrandRequest {
  code?: string | null;
  name: string;
  nameAr?: string | null;
  logoUrl?: string | null;
  countryCode?: string | null;
  manufacturerId?: string | null;
  website?: string | null;
  classification?: string | null;
  description?: string | null;
  isActive: boolean;
}

export interface BrandSupplierDto {
  id: string;
  brandId: string;
  supplierId: string;
  supplierName: string;
  relationshipType: string;
  isAuthorized: boolean;
  contractNumber?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
  isActive: boolean;
}

export interface AddBrandSupplierRequest {
  supplierId: string;
  supplierName: string;
  relationshipType: string;
  isAuthorized: boolean;
  contractNumber?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
}

export interface BrandDocumentDto {
  id: string;
  brandId: string;
  documentType: string;
  title: string;
  documentNumber?: string | null;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  issueDate?: string | null;
  expiryDate?: string | null;
  verificationStatus: string;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  verificationNotes?: string | null;
  notes?: string | null;
}

export interface AddBrandDocumentRequest {
  documentType: string;
  title: string;
  documentNumber?: string | null;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  issueDate?: string | null;
  expiryDate?: string | null;
  verificationStatus?: string;
  notes?: string | null;
}

export interface VerifyBrandDocumentRequest {
  verificationStatus: string;
  notes?: string | null;
}

export interface BrandHistoryDto {
  timestamp: string;
  user?: string | null;
  action: string;
  summary: string;
}

// UOM Conversions & Packaging
export interface ItemUomConversionDto {
  id: string;
  itemId: string;
  fromUomId: string;
  fromUomCode: string;
  fromUomName: string;
  toUomId: string;
  toUomCode: string;
  toUomName: string;
  conversionFactor: number;
  notes?: string | null;
  isActive: boolean;
}

export interface CreateItemUomConversionRequest {
  fromUomId: string;
  toUomId: string;
  conversionFactor: number;
  notes?: string | null;
}

export interface UpdateItemUomConversionRequest {
  conversionFactor: number;
  notes?: string | null;
  isActive?: boolean;
  approvedProcedureToken?: string | null;
}

export interface PackagingDefinitionDto {
  id: string;
  itemId: string;
  uomId: string;
  uomCode: string;
  uomName: string;
  level: number;
  levelName: string;
  barcode?: string | null;
  barcodeType?: string | null;
  quantityInBaseUom: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  grossWeightKg?: number | null;
  netWeightKg?: number | null;
  maxStacking?: number | null;
  isActive: boolean;
}

export interface CreatePackagingDefinitionRequest {
  uomId: string;
  level: number;
  levelName: string;
  quantityInBaseUom: number;
  barcode?: string | null;
  barcodeType?: string | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  grossWeightKg?: number | null;
  netWeightKg?: number | null;
  maxStacking?: number | null;
}

export interface UpdatePackagingDefinitionRequest {
  uomId: string;
  level: number;
  levelName: string;
  quantityInBaseUom: number;
  barcode?: string | null;
  barcodeType?: string | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  grossWeightKg?: number | null;
  netWeightKg?: number | null;
  maxStacking?: number | null;
  isActive?: boolean;
  approvedProcedureToken?: string | null;
}

export interface ConvertUomRequest {
  itemId: string;
  fromUomId: string;
  toUomId: string;
  quantity: number;
}

export interface ConvertUomResponse {
  convertedQuantity: number;
  factor: number;
  calculationSummary: string;
}

@Injectable({ providedIn: 'root' })
export class MasterDataApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  // Manufacturers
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

  // UOMs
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

  // Product Types & Tracking Methods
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

  // Categories
  listCategories(params: { search?: string; parentId?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<ItemCategoryDto>> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.parentId) httpParams = httpParams.set('parentId', params.parentId);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<PagedResult<ItemCategoryDto>>(`${this.base}/categories`, { params: httpParams });
  }

  getCategoryTree(): Observable<ItemCategoryTreeNode[]> {
    return this.http.get<ItemCategoryTreeNode[]>(`${this.base}/categories/tree`);
  }

  getCategory(id: string): Observable<ItemCategoryDto> {
    return this.http.get<ItemCategoryDto>(`${this.base}/categories/${id}`);
  }

  createCategory(request: CreateItemCategoryRequest): Observable<ItemCategoryDto> {
    return this.http.post<ItemCategoryDto>(`${this.base}/categories`, request);
  }

  updateCategory(id: string, request: UpdateItemCategoryRequest): Observable<ItemCategoryDto> {
    return this.http.put<ItemCategoryDto>(`${this.base}/categories/${id}`, request);
  }

  deleteCategory(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }

  // Brands
  listBrands(params: { search?: string; countryCode?: string; manufacturerId?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<BrandDto>> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.countryCode) httpParams = httpParams.set('countryCode', params.countryCode);
    if (params.manufacturerId) httpParams = httpParams.set('manufacturerId', params.manufacturerId);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<PagedResult<BrandDto>>(`${this.base}/brands`, { params: httpParams });
  }

  getBrand(id: string): Observable<BrandDto> {
    return this.http.get<BrandDto>(`${this.base}/brands/${id}`);
  }

  createBrand(request: CreateBrandRequest): Observable<BrandDto> {
    return this.http.post<BrandDto>(`${this.base}/brands`, request);
  }

  updateBrand(id: string, request: UpdateBrandRequest): Observable<BrandDto> {
    return this.http.put<BrandDto>(`${this.base}/brands/${id}`, request);
  }

  deactivateBrand(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/brands/${id}`);
  }

  deleteBrand(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/brands/${id}`);
  }

  uploadBrandLogo(id: string, file: File): Observable<{ logoUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ logoUrl: string }>(`${this.base}/brands/${id}/logo`, formData);
  }

  listBrandSuppliers(brandId: string): Observable<BrandSupplierDto[]> {
    return this.http.get<BrandSupplierDto[]>(`${this.base}/brands/${brandId}/suppliers`);
  }

  addBrandSupplier(brandId: string, request: AddBrandSupplierRequest): Observable<BrandSupplierDto> {
    return this.http.post<BrandSupplierDto>(`${this.base}/brands/${brandId}/suppliers`, request);
  }

  removeBrandSupplier(brandId: string, supplierLinkId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/brands/${brandId}/suppliers/${supplierLinkId}`);
  }

  listBrandDocuments(brandId: string): Observable<BrandDocumentDto[]> {
    return this.http.get<BrandDocumentDto[]>(`${this.base}/brands/${brandId}/documents`);
  }

  addBrandDocument(brandId: string, request: AddBrandDocumentRequest): Observable<BrandDocumentDto> {
    return this.http.post<BrandDocumentDto>(`${this.base}/brands/${brandId}/documents`, request);
  }

  verifyBrandDocument(brandId: string, docId: string, request: VerifyBrandDocumentRequest): Observable<BrandDocumentDto> {
    return this.http.post<BrandDocumentDto>(`${this.base}/brands/${brandId}/documents/${docId}/verify`, request);
  }

  getBrandHistory(brandId: string): Observable<BrandHistoryDto[]> {
    return this.http.get<BrandHistoryDto[]>(`${this.base}/brands/${brandId}/history`);
  }

  // Item UOM Conversions & Packaging
  getItemConversions(itemId: string): Observable<ItemUomConversionDto[]> {
    return this.http.get<ItemUomConversionDto[]>(`${this.base}/items/${itemId}/uom-conversions`);
  }

  createItemConversion(itemId: string, request: CreateItemUomConversionRequest): Observable<ItemUomConversionDto> {
    return this.http.post<ItemUomConversionDto>(`${this.base}/items/${itemId}/uom-conversions`, request);
  }

  updateItemConversion(itemId: string, id: string, request: UpdateItemUomConversionRequest): Observable<ItemUomConversionDto> {
    return this.http.put<ItemUomConversionDto>(`${this.base}/items/${itemId}/uom-conversions/${id}`, request);
  }

  deleteItemConversion(itemId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/items/${itemId}/uom-conversions/${id}`);
  }

  getItemPackaging(itemId: string): Observable<PackagingDefinitionDto[]> {
    return this.http.get<PackagingDefinitionDto[]>(`${this.base}/items/${itemId}/packaging`);
  }

  createItemPackaging(itemId: string, request: CreatePackagingDefinitionRequest): Observable<PackagingDefinitionDto> {
    return this.http.post<PackagingDefinitionDto>(`${this.base}/items/${itemId}/packaging`, request);
  }

  updateItemPackaging(itemId: string, id: string, request: UpdatePackagingDefinitionRequest): Observable<PackagingDefinitionDto> {
    return this.http.put<PackagingDefinitionDto>(`${this.base}/items/${itemId}/packaging/${id}`, request);
  }

  deleteItemPackaging(itemId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/items/${itemId}/packaging/${id}`);
  }

  convertUom(itemId: string, request: ConvertUomRequest): Observable<ConvertUomResponse> {
    return this.http.post<ConvertUomResponse>(`${this.base}/items/${itemId}/convert-uom`, request);
  }

  listItems(params: { search?: string; brandId?: string; categoryId?: string; status?: string; trackingMethodId?: string; productTypeId?: string; page?: number; pageSize?: number } = {}): Observable<PagedResult<ItemDto>> {
    let httpParams = new HttpParams(); Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') httpParams = httpParams.set(key, value); });
    return this.http.get<PagedResult<ItemDto>>(`${this.base}/items`, { params: httpParams });
  }
  getItem(id: string): Observable<ItemDto> { return this.http.get<ItemDto>(`${this.base}/items/${id}`); }
  createItem(request: Partial<ItemDto>): Observable<ItemDto> { return this.http.post<ItemDto>(`${this.base}/items`, request); }
  updateItem(id: string, request: Partial<ItemDto>): Observable<ItemDto> { return this.http.put<ItemDto>(`${this.base}/items/${id}`, request); }
  deactivateItem(id: string): Observable<void> { return this.http.delete<void>(`${this.base}/items/${id}`); }


  getItemHistory(id: string): Observable<ItemStatusHistoryDto[]> {
    return this.http.get<ItemStatusHistoryDto[]>(`${this.base}/items/${id}/history`);
  }

  changeItemStatus(id: string, status: string, reason?: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/items/${id}/status`, { status, reason });
  }

  bulkUpdateItemStatus(ids: string[], status: string, reason?: string): Observable<{ updated: number }> {
    let httpParams = new HttpParams().set('status', status);
    if (reason) httpParams = httpParams.set('reason', reason);
    return this.http.post<{ updated: number }>(`${this.base}/items/bulk-status`, ids, { params: httpParams });
  }

  // Variants (P3-31)
  getItemVariants(itemId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/items/${itemId}/variants`);
  }
  createItemVariant(itemId: string, request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/items/${itemId}/variants`, request);
  }
  updateItemVariant(variantId: string, request: any): Observable<void> {
    return this.http.put<void>(`${this.base}/items/variants/${variantId}`, request);
  }

  // Fragrance & Cosmetics Attributes (P3-34, P3-37)
  getItemFragrance(itemId: string): Observable<any> {
    return this.http.get<any>(`${this.base}/items/${itemId}/fragrance`);
  }
  setItemFragrance(itemId: string, request: any): Observable<any> {
    return this.http.put<any>(`${this.base}/items/${itemId}/fragrance`, request);
  }
  getItemCosmetics(itemId: string): Observable<any> {
    return this.http.get<any>(`${this.base}/items/${itemId}/cosmetics`);
  }
  setItemCosmetics(itemId: string, request: any): Observable<any> {
    return this.http.put<any>(`${this.base}/items/${itemId}/cosmetics`, request);
  }

  // Product Conditions (P3-39, P3-40)
  listProductConditions(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/product-conditions`);
  }
  getProductCondition(id: string): Observable<any> {
    return this.http.get<any>(`${this.base}/product-conditions/${id}`);
  }
  createProductCondition(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/product-conditions`, request);
  }
  updateProductCondition(id: string, request: any): Observable<any> {
    return this.http.put<any>(`${this.base}/product-conditions/${id}`, request);
  }
  deleteProductCondition(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/product-conditions/${id}`);
  }
  validateConditionOperation(conditionCode: string, operation: string): Observable<{ allowed: boolean; reason?: string }> {
    return this.http.post<{ allowed: boolean; reason?: string }>(`${this.base}/product-conditions/validate-operation`, null, {
      params: { conditionCode, operation }
    });
  }
  logConditionHistory(data: { itemId?: string; variantId?: string; batchNumber?: string; oldConditionCode: string; newConditionCode: string; reason?: string }): Observable<any> {
    return this.http.post<any>(`${this.base}/product-conditions/history`, null, { params: data as any });
  }

  // Gift Sets (P3-43)
  listGiftSets(params: { search?: string; page?: number; pageSize?: number } = {}): Observable<{ items: any[]; total: number; page: number; pageSize: number }> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") httpParams = httpParams.set(k, v); });
    return this.http.get<{ items: any[]; total: number; page: number; pageSize: number }>(`${this.base}/gift-sets`, { params: httpParams });
  }
  getGiftSet(id: string): Observable<any> {
    return this.http.get<any>(`${this.base}/gift-sets/${id}`);
  }
  createGiftSet(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/gift-sets`, request);
  }
  updateGiftSet(id: string, request: any): Observable<any> {
    return this.http.put<any>(`${this.base}/gift-sets/${id}`, request);
  }
  deleteGiftSet(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/gift-sets/${id}`);
  }

  // Customers (P3-46)
  listCustomers(params: { search?: string; status?: string; type?: string; page?: number; pageSize?: number } = {}): Observable<{ items: any[]; total: number; page: number; pageSize: number }> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") httpParams = httpParams.set(k, v); });
    return this.http.get<{ items: any[]; total: number; page: number; pageSize: number }>(`${this.base}/customers`, { params: httpParams });
  }
  getCustomer(id: string): Observable<any> {
    return this.http.get<any>(`${this.base}/customers/${id}`);
  }
  createCustomer(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/customers`, request);
  }
  updateCustomer(id: string, request: any): Observable<any> {
    return this.http.put<any>(`${this.base}/customers/${id}`, request);
  }
  deactivateCustomer(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/customers/${id}`);
  }
  quickCreateCustomer(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/customers/quick-create`, request);
  }


  // Suppliers (Phase 4: P4-02, P4-05, P4-09, P4-10)
  listSuppliers(params: { search?: string; type?: string; country?: string; status?: string; page?: number; pageSize?: number } = {}): Observable<{ items: any[]; total: number; page: number; pageSize: number }> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") httpParams = httpParams.set(k, String(v)); });
    return this.http.get<{ items: any[]; total: number; page: number; pageSize: number }>(`${this.base}/suppliers`, { params: httpParams });
  }
  getSupplier(id: string): Observable<any> {
    return this.http.get<any>(`${this.base}/suppliers/${id}`);
  }
  createSupplier(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/suppliers`, request);
  }
  quickCreateSupplier(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/suppliers/quick-create`, request);
  }
  updateSupplier(id: string, request: any): Observable<any> {
    return this.http.put<any>(`${this.base}/suppliers/${id}`, request);
  }
  deactivateSupplier(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/suppliers/${id}`);
  }
  getSupplierDocuments(id: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/suppliers/${id}/documents`);
  }
  uploadSupplierLogo(id: string, file: File): Observable<{ logoUrl: string }> {
    const data = new FormData();
    data.append("file", file, file.name);
    return this.http.post<{ logoUrl: string }>(`${this.base}/suppliers/${id}/logo`, data);
  }

  uploadSupplierDocument(id: string, request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/suppliers/${id}/documents`, request);
  }
  reviewSupplierDocument(id: string, docId: string, request: { action: string; reason?: string }): Observable<any> {
    return this.http.post<any>(`${this.base}/suppliers/${id}/documents/${docId}/review`, request);
  }
  getExpiringSupplierDocuments(leadDays: number = 30): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/suppliers/documents/expiring`, { params: { leadDays: String(leadDays) } });
  }
  getSupplierItems(id: string, params: { brandId?: string; search?: string } = {}): Observable<any[]> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => { if (v) httpParams = httpParams.set(k, v); });
    return this.http.get<any[]>(`${this.base}/suppliers/${id}/items`, { params: httpParams });
  }
  addSupplierItem(id: string, request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/suppliers/${id}/items`, request);
  }
  getSupplierPerformance(id: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/suppliers/${id}/performance`);
  }
  calculateSupplierPerformance(id: string): Observable<any> {
    return this.http.post<any>(`${this.base}/suppliers/${id}/performance/calculate`, {});
  }

  // Barcodes (Phase 5: P5-02, P5-05, P5-06, P5-09, P5-11)
  listBarcodes(params: { search?: string; type?: string; entityType?: string; entityId?: string; status?: string; page?: number; pageSize?: number } = {}): Observable<{ items: any[]; total: number; page: number; pageSize: number }> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") httpParams = httpParams.set(k, String(v)); });
    return this.http.get<{ items: any[]; total: number; page: number; pageSize: number }>(`${this.base}/barcodes`, { params: httpParams });
  }
  registerBarcode(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/barcodes`, request);
  }
  generateBarcode(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/barcodes/generate`, request);
  }
  toggleBarcodeStatus(id: string, status: string, reason?: string): Observable<void> {
    return this.http.put<void>(`${this.base}/barcodes/${id}/status`, { status, reason });
  }
  resolveBarcode(value: string): Observable<any> {
    return this.http.post<any>(`${this.base}/barcodes/resolve`, { value });
  }
  validateScan(request: { value: string; expectedType?: string; workflowStep?: string; documentId?: string }): Observable<any> {
    return this.http.post<any>(`${this.base}/barcodes/validate-scan`, request);
  }
  listBarcodeTemplates(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/barcodes/templates`);
  }
  createBarcodeTemplate(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/barcodes/templates`, request);
  }
  renderLabel(request: any): Observable<{ format: string; content: string; previewDataUri: string }> {
    return this.renderBarcodeLabel(request);
  }
  renderBarcodeLabel(request: any): Observable<{ format: string; content: string; previewDataUri: string }> {
    return this.http.post<any>(`${this.base}/barcodes/render-label`, request);
  }
  printBarcode(request: any): Observable<any> {
    return this.http.post<any>(`${this.base}/barcodes/print`, request);
  }
  getBarcodePrintHistory(barcodeValue?: string): Observable<any[]> {
    let httpParams = new HttpParams();
    if (barcodeValue) httpParams = httpParams.set('barcodeValue', barcodeValue);
    return this.http.get<any[]>(`${this.base}/barcodes/print-history`, { params: httpParams });
  }

  // --- Warehouses (list for pickers) ---
  listWarehouses(params: { search?: string; page?: number; pageSize?: number } = {}): Observable<{ items: Array<{ id: string; code: string; name: string }>; total: number }> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize);
    return this.http.get<{ items: Array<{ id: string; code: string; name: string }>; total: number }>(`${this.base}/warehouses`, { params: httpParams });
  }

  // --- Phase 6: Warehouse Structure & Hierarchy ---
  listZones(warehouseId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/warehouse-hierarchy/zones?warehouseId=${warehouseId}`);
  }
  createZone(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/warehouse-hierarchy/zones`, req);
  }
  listAisles(zoneId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/warehouse-hierarchy/aisles?zoneId=${zoneId}`);
  }
  createAisle(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/warehouse-hierarchy/aisles`, req);
  }
  listRacks(aisleId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/warehouse-hierarchy/racks?aisleId=${aisleId}`);
  }
  createRack(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/warehouse-hierarchy/racks`, req);
  }
  listShelves(rackId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/warehouse-hierarchy/shelves?rackId=${rackId}`);
  }
  createShelf(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/warehouse-hierarchy/shelves`, req);
  }
  listBins(shelfId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/warehouse-hierarchy/bins?shelfId=${shelfId}`);
  }
  createBin(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/warehouse-hierarchy/bins`, req);
  }

  // --- Locations ---
  listLocations(params: any): Observable<any> {
    let httpParams = new HttpParams();
    Object.keys(params || {}).forEach(k => {
      if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
        httpParams = httpParams.set(k, params[k]);
      }
    });
    return this.http.get<any>(`${this.base}/locations`, { params: httpParams });
  }
  createLocation(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/locations`, req);
  }
  previewBulkLocations(req: any): Observable<any[]> {
    return this.http.post<any[]>(`${this.base}/locations/bulk-preview`, req);
  }
  generateBulkLocations(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/locations/bulk-generate`, req);
  }
  printLocationBarcode(locationId: string): Observable<any> {
    return this.http.post<any>(`${this.base}/locations/${locationId}/print-barcode`, {});
  }

  // --- Capacity ---
  getLocationCapacityStatus(warehouseId?: string, zoneId?: string): Observable<any[]> {
    let httpParams = new HttpParams();
    if (warehouseId) httpParams = httpParams.set('warehouseId', warehouseId);
    if (zoneId) httpParams = httpParams.set('zoneId', zoneId);
    return this.http.get<any[]>(`${this.base}/location-capacity/status`, { params: httpParams });
  }

  // --- Storage Compatibility ---
  listStorageCompatibilityRules(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/storage-compatibility/rules`);
  }
  createStorageCompatibilityRule(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/storage-compatibility/rules`, req);
  }
  validateStorageCompatibility(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/storage-compatibility/validate`, req);
  }
  listStorageExceptions(locationId?: string): Observable<any[]> {
    let httpParams = new HttpParams();
    if (locationId) httpParams = httpParams.set('locationId', locationId);
    return this.http.get<any[]>(`${this.base}/storage-compatibility/exceptions`, { params: httpParams });
  }

  // --- Restricted Locations ---
  listRestrictedLocations(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/restricted-locations`);
  }
  createRestrictedLocation(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/restricted-locations`, req);
  }
  checkLocationAccess(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/restricted-locations/check-access`, req);
  }
  listLocationAccessLogs(locationId?: string): Observable<any[]> {
    let httpParams = new HttpParams();
    if (locationId) httpParams = httpParams.set('locationId', locationId);
    return this.http.get<any[]>(`${this.base}/restricted-locations/logs`, { params: httpParams });
  }

  // --- Environmental Monitoring ---
  listEnvironmentalReadings(params: any): Observable<any[]> {
    let httpParams = new HttpParams();
    Object.keys(params || {}).forEach(k => {
      if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
        httpParams = httpParams.set(k, params[k]);
      }
    });
    return this.http.get<any[]>(`${this.base}/environmental-monitoring/readings`, { params: httpParams });
  }
  recordEnvironmentalReading(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/environmental-monitoring/readings`, req);
  }
  submitCorrectiveAction(readingId: string, correctiveAction: string): Observable<any> {
    return this.http.post<any>(`${this.base}/environmental-monitoring/readings/${readingId}/corrective-action`, { readingId, correctiveAction });
  }

  // --- Warehouse Map ---
  getWarehouseMapHeatmap(warehouseId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/warehouse-map/${warehouseId}/heatmap`);
  }

  // --- Equipment & Maintenance ---
  listEquipment(warehouseId?: string): Observable<any[]> {
    let httpParams = new HttpParams();
    if (warehouseId) httpParams = httpParams.set('warehouseId', warehouseId);
    return this.http.get<any[]>(`${this.base}/equipment`, { params: httpParams });
  }
  createEquipment(req: any): Observable<any> {
    return this.http.post<any>(`${this.base}/equipment`, req);
  }
  logEquipmentFault(equipmentId: string, description: string): Observable<any> {
    return this.http.post<any>(`${this.base}/equipment/${equipmentId}/fault`, { equipmentId, description });
  }
}
