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

@Injectable({ providedIn: 'root' })
export class PlatformService {
  private readonly http = inject(HttpClient);

  getSequences(): Observable<NumberingSequenceDto[]> {
    return this.http.get<NumberingSequenceDto[]>('/api/v1/numbering-sequences');
  }

  getSettingsHierarchy(key: string): Observable<ConfigSettingDto[]> {
    return this.http.get<ConfigSettingDto[]>('/api/v1/settings/hierarchy', { params: { key } });
  }

  getEffectiveSetting(key: string): Observable<string> {
    return this.http.get(`/api/v1/settings/effective`, { params: { key }, responseType: 'text' });
  }

  globalSearch(term: string): Observable<any[]> {
    return this.http.get<any[]>('/api/v1/global-search', { params: { q: term } });
  }

  getSystemHealth(): Observable<SystemHealthOverviewDto> {
    return this.http.get<SystemHealthOverviewDto>('/api/v1/platform/health');
  }
}
