import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, Observable, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { AiSlotId } from './ai-slots';

/** GET /api/v1/ai/config: the flags and, for the signed-in user, which slots and pages to show. */
export interface AiConfig {
  enabled: boolean;
  provider: 'mock' | 'real';
  serviceConfigured: boolean;
  serviceReachable: boolean | null;
  slots: Partial<Record<AiSlotId, boolean>>;
  pages: string[];
  can: Record<string, boolean>;
}

/** What the screens assume when the config cannot be read: AI off, so every manual flow works as before. */
export const AI_OFF: AiConfig = { enabled: false, provider: 'mock', serviceConfigured: false, serviceReachable: null, slots: {}, pages: [], can: {} };

/** Loads the AI config once per signed-in user; any error means AI off. */
@Injectable({ providedIn: 'root' })
export class AiConfigService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly state = signal<AiConfig | null>(null);
  private request: Observable<AiConfig> | null = null;
  private loadedFor: string | null = null;

  /** Null until loaded. */
  readonly config = this.state.asReadonly();
  readonly enabled = computed(() => this.state()?.enabled === true);
  /** Real when the ai-service runs for real, Simulated when it runs in mock mode. */
  readonly mode = computed<'Real' | 'Simulated'>(() => (this.state()?.provider === 'real' ? 'Real' : 'Simulated'));

  slotEnabled(slotId: AiSlotId): boolean {
    const config = this.state();
    return config?.enabled === true && config.slots[slotId] === true;
  }

  /** Loads the config for the current user, once; later calls share the same request. */
  ensureLoaded(): Observable<AiConfig> {
    const user = this.auth.userId();
    if (user !== this.loadedFor) {
      this.loadedFor = user;
      this.state.set(null);
      this.request = null;
    }
    if (!user) {
      this.state.set(AI_OFF);
      return of(AI_OFF);
    }
    this.request ??= this.http.get<AiConfig>(`${environment.apiBaseUrl}/ai/config`).pipe(
      catchError(() => of(AI_OFF)),
      tap((config) => this.state.set(config)),
      shareReplay(1),
    );
    return this.request;
  }
}
