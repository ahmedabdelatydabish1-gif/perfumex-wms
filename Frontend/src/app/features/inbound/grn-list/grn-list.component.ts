import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { InboundService, GrnDto } from '../services/inbound.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

type FilterType = 'all' | 'Posted' | 'Draft' | 'variances' | 'unplanned';

const LOCAL_STYLES = `
.grn-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.grn-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; white-space: nowrap; }
.grn-table td { padding: 14px 16px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.grn-table tr:last-child td { border-bottom: 0; }
.grn-table tbody tr:hover { background: #fbfbf9; }
.grn-num { text-align: end; font-variant-numeric: tabular-nums; }
.grn-actions { display: flex; gap: 8px; justify-content: flex-end; align-items: center; flex-wrap: wrap; }
.grn-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12.5px; font-weight: 700; letter-spacing: -0.01em; color: #1c1917; }
.grn-sub { font-size: 12px; color: #78716c; margin-top: 2px; }
.grn-tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.grn-tag--warn { background: #fef3c7; color: #92400e; }
.grn-tag--ok { background: #dcfce7; color: #166534; }
.grn-tag--info { background: #e0f2fe; color: #075985; }
.grn-qc-btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; text-decoration: none; background: #faf7f0; color: #8a6d3b; border: 1px solid #e2d9c8; transition: all .15s ease; }
.grn-qc-btn:hover { background: #8a6d3b; color: #fff; border-color: #8a6d3b; }
.grn-view-btn { display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; background: #fff; color: #44403c; border: 1px solid #d6d3d1; cursor: pointer; transition: all .15s ease; }
.grn-view-btn:hover { background: #f5f5f4; color: #1c1917; }
.grn-pulse-dot { width: 6px; height: 6px; border-radius: 50%; background: #16a34a; box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.7); animation: grnPulse 2s infinite; }
@keyframes grnPulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(22, 163, 74, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
}
`;

@Component({
  selector: 'app-grn-list',
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Inbound · Warehouse Operations</div>
        <h1 class="pp-title">{{ 'pg.grn-list.1' | t }}</h1>
        <p class="pp-subtitle">Inspect posted warehouse receipts, variances, and navigate directly to QC inspection records.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadGrns()" [disabled]="isLoading()">
          @if (isLoading()) {
            <span>Loading...</span>
          } @else {
            <span>Refresh</span>
          }
        </button>
        <a class="pp-btn pp-btn--primary" routerLink="/inbound/receiving">+ Start Receiving</a>
      </div>
    </header>

    <!-- Stats Strip -->
    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Total GRNs</div>
        <div class="pp-stat__value">{{ totalCount() }}</div>
        <div class="grn-sub">Recorded warehouse receipts</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Posted to Stock</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ postedCount() }}</div>
        <div class="grn-sub">Stock ledger updated</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">With Variances</div>
        <div class="pp-stat__value" [class.pp-stat__value--danger]="varianceCount() > 0">{{ varianceCount() }}</div>
        <div class="grn-sub">Quantity discrepancies logged</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Unplanned</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ unplannedCount() }}</div>
        <div class="grn-sub">No pre-existing ASN</div>
      </div>
    </section>

    <!-- Main Table Panel -->
    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips" role="tablist" aria-label="Filter receipts">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="activeFilter() === f.value" (click)="activeFilter.set(f.value)">
              {{ f.label }} <span style="opacity: 0.75; font-size: 11px;">({{ countForFilter(f.value) }})</span>
            </button>
          }
        </div>
        <div style="position: relative; min-width: 260px; max-width: 340px; width: 100%;">
          <input
            class="pp-input"
            style="padding-left: 32px;"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Search GRN #, ASN, Supplier, PO..."
            aria-label="Search GRN records"
          />
          <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: #a8a29e; pointer-events: none;">🔍</span>
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="grn-table">
          <thead>
            <tr>
              <th>GRN #</th>
              <th>ASN Ref</th>
              <th>Supplier & Warehouse</th>
              <th>Receipt Date</th>
              <th>Lines & Variances</th>
              <th>Posting Status</th>
              <th style="text-align: end;">QC & Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (grn of filteredGrns(); track grn.id) {
              <tr>
                <td>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span class="grn-mono">{{ grn.grnNumber }}</span>
                    @if (grn.isUnplanned) {
                      <span class="grn-tag grn-tag--warn">Unplanned</span>
                    }
                  </div>
                  @if (grn.poReference) {
                    <div class="grn-sub">PO: {{ grn.poReference }}</div>
                  }
                </td>
                <td>
                  @if (grn.asnNumber) {
                    <span class="grn-mono" style="color: #64748b;">{{ grn.asnNumber }}</span>
                  } @else {
                    <span style="color: #a8a29e; font-style: italic; font-size: 12px;">Direct Receiving</span>
                  }
                </td>
                <td>
                  <div style="font-weight: 600; color: #1c1917;">{{ grn.supplierName || 'Distributor Fragrance' }}</div>
                  <div class="grn-sub">{{ grn.warehouseName || 'Main Hub' }}</div>
                </td>
                <td>
                  <div style="font-weight: 500;">{{ grn.receivedAt | slice:0:10 }}</div>
                  <div class="grn-sub">{{ grn.receivedAt | slice:11:19 }}</div>
                </td>
                <td>
                  <div style="font-weight: 600;">{{ grn.lines.length }} {{ grn.lines.length === 1 ? 'line' : 'lines' }}</div>
                  @if (grn.variances && grn.variances.length > 0) {
                    <div class="grn-tag grn-tag--warn" style="margin-top: 3px;">
                      ⚠️ {{ grn.variances.length }} {{ grn.variances.length === 1 ? 'variance' : 'variances' }}
                    </div>
                  } @else {
                    <div class="grn-sub" style="color: #16a34a;">✓ Matched</div>
                  }
                </td>
                <td>
                  @if (grn.postingStatus === 'Posted') {
                    <span class="pp-badge pp-badge--ok">
                      <span class="grn-pulse-dot"></span>
                      Posted
                    </span>
                  } @else {
                    <span class="pp-badge pp-badge--warn">{{ grn.postingStatus || 'Pending' }}</span>
                  }
                  @if (grn.postedStockTransactionId) {
                    <div class="grn-sub" style="font-family: monospace; font-size: 10px;" [title]="grn.postedStockTransactionId">
                      Tx: {{ grn.postedStockTransactionId | slice:0:8 }}…
                    </div>
                  }
                </td>
                <td>
                  <div class="grn-actions">
                    <button type="button" class="grn-view-btn" (click)="openDetails(grn)">
                      View Details
                    </button>
                    <a [routerLink]="['/quality/inspections']" [queryParams]="{ grn: grn.grnNumber }" class="grn-qc-btn">
                      Inspect in QC →
                    </a>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">
                  <div class="pp-empty">
                    <div style="font-size: 32px; margin-bottom: 8px;">📦</div>
                    <div style="font-weight: 600; color: #1c1917; font-size: 15px;">No Goods Receipt Notes Found</div>
                    <p style="max-width: 420px; margin: 4px auto 16px; color: #78716c;">
                      @if (searchQuery()) {
                        No receipts match your search query "{{ searchQuery() }}".
                      } @else {
                        No posted warehouse receipts yet. Receive incoming perfume goods via the receiving terminal.
                      }
                    </p>
                    <a routerLink="/inbound/receiving" class="pp-btn pp-btn--primary pp-btn--sm">+ Start Receiving</a>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- Detail Modal -->
    @if (selectedGrn(); as grn) {
      <div class="pp-overlay" (click)="closeDetails()">
        <div class="pp-modal" style="max-width: 820px;" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-eyebrow">Goods Receipt Note Overview</div>
              <h2 class="pp-modal__title">{{ grn.grnNumber }}</h2>
              <div class="grn-sub">Received at {{ grn.receivedAt | slice:0:10 }} {{ grn.receivedAt | slice:11:19 }}</div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="closeDetails()" aria-label="Close modal">✕</button>
          </div>

          <div class="pp-modal__body">
            <!-- Quick Facts -->
            <div class="pp-facts">
              <div class="pp-fact">
                <div class="pp-fact__label">Supplier</div>
                <div class="pp-fact__value" style="font-size: 13px;">{{ grn.supplierName || 'Distributor Fragrance' }}</div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">Warehouse</div>
                <div class="pp-fact__value" style="font-size: 13px;">{{ grn.warehouseName || 'Main Hub' }}</div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">ASN Reference</div>
                <div class="pp-fact__value grn-mono" style="font-size: 13px;">{{ grn.asnNumber || 'Direct' }}</div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">PO Reference</div>
                <div class="pp-fact__value" style="font-size: 13px;">{{ grn.poReference || '—' }}</div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">Posting Status</div>
                <div class="pp-fact__value">
                  <span class="pp-badge pp-badge--ok">{{ grn.postingStatus }}</span>
                </div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">Stock Tx ID</div>
                <div class="pp-fact__value grn-mono" style="font-size: 11px;">{{ grn.postedStockTransactionId || '—' }}</div>
              </div>
            </div>

            @if (grn.notes) {
              <div style="padding: 12px; background: #fafaf9; border-radius: 8px; border: 1px solid #e7e5e4; font-size: 12px; color: #44403c;">
                <strong>Notes:</strong> {{ grn.notes }}
              </div>
            }

            <!-- Lines Table -->
            <div>
              <h3 class="pp-section-title" style="margin-bottom: 10px;">Received Item Lines ({{ grn.lines.length }})</h3>
              <div class="pp-table-wrap" style="border: 1px solid #e7e5e4; border-radius: 8px;">
                <table class="pp-table">
                  <thead>
                    <tr>
                      <th>Item / SKU</th>
                      <th class="pp-num">Expected</th>
                      <th class="pp-num">Received</th>
                      <th>UOM</th>
                      <th>Batch / Expiry</th>
                      <th>Destination Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (line of grn.lines; track line.id) {
                      <tr>
                        <td>
                          <div style="font-weight: 600; color: #1c1917;">{{ line.itemName || line.itemSku }}</div>
                          <div class="grn-sub grn-mono">{{ line.itemSku }}</div>
                        </td>
                        <td class="pp-num">{{ line.expectedQuantity }}</td>
                        <td class="pp-num" style="font-weight: 700; color: #1c1917;">{{ line.receivedQuantity }}</td>
                        <td>{{ line.uomCode || 'PCS' }}</td>
                        <td>
                          @if (line.batchNumber) {
                            <div class="grn-mono" style="font-size: 12px; color: #854d0e;">{{ line.batchNumber }}</div>
                            <div class="grn-sub">Exp: {{ line.expiryDate ? (line.expiryDate | slice:0:10) : '—' }}</div>
                          } @else {
                            <span style="color: #a8a29e;">—</span>
                          }
                        </td>
                        <td>
                          @if (line.destinationLocationBarcode) {
                            <span class="grn-mono" style="font-size: 12px; background: #f5f5f4; padding: 2px 6px; border-radius: 4px;">{{ line.destinationLocationBarcode }}</span>
                          } @else {
                            <span style="color: #a8a29e;">—</span>
                          }
                        </td>
                      </tr>
                    } @empty {
                      <tr><td colspan="6" style="text-align: center; padding: 16px; color: #a8a29e;">No lines recorded.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Variances Table (if any) -->
            @if (grn.variances && grn.variances.length > 0) {
              <div>
                <h3 class="pp-section-title" style="margin-bottom: 10px; color: #b91c1c;">Logged Variances ({{ grn.variances.length }})</h3>
                <div class="pp-table-wrap" style="border: 1px solid #fecdd3; border-radius: 8px;">
                  <table class="pp-table">
                    <thead style="background: #fff1f2;">
                      <tr>
                        <th>Item SKU</th>
                        <th class="pp-num">Expected</th>
                        <th class="pp-num">Received</th>
                        <th class="pp-num">Variance</th>
                        <th>Type</th>
                        <th>Approval Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (v of grn.variances; track v.id) {
                        <tr>
                          <td class="grn-mono" style="font-weight: 600;">{{ v.itemSku || v.itemId }}</td>
                          <td class="pp-num">{{ v.expectedQuantity }}</td>
                          <td class="pp-num">{{ v.receivedQuantity }}</td>
                          <td class="pp-num" style="font-weight: 700;" [style.color]="v.varianceQuantity < 0 ? '#b91c1c' : '#047857'">
                            {{ v.varianceQuantity > 0 ? '+' : '' }}{{ v.varianceQuantity }}
                          </td>
                          <td><span class="grn-tag grn-tag--warn">{{ v.varianceType }}</span></td>
                          <td><span class="pp-badge pp-badge--neutral">{{ v.approvalStatus }}</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }
          </div>

          <div class="pp-modal__foot">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="closeDetails()">Close</button>
            <a [routerLink]="['/quality/inspections']" [queryParams]="{ grn: selectedGrn()?.grnNumber }" class="pp-btn pp-btn--primary">Inspect in QC →</a>
          </div>
        </div>
      </div>
    }
  `
})
export class GrnListComponent implements OnInit {
  private readonly inbound = inject(InboundService);
  private readonly route = inject(ActivatedRoute);

  readonly grns = signal<GrnDto[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly activeFilter = signal<FilterType>('all');
  readonly selectedGrn = signal<GrnDto | null>(null);

  readonly filters: { value: FilterType; label: string }[] = [
    { value: 'all', label: 'All Receipts' },
    { value: 'Posted', label: 'Posted' },
    { value: 'Draft', label: 'Pending' },
    { value: 'variances', label: 'With Variances' },
    { value: 'unplanned', label: 'Unplanned' },
  ];

  readonly totalCount = computed(() => this.grns().length);
  readonly postedCount = computed(() => this.grns().filter(g => g.postingStatus === 'Posted').length);
  readonly varianceCount = computed(() => this.grns().filter(g => (g.variances?.length ?? 0) > 0).length);
  readonly unplannedCount = computed(() => this.grns().filter(g => g.isUnplanned).length);

  readonly filteredGrns = computed(() => {
    let list = this.grns();
    const f = this.activeFilter();
    if (f === 'Posted') list = list.filter(g => g.postingStatus === 'Posted');
    else if (f === 'Draft') list = list.filter(g => g.postingStatus !== 'Posted');
    else if (f === 'variances') list = list.filter(g => (g.variances?.length ?? 0) > 0);
    else if (f === 'unplanned') list = list.filter(g => g.isUnplanned);

    const q = this.searchQuery().trim().toLowerCase();
    if (q) {
      list = list.filter(g =>
        (g.grnNumber && g.grnNumber.toLowerCase().includes(q)) ||
        (g.asnNumber && g.asnNumber.toLowerCase().includes(q)) ||
        (g.supplierName && g.supplierName.toLowerCase().includes(q)) ||
        (g.poReference && g.poReference.toLowerCase().includes(q)) ||
        (g.warehouseName && g.warehouseName.toLowerCase().includes(q))
      );
    }
    return list;
  });

  countForFilter(filter: FilterType): number {
    if (filter === 'all') return this.grns().length;
    if (filter === 'Posted') return this.postedCount();
    if (filter === 'Draft') return this.grns().filter(g => g.postingStatus !== 'Posted').length;
    if (filter === 'variances') return this.varianceCount();
    if (filter === 'unplanned') return this.unplannedCount();
    return 0;
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const q = params['search'] || params['grn'] || params['grnNumber'];
      if (q) {
        this.searchQuery.set(q);
      }
    });
    this.loadGrns();
  }

  loadGrns(): void {
    this.isLoading.set(true);
    this.inbound.getGrns().subscribe({
      next: (res) => {
        this.grns.set(res || []);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  openDetails(grn: GrnDto): void {
    this.selectedGrn.set(grn);
  }

  closeDetails(): void {
    this.selectedGrn.set(null);
  }
}
