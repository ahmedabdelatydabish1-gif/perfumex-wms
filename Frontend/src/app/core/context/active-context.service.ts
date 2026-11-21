import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

/** The company, branch and warehouse the user is working in. Starts from their defaults. */
export interface ActiveContext {
  companyId: string | null;
  branchId: string | null;
  warehouseId: string | null;
  warehouseName?: string | null;
}

const STORAGE_KEY = 'perfumex.activeContext';
const EMPTY: ActiveContext = { companyId: null, branchId: null, warehouseId: null };

@Injectable({ providedIn: 'root' })
export class ActiveContextService {
  private readonly http = inject(HttpClient);
  readonly context = signal<ActiveContext>(this.readStored());
  private loadingDefaults = false;

  /** Fills the context from the user's defaults, unless a choice was already stored on this device. */
  loadDefaults(): void {
    if (this.loadingDefaults || this.hasStored()) return;
    this.loadingDefaults = true;
    this.http.get<ActiveContext>(`${environment.apiBaseUrl}/me/defaults`).subscribe({
      next: (defaults) => {
        this.loadingDefaults = false;
        this.set({ companyId: defaults.companyId, branchId: defaults.branchId, warehouseId: defaults.warehouseId });
      },
      error: () => (this.loadingDefaults = false),
    });
  }

  /** Changing a company clears the branch and warehouse below it; changing a branch clears its warehouse. */
  select(level: keyof ActiveContext, id: string | null): void {
    const next: ActiveContext = { ...this.context(), [level]: id };
    if (level === 'companyId') {
      next.branchId = null;
      next.warehouseId = null;
    } else if (level === 'branchId') {
      next.warehouseId = null;
    }
    this.set(next);
  }

  private set(value: ActiveContext): void {
    this.context.set(value);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // Storage can be blocked; the context then lasts for this page only.
    }
  }

  private hasStored(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  }

  private readStored(): ActiveContext {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<ActiveContext>) } : { ...EMPTY };
    } catch {
      return { ...EMPTY };
    }
  }
}
