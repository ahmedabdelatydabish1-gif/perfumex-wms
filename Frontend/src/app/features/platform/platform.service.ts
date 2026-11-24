import { environment } from '../../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface NumberingSequenceDto {
  id: string;
  entityName: string;
  prefix: string;
  suffix: string;
  currentValue: number;
  paddingLength: number;
  yearPattern: string;
  resetFrequency: string;
  lastResetDate: string | null;
  sampleNextNumber: string;
}

export interface ConfigSettingDto {
  id: string;
  key: string;
  value: string;
  scopeLevel: string;
  scopeId: string | null;
  description: string;
  inheritedFrom: string;
}

export interface UpdateSettingRequest {
  key: string;
  value: string;
  scopeLevel: string;
  scopeId: string | null;
  description: string;
}

export interface ComponentHealthDto {
  component: string;
  status: string;
  latencyMs: number;
  details: string;
}

export interface SystemHealthOverviewDto {
  status: string;
  checkedAt: string;
  components: ComponentHealthDto[];
}

export interface BackupPolicySummaryDto {
  id: string;
  backupType: string;
  frequency: string;
  retentionDays: number;
  isEncrypted: boolean;
  hasDestination: boolean;
}

export interface BackupExecutionSummaryDto {
  id: string;
  backupType: string;
  startedAt: string;
  completedAt: string | null;
  sizeBytes: number;
  status: string;
  verificationResult: string;
}

export interface BackupOverviewDto {
  policyCount: number;
  recentSuccessfulExecutions: number;
  latestExecution: BackupExecutionSummaryDto | null;
  policies: BackupPolicySummaryDto[];
  recentExecutions: BackupExecutionSummaryDto[];
}

@Injectable({ providedIn: 'root' })
export class PlatformService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  getSequences(): Observable<NumberingSequenceDto[]> {
    return this.http.get<NumberingSequenceDto[]>(`${this.base}/numbering-sequences`);
  }

  getSettingsHierarchy(key: string): Observable<ConfigSettingDto[]> {
    return this.http.get<ConfigSettingDto[]>(`${this.base}/settings/hierarchy`, { params: { key } });
  }

  getEffectiveSetting(key: string): Observable<string> {
    return this.http.get(`${this.base}/settings/effective`, { params: { key }, responseType: 'text' });
  }

  saveSetting(request: UpdateSettingRequest): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(`${this.base}/settings`, request);
  }

  globalSearch(term: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/global-search`, { params: { q: term } });
  }

  getSystemHealth(): Observable<SystemHealthOverviewDto> {
    return this.http.get<SystemHealthOverviewDto>(`${this.base}/platform/health`);
  }

  getBackupOverview(): Observable<BackupOverviewDto> {
    return this.http.get<BackupOverviewDto>(`${this.base}/platform/backups`);
  }
}
