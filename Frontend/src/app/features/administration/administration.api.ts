import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Page } from '../organization/organization.api';

export interface UserListItem {
  id: string;
  userName: string;
  email: string;
  displayName: string;
  isActive: boolean;
}

export interface BranchScope {
  companyId: string;
  branchId: string;
}

export interface UserDetail {
  id: string;
  userName: string;
  email: string;
  displayName: string;
  isActive: boolean;
  roleIds: string[];
  companyIds: string[];
  branches: BranchScope[];
  warehouseIds: string[];
  defaults: { companyId: string | null; branchId: string | null; warehouseId: string | null; language: 'en' | 'ar' };
}

export interface UserRequest {
  userName?: string;
  email: string;
  displayName: string;
  initialPassword?: string;
  isActive: boolean;
  roleIds: string[];
  companyIds: string[];
  branches: BranchScope[];
  warehouseIds: string[];
  defaultCompanyId: string | null;
  defaultBranchId: string | null;
  defaultWarehouseId: string | null;
  language: 'en' | 'ar';
}

export interface RoleDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isSeeded: boolean;
  isActive: boolean;
}

export interface RoleDetail extends RoleDto {
  permissions: { id: string; code: string; name: string }[];
}

export interface RoleCreateRequest {
  code: string;
  name: string;
  description: string | null;
}

export interface RoleUpdateRequest {
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface PermissionDto {
  id: string;
  code: string;
  name: string;
  module: string;
  operation: string;
}

export interface SessionDto {
  id: string;
  userId: string;
  deviceId: string;
  deviceName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  lastSeenAtUtc: string;
  expiresAtUtc: string;
  isCurrent: boolean;
}

export interface AuditEntryDto {
  id: string;
  occurredAtUtc: string;
  actorUserId: string | null;
  module: string;
  entityName: string | null;
  recordId: string | null;
  operation: string;
  timestampUtc?: string;
  userName?: string | null;
  ipAddress?: string | null;
  sessionId?: string | null;
  reason?: string | null;
  action?: string;
  entityId?: string | null;
}

export interface AuditQuery {
  userId?: string | null;
  module?: string | null;
  fromUtc?: string | null;
  toUtc?: string | null;
}

/** Users, roles, permissions, sessions and the audit trail. */
@Injectable({ providedIn: 'root' })
export class AdministrationApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  listUsers(search: string, page = 1): Observable<Page<UserListItem>> {
    return this.http.get<Page<UserListItem>>(`${this.base}/users`, { params: new HttpParams({ fromObject: { search, page, pageSize: 20 } }) });
  }

  getUser(id: string): Observable<UserDetail> {
    return this.http.get<UserDetail>(`${this.base}/users/${id}`);
  }

  createUser(body: UserRequest): Observable<UserDetail> {
    return this.http.post<UserDetail>(`${this.base}/users`, body);
  }

  updateUser(id: string, body: UserRequest): Observable<UserDetail> {
    return this.http.put<UserDetail>(`${this.base}/users/${id}`, body);
  }

  listRoles(): Observable<RoleDto[]> {
    return this.http.get<RoleDto[]>(`${this.base}/roles`);
  }

  createRole(body: RoleCreateRequest): Observable<RoleDto> {
    return this.http.post<RoleDto>(`${this.base}/roles`, body);
  }

  updateRole(id: string, body: RoleUpdateRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/roles/${id}`, body);
  }

  getRole(id: string): Observable<RoleDetail> {
    return this.http.get<RoleDetail>(`${this.base}/roles/${id}`);
  }

  replaceRolePermissions(id: string, permissionIds: string[]): Observable<void> {
    return this.http.put<void>(`${this.base}/roles/${id}/permissions`, { permissionIds });
  }

  listPermissions(): Observable<PermissionDto[]> {
    return this.http.get<PermissionDto[]>(`${this.base}/permissions`);
  }

  listSessions(userId: string): Observable<SessionDto[]> {
    return this.http.get<SessionDto[]>(`${this.base}/users/${userId}/sessions`);
  }

  revokeSession(userId: string, sessionId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/${userId}/sessions/${sessionId}`);
  }

  queryAudit(query: AuditQuery): Observable<AuditEntryDto[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<{ items: AuditEntryDto[] } | AuditEntryDto[]>(`${this.base}/audit-trail`, { params }).pipe(
      map((res) => Array.isArray(res) ? res : (res?.items ?? []))
    );
  }

  listAuditEntries(query: { from?: string; to?: string; userId?: string | null; module?: string | null }): Observable<AuditEntryDto[]> {
    return this.queryAudit({
      fromUtc: query.from,
      toUtc: query.to,
      userId: query.userId,
      module: query.module,
    });
  }
}
