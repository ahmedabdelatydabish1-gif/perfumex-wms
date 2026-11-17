import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ListQuery {
  search?: string | null;
  page?: number;
  pageSize?: number;
  companyId?: string | null;
}

export interface CompanyDto {
  id: string;
  code: string;
  name: string;
  legalName: string | null;
  taxRegistrationNumber: string | null;
  vatNumber: string | null;
  address: string | null;
  countryCode: string | null;
  baseCurrencyCode: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isActive: boolean;
  countryId: string | null;
  baseCurrencyId: string | null;
}

export interface CompanyRequest {
  code: string;
  name: string;
  legalName: string | null;
  taxRegistrationNumber: string | null;
  vatNumber: string | null;
  address: string | null;
  countryId: string | null;
  baseCurrencyId: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isActive: boolean;
}

export interface BranchDto {
  id: string;
  companyId: string;
  code: string;
  name: string;
  address: string | null;
  managerUserId: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isActive: boolean;
}

export interface BranchRequest {
  companyId: string | null;
  code: string;
  name: string;
  address: string | null;
  managerUserId: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isActive: boolean;
}

/** Companies and branches. Errors reach the screens as ApiError from the error interceptor. */
@Injectable({ providedIn: 'root' })
export class OrganizationApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  listCompanies(query: ListQuery): Observable<Page<CompanyDto>> {
    return this.http.get<Page<CompanyDto>>(`${this.base}/companies`, { params: toParams(query) });
  }

  createCompany(body: CompanyRequest): Observable<CompanyDto> {
    return this.http.post<CompanyDto>(`${this.base}/companies`, body);
  }

  updateCompany(id: string, body: CompanyRequest): Observable<CompanyDto> {
    return this.http.put<CompanyDto>(`${this.base}/companies/${id}`, body);
  }

  deactivateCompany(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/companies/${id}`);
  }

  listBranches(query: ListQuery): Observable<Page<BranchDto>> {
    return this.http.get<Page<BranchDto>>(`${this.base}/branches`, { params: toParams(query) });
  }

  createBranch(body: BranchRequest): Observable<BranchDto> {
    return this.http.post<BranchDto>(`${this.base}/branches`, body);
  }

  updateBranch(id: string, body: BranchRequest): Observable<BranchDto> {
    return this.http.put<BranchDto>(`${this.base}/branches/${id}`, body);
  }
}

export function toParams(query: ListQuery): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
  }
  return params;
}
