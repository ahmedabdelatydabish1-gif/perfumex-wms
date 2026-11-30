import { DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface BrdKpi {
  code: string;
  definition: string;
  source: string;
  value: number | null;
  numerator: number;
  denominator: number | null;
  unit: string;
}

/**
 * The ten BRD KPIs (tasks20 T151, T240), each with its one definition and source, from GET /api/v1/kpis/brd. v1 showed fixed numbers,
 * targets and a zone table that no data produced; they are gone. A KPI without data in the period says so instead of a number.
 */
@Component({
  selector: 'app-kpi-dashboard',
  standalone: true,
  imports: [DecimalPipe, FormsModule, TranslatePipe],
  providers: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    PAGE_STYLES,
    `
      .kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
      .kpi { border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); padding: 14px 16px; display: grid; gap: 6px; }
      .kpi h3 { margin: 0; font-size: 14px; }
      .kpi .value { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; }
      .kpi .none { color: var(--color-muted); font-size: 14px; }
      .kpi small { color: var(--color-muted); line-height: 1.5; }
      .period { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; }
    `,
  ],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'kpi.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'kpi.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'kpi.subtitle' | t }}</p>
      </div>
    </header>
    <div class="period">
      <label>{{ 'kpi.days' | t }}
        <select [(ngModel)]="days" (change)="reload()">
          @for (d of [7, 30, 90, 365]; track d) { <option [ngValue]="d">{{ d }}</option> }
        </select>
      </label>
    </div>
    @if (error()) { <p class="pp-subtitle">{{ 'kpi.loadFailed' | t }}</p> }
    <section class="kpi-grid">
      @for (k of kpis(); track k.code) {
        <article class="kpi">
          <h3>{{ 'kpi.name.' + k.code | t }}</h3>
          @if (k.value !== null) {
            <div class="value">{{ k.value | number: '1.0-1' }}<small> {{ k.unit }}</small></div>
          } @else {
            <div class="none">{{ 'kpi.noData' | t }}</div>
          }
          <small>{{ defText(k) }}</small>
          <small>{{ 'kpi.source' | t }}: {{ k.source }} · {{ k.numerator | number: '1.0-2' }}@if (k.denominator !== null) { / {{ k.denominator | number: '1.0-2' }} }</small>
        </article>
      }
    </section>
  `,
})
export class KpiDashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly context = inject(ActiveContextService);
  readonly kpis = signal<BrdKpi[]>([]);
  readonly error = signal(false);
  days = 30;
  private readonly translate = inject(TranslatePipe);

  defText(k: BrdKpi): string {
    const key = 'kpi.def.' + k.code;
    const text = this.translate.transform(key);
    return text === key ? k.definition : text;
  }

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    const warehouseId = this.context.context().warehouseId;
    const to = new Date();
    const from = new Date(to.getTime() - this.days * 86400000);
    const params: Record<string, string> = { from: from.toISOString(), to: to.toISOString() };
    if (warehouseId) params['warehouseId'] = warehouseId;
    this.http.get<BrdKpi[]>(`${environment.apiBaseUrl}/kpis/brd`, { params }).subscribe({
      next: (k) => { this.kpis.set(k); this.error.set(false); },
      error: () => this.error.set(true),
    });
  }
}
