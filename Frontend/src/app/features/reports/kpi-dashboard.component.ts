import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ReportsService } from './reports.service';

type KpiField =
  | 'inventoryAccuracyRate'
  | 'orderFulfillmentRate'
  | 'pickingAccuracyRate'
  | 'spaceUtilizationRate'
  | 'averagePutawayMinutes'
  | 'decantingYieldRate'
  | 'damageRate';

interface KpiCard {
  field: KpiField;
  labelKey: string;
  unitKey: string;
}

type KpiState = 'loading' | 'live' | 'unavailable';

@Component({
  selector: 'app-kpi-dashboard',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'ops.kpi.title' | t }}</h1>
          <p class="master-data__hint">{{ 'ops.kpi.subtitle' | t }}</p>
        </div>
        <span [class]="stateClass()">{{ stateKey() | t }}</span>
      </header>

      @if (state() === 'unavailable') {
        <div class="notice notice--warning">{{ 'ops.kpi.unavailableHint' | t }}</div>
      }

      <div class="kpi-grid">
        @for (c of primaryCards; track c.field) {
          <div class="card kpi-card">
            <span class="kpi-card__label">{{ c.labelKey | t }}</span>
            <span class="kpi-card__value">
              {{ display(c) }}
              @if (hasValue(c)) {
                <span class="kpi-card__unit">{{ c.unitKey | t }}</span>
              }
            </span>
          </div>
        }
      </div>

      <div class="kpi-grid">
        @for (c of secondaryCards; track c.field) {
          <div class="card kpi-card">
            <span class="kpi-card__label">{{ c.labelKey | t }}</span>
            <span class="kpi-card__value">
              {{ display(c) }}
              @if (hasValue(c) && c.unitKey) {
                <span class="kpi-card__unit">{{ c.unitKey | t }}</span>
              }
            </span>
          </div>
        }
      </div>
    </section>
  `,
})
export class KpiDashboardComponent implements OnInit {
  private readonly reports = inject(ReportsService);

  readonly primaryCards: KpiCard[] = [
    { field: 'inventoryAccuracyRate', labelKey: 'ops.kpi.inventoryAccuracy', unitKey: 'ops.kpi.percent' },
    { field: 'orderFulfillmentRate', labelKey: 'ops.kpi.otif', unitKey: 'ops.kpi.percent' },
    { field: 'pickingAccuracyRate', labelKey: 'ops.kpi.pickingAccuracy', unitKey: 'ops.kpi.percent' },
    { field: 'spaceUtilizationRate', labelKey: 'ops.kpi.spaceUtilization', unitKey: 'ops.kpi.percent' },
  ];

  readonly secondaryCards: KpiCard[] = [
    { field: 'averagePutawayMinutes', labelKey: 'ops.kpi.putaway', unitKey: 'ops.kpi.minutes' },
    { field: 'decantingYieldRate', labelKey: 'ops.kpi.decanting', unitKey: 'ops.kpi.percent' },
    { field: 'damageRate', labelKey: 'ops.kpi.damage', unitKey: 'ops.kpi.percent' },
  ];

  readonly state = signal<KpiState>('loading');
  readonly kpis = signal<Partial<Record<KpiField, number | null>>>({});

  ngOnInit(): void {
    this.reports.getKpiSummary().subscribe({
      next: (data) => {
        this.kpis.set(data ?? {});
        this.state.set(data ? 'live' : 'unavailable');
      },
      error: () => this.state.set('unavailable'),
    });
  }

  hasValue(card: KpiCard): boolean {
    const value = this.kpis()[card.field];
    return value !== null && value !== undefined;
  }

  display(card: KpiCard): string {
    return this.hasValue(card) ? String(this.kpis()[card.field]) : '—';
  }

  stateKey(): string {
    switch (this.state()) {
      case 'live':
        return 'ops.kpi.live';
      case 'unavailable':
        return 'ops.kpi.unavailable';
      default:
        return 'ops.kpi.loading';
    }
  }

  stateClass(): string {
    switch (this.state()) {
      case 'live':
        return 'badge badge--success';
      case 'unavailable':
        return 'badge badge--warning';
      default:
        return 'badge badge--info';
    }
  }
}
