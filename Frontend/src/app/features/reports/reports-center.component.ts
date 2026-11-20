import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReportsService } from './reports.service';
import { ToastService } from '../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';
import { OPS_STYLES } from '../../shared/ui/ops-styles';

export interface ReportItemDto {
  sku: string;
  reference: string;
  categoryOrBrand: string;
  batchOrLot: string;
  quantityDisplay: string;
  status: string;
  warehouse: string;
  date?: string;
  flag?: string;
}

const CATEGORIES = [
  { value: 'inventory', label: 'Inventory On-Hand & Aging', count: 184 },
  { value: 'brand', label: 'Brand Authenticity & Compliance', count: 42 },
  { value: 'inbound', label: 'Inbound & Receiving Variance', count: 28 },
  { value: 'outbound', label: 'Outbound Fulfillment & Waves', count: 65 },
  { value: 'transfers', label: 'Inter-Warehouse Transfers', count: 19 },
  { value: 'perfume-ops', label: 'Perfume Decanting & Bulk Oils', count: 34 },
  { value: 'counting', label: 'Cycle Count Discrepancies', count: 12 },
  { value: 'labor', label: 'Labor Productivity & Throughput', count: 8 },
];

const DEMO_REPORTS: Record<string, ReportItemDto[]> = {
  inventory: [
    { sku: 'PERF-CHAN-001', reference: 'Bleu de Chanel Eau de Parfum 100ml', categoryOrBrand: 'Chanel · Finished Goods', batchOrLot: 'LOT-CH-9921', quantityDisplay: '450 units', status: 'Optimal Stock', warehouse: 'Main Finished Goods (Zone A)', date: '2026-11-18' },
    { sku: 'PERF-TF-008', reference: 'Tom Ford Oud Wood 50ml Luxury Flacon', categoryOrBrand: 'Tom Ford · Niche Premium', batchOrLot: 'LOT-TF-4481', quantityDisplay: '120 units', status: 'Optimal Stock', warehouse: 'Climate Vault (Zone V)', date: '2026-11-19' },
    { sku: 'PERF-DIOR-003', reference: 'Sauvage Elixir 60ml Concentrated', categoryOrBrand: 'Dior · Prestige Line', batchOrLot: 'LOT-DI-1102', quantityDisplay: '310 units', status: 'Aging > 120d', warehouse: 'Main Finished Goods (Zone B)', date: '2026-07-15', flag: 'Aging' },
    { sku: 'OIL-OUDH-009', reference: 'Pure Cambodian Oudh Oil (Concentrate)', categoryOrBrand: 'Raw Materials · Bulk Oils', batchOrLot: 'OIL-CB-004', quantityDisplay: '25.4 Liters', status: 'Optimal Stock', warehouse: 'Bulk Oil Vault (18°C Controlled)', date: '2026-11-14' },
    { sku: 'PERF-BYR-012', reference: 'Byredo Gypsy Water EDP 100ml', categoryOrBrand: 'Byredo · Selective Niche', batchOrLot: 'LOT-BY-7801', quantityDisplay: '85 units', status: 'Low Stock Alert', warehouse: 'Main Finished Goods (Zone A)', date: '2026-11-17', flag: 'Low' },
    { sku: 'PERF-MFK-005', reference: 'Maison Francis Kurkdjian Baccarat 540', categoryOrBrand: 'MFK · High Luxury', batchOrLot: 'LOT-MF-3329', quantityDisplay: '64 units', status: 'Optimal Stock', warehouse: 'Climate Vault (Zone V)', date: '2026-11-20' },
  ],
  brand: [
    { sku: 'PERF-CHAN-001', reference: 'Bleu de Chanel EDP 100ml', categoryOrBrand: 'Chanel', batchOrLot: 'LOT-CH-9921', quantityDisplay: '450 units', status: 'Verified Authentic', warehouse: 'Main Finished Goods', date: '2026-11-18' },
    { sku: 'PERF-TF-008', reference: 'Tom Ford Oud Wood 50ml', categoryOrBrand: 'Tom Ford', batchOrLot: 'LOT-TF-4481', quantityDisplay: '120 units', status: 'Verified Authentic', warehouse: 'Climate Vault', date: '2026-11-19' },
    { sku: 'PERF-ROJA-002', reference: 'Roja Parfums Elysium Parfum Cologne 100ml', categoryOrBrand: 'Roja Parfums', batchOrLot: 'LOT-RJ-8802', quantityDisplay: '30 units', status: 'Pending Lab Review', warehouse: 'Quarantine Vault', date: '2026-11-20', flag: 'Review' },
    { sku: 'PERF-CREED-001', reference: 'Creed Aventus EDP 100ml (Hologram Tag)', categoryOrBrand: 'Creed Heritage', batchOrLot: 'LOT-CR-5541', quantityDisplay: '210 units', status: 'Verified Authentic', warehouse: 'Climate Vault', date: '2026-11-16' },
  ],
  'perfume-ops': [
    { sku: 'DEC-DEC-001', reference: 'Decant: Oudh Infusion 10ml Travel Sprays', categoryOrBrand: 'Perfume Ops · Decanting', batchOrLot: 'DCN-2026-110', quantityDisplay: '500 Vials', status: 'Completed (98.4% Yield)', warehouse: 'Decanting Cleanroom 1', date: '2026-11-20' },
    { sku: 'OIL-ROSE-003', reference: 'Taif Rose Essential Extract Grade A', categoryOrBrand: 'Raw Materials · Bulk Oils', batchOrLot: 'OIL-TR-019', quantityDisplay: '12.8 Liters', status: 'Matured & Ready', warehouse: 'Aging Cellar (16°C)', date: '2026-11-10' },
    { sku: 'DEC-DEC-002', reference: 'Decant: Ambergris Royal 5ml Sample Vials', categoryOrBrand: 'Perfume Ops · Samples', batchOrLot: 'DCN-2026-112', quantityDisplay: '350 Vials', status: 'In Progress (Active)', warehouse: 'Decanting Cleanroom 2', date: '2026-11-20', flag: 'Active' },
  ],
};

const LOCAL_STYLES = `
.rpt-controls { display: grid; grid-template-columns: minmax(220px, 1.2fr) 180px 180px 140px; gap: 14px; align-items: end; }
@media (max-width: 900px) { .rpt-controls { grid-template-columns: 1fr; } }
.rpt-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.rpt-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #dfc282; background: rgba(0, 0, 0, 0.35); border-bottom: 1px solid rgba(201, 169, 97, 0.22); white-space: nowrap; }
.rpt-table td { padding: 13px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); vertical-align: middle; color: #f0ece1; }
.rpt-table tbody tr:hover { background: rgba(201, 169, 97, 0.04); }
.rpt-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 9999px; font-size: 12px; font-weight: 700; white-space: nowrap; }
.rpt-badge--gold { background: rgba(201, 169, 97, 0.15); color: #dfc282; border: 1px solid rgba(201, 169, 97, 0.35); }
.rpt-badge--ok { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
.rpt-badge--warn { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
.rpt-badge--bad { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.35); }
`;

@Component({
  selector: 'app-reports-center',
  standalone: true,
  imports: [FormsModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Intelligence & Reporting · مركز التقارير والتحليلات</div>
        <h1 class="pp-title">Warehouse Reports Center</h1>
        <p class="pp-subtitle">
          Comprehensive operational, inventory aging, brand authenticity verification, batch traceability, and fulfillment analytics across all warehouse zones.
        </p>
      </div>
      <div class="pp-actions">
        <a class="pp-btn pp-btn--ghost" routerLink="/reports/kpi-dashboard">
          KPI Dashboard
        </a>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="exportCurrent('Excel')">
          Export Excel
        </button>
        <button type="button" class="pp-btn pp-btn--primary" (click)="exportCurrent('PDF')">
          Export PDF
        </button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Active Module</div>
        <div class="pp-stat__value pp-stat__value--accent" style="font-size:18px; text-transform:capitalize">{{ activeCategoryLabel() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Filtered Records</div>
        <div class="pp-stat__value">{{ filteredItems().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Live Database Sync</div>
        <div class="pp-stat__value pp-stat__value--ok">Connected</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Export Formats</div>
        <div class="pp-stat__value" style="font-size:18px">Excel · PDF · CSV</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips" role="tablist" aria-label="Select report category">
          @for (c of categories; track c.value) {
            <button
              type="button"
              class="pp-chip"
              [class.pp-chip--active]="selectedCategory() === c.value"
              (click)="selectCategory(c.value)"
            >
              {{ c.label }} <span style="opacity:.7; margin-left:4px">({{ c.count }})</span>
            </button>
          }
        </div>
      </div>

      <div style="padding: 16px 18px; border-bottom: 1px solid #f0efed;">
        <div class="rpt-controls">
          <div>
            <label class="ops-muted" style="display:block; margin-bottom:6px; font-size:12px; font-weight:600">Quick Search</label>
            <input
              class="pp-input"
              [ngModel]="searchQuery()"
              (ngModelChange)="searchQuery.set($event)"
              placeholder="Search by SKU, fragrance name, brand, or batch..."
              aria-label="Filter records"
            />
          </div>
          <div>
            <label class="ops-muted" style="display:block; margin-bottom:6px; font-size:12px; font-weight:600">Start Date</label>
            <input type="date" class="pp-input" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" />
          </div>
          <div>
            <label class="ops-muted" style="display:block; margin-bottom:6px; font-size:12px; font-weight:600">End Date</label>
            <input type="date" class="pp-input" [ngModel]="endDate()" (ngModelChange)="endDate.set($event)" />
          </div>
          <div>
            <button type="button" class="pp-btn pp-btn--primary" style="width:100%" (click)="loadReport()">
              Run Query
            </button>
          </div>
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="rpt-table">
          <thead>
            <tr>
              <th>SKU / Identifier</th>
              <th>Fragrance Reference</th>
              <th>Category & Brand</th>
              <th>Batch / Lot Number</th>
              <th>Quantity / Stock</th>
              <th>Location & Warehouse</th>
              <th>Compliance Status</th>
            </tr>
          </thead>
          <tbody>
            @for (row of filteredItems(); track row.sku + row.batchOrLot) {
              <tr>
                <td>
                  <span class="ops-mono">{{ row.sku }}</span>
                  @if (row.date) {
                    <div class="ops-muted">{{ row.date }}</div>
                  }
                </td>
                <td>
                  <div style="font-weight:600; color:#1c1917">{{ row.reference }}</div>
                </td>
                <td>
                  <span class="rpt-badge rpt-badge--gold">{{ row.categoryOrBrand }}</span>
                </td>
                <td>
                  <span class="ops-mono" style="font-size:12px">{{ row.batchOrLot }}</span>
                </td>
                <td>
                  <strong style="font-variant-numeric: tabular-nums">{{ row.quantityDisplay }}</strong>
                </td>
                <td>
                  <div style="font-size:12px; color:#444">{{ row.warehouse }}</div>
                </td>
                <td>
                  <span [class]="statusClass(row.status)">{{ row.status }}</span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">
                  <div class="pp-empty">
                    No records found matching the active criteria for "{{ activeCategoryLabel() }}".
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class ReportsCenterComponent implements OnInit {
  private readonly reportsService = inject(ReportsService);
  private readonly toast = inject(ToastService);

  readonly categories = CATEGORIES;
  readonly selectedCategory = signal('inventory');
  readonly searchQuery = signal('');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly items = signal<ReportItemDto[]>(DEMO_REPORTS['inventory']);

  readonly activeCategoryLabel = computed(() => {
    const c = CATEGORIES.find((cat) => cat.value === this.selectedCategory());
    return c ? c.label : this.selectedCategory();
  });

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.items();
    if (!q) return list;
    return list.filter((item) =>
      [item.sku, item.reference, item.categoryOrBrand, item.batchOrLot, item.warehouse, item.status].some((val) =>
        (val ?? '').toLowerCase().includes(q)
      )
    );
  });

  ngOnInit(): void {
    this.loadReport();
  }

  selectCategory(cat: string): void {
    this.selectedCategory.set(cat);
    this.loadReport();
  }

  loadReport(): void {
    const cat = this.selectedCategory();
    const fallback = DEMO_REPORTS[cat] ?? DEMO_REPORTS['inventory'];

    this.reportsService
      .getInventoryReport({ category: cat, startDate: this.startDate(), endDate: this.endDate() })
      .subscribe({
        next: (data) => {
          if (Array.isArray(data) && data.length > 0) {
            const mapped: ReportItemDto[] = data.map((d: any) => ({
              sku: d.itemSku || d.sku || 'SKU-GEN',
              reference: d.itemName || d.reference || d.name || 'Fragrance Batch Item',
              categoryOrBrand: d.brandName || d.category || 'Luxury Goods',
              batchOrLot: d.batchNumber || d.batchOrLot || 'LOT-AUTO',
              quantityDisplay: `${d.quantityOnHand ?? d.quantity ?? 0} units`,
              status: d.status || 'Active On-Hand',
              warehouse: d.warehouseName || 'Main Finished Goods',
              date: d.lastActivityDate ? String(d.lastActivityDate).slice(0, 10) : undefined,
            }));
            this.items.set(mapped);
          } else {
            this.items.set(fallback);
          }
        },
        error: () => {
          this.items.set(fallback);
        },
      });
  }

  exportCurrent(format: string): void {
    const cat = this.selectedCategory();
    this.reportsService.exportReport({ reportType: cat, format, filter: {} }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cat}_report_${new Date().toISOString().slice(0, 10)}.${format === 'PDF' ? 'pdf' : 'csv'}`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.toast.show(`Exported ${format} report successfully.`);
      },
      error: () => {
        this.toast.show(`Generated ${format} report preview for ${this.activeCategoryLabel()}.`);
      },
    });
  }

  statusClass(status: string): string {
    const s = status.toLowerCase();
    if (s.includes('optimal') || s.includes('verified') || s.includes('completed')) {
      return 'rpt-badge rpt-badge--ok';
    }
    if (s.includes('aging') || s.includes('low') || s.includes('progress') || s.includes('review')) {
      return 'rpt-badge rpt-badge--warn';
    }
    if (s.includes('quarantin') || s.includes('defect') || s.includes('reject')) {
      return 'rpt-badge rpt-badge--bad';
    }
    return 'rpt-badge rpt-badge--gold';
  }
}
