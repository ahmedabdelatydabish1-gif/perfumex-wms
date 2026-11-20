import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OutboundService, WaveDto } from '../services/outbound.service';
import { SalesOrderDto, SalesOrderService } from '../../sales-orders/services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const METHODS = [
  { value: 1, label: 'Single order', note: 'One order per picker. Best for urgent or large orders.' },
  { value: 2, label: 'Batch', note: 'Several orders picked together, then sorted at packing.' },
  { value: 3, label: 'Zone', note: 'Each picker works one zone; orders split across zones.' },
  { value: 4, label: 'Cluster', note: 'Picks into totes, one tote per order in the cluster.' },
];

const PLANNABLE = ['Confirmed', 'Allocated'];

const LOCAL_STYLES = `
.wv-orders { display: grid; gap: 8px; max-height: 300px; overflow: auto; }
.wv-order { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto auto; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.wv-order:hover { border-color: #c9b98f; }
.wv-order--on { border-color: #8a6d3b; background: #faf7f0; }
.wv-box { width: 16px; height: 16px; border-radius: 4px; border: 1.5px solid #a8a29e; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; color: #fff; }
.wv-order--on .wv-box { background: #8a6d3b; border-color: #8a6d3b; }
.wv-summary { display: flex; gap: 18px; flex-wrap: wrap; font-size: 13px; color: #57534e; }
.wv-summary strong { color: #1c1917; font-variant-numeric: tabular-nums; }
.wv-seq { display: inline-flex; width: 26px; height: 26px; align-items: center; justify-content: center; border-radius: 50%; background: #f5f5f4; font-size: 12px; font-weight: 700; color: #57534e; }
`;

@Component({
  selector: 'app-wave-planning',
  standalone: true,
  imports: [FormsModule, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Wave planning</div>
        <h1 class="pp-title">Wave planning</h1>
        <p class="pp-subtitle">Group confirmed orders into a wave, choose how it is picked, then release it to create the picking tasks.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadWaves()">Refresh</button>
        <button type="button" class="pp-btn pp-btn--primary" (click)="planning.set(!planning())">{{ planning() ? 'Close planner' : 'Plan a wave' }}</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">Planned waves</div><div class="pp-stat__value pp-stat__value--accent">{{ countOf('Planned') }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Released waves</div><div class="pp-stat__value">{{ countOf('Released') }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Orders in waves</div><div class="pp-stat__value">{{ totalOrders() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Orders ready to plan</div><div class="pp-stat__value pp-stat__value--ok">{{ plannable().length }}</div></div>
    </section>

    @if (planning()) {
      <section class="ops-work" style="margin-bottom:16px">
        <div class="ops-section">
          <div class="ops-section__title">1 · Picking method</div>
          <div class="ops-select-grid" style="max-height:none;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
            @for (m of methods; track m.value) {
              <button type="button" class="ops-pick" [class.ops-pick--active]="method() === m.value" (click)="method.set(m.value)">
                <span style="font-size:13px;font-weight:700">{{ m.label }}</span>
                <span class="ops-muted">{{ m.note }}</span>
              </button>
            }
          </div>
        </div>

        <div class="ops-section">
          <div class="ops-section__title">2 · Orders · {{ selectedIds().size }} selected</div>
          <div class="wv-orders">
            @for (o of plannable(); track o.id) {
              <button type="button" class="wv-order" [class.wv-order--on]="selectedIds().has(o.id)" (click)="toggleOrder(o.id)">
                <span class="wv-box">{{ selectedIds().has(o.id) ? '✓' : '' }}</span>
                <span>
                  <span class="ops-mono">{{ o.orderNumber }}</span>
                  <span class="ops-muted" style="display:block">{{ o.customerName }} · {{ o.lines.length }} lines</span>
                </span>
                <span class="pp-badge pp-badge--neutral">{{ o.priority }}</span>
                <span class="ops-muted" style="font-weight:700;color:#1c1917">{{ o.totalQuantity }} units</span>
              </button>
            } @empty {
              <div class="ops-empty">No confirmed or allocated orders in this warehouse are waiting for a wave.</div>
            }
          </div>
        </div>

        <div class="ops-section">
          <div class="ops-section__title">3 · Wave details</div>
          <div class="ops-form">
            <div class="pp-field">
              <label for="wv-team">Assigned team</label>
              <input id="wv-team" class="pp-input" [(ngModel)]="team" placeholder="e.g. Zone A pickers" />
            </div>
            <div class="pp-field">
              <label for="wv-prio">Priority</label>
              <select id="wv-prio" class="pp-input" [(ngModel)]="priority">
                <option [ngValue]="1">1 · Highest</option>
                <option [ngValue]="2">2 · High</option>
                <option [ngValue]="3">3 · Normal</option>
              </select>
            </div>
          </div>
          <div class="wv-summary">
            <span>Method <strong>{{ methodLabel(method()) }}</strong></span>
            <span>Orders <strong>{{ selectedIds().size }}</strong></span>
            <span>Units <strong>{{ selectedUnits() }}</strong></span>
          </div>
        </div>

        <div class="ops-foot">
          <button type="button" class="pp-btn pp-btn--ghost" (click)="planning.set(false)">Cancel</button>
          <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !selectedIds().size" (click)="createWave()">
            {{ busy() ? 'Creating…' : 'Create planned wave' }}
          </button>
        </div>
      </section>
    }

    <div class="ops-split">
      <aside class="ops-queue">
        <div class="ops-queue__head"><h2 class="ops-queue__title">Waves</h2><span class="ops-muted">{{ waves().length }} total</span></div>
        @for (w of waves(); track w.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="selected()?.id === w.id" (click)="selected.set(w)">
            <span class="ops-item__main">
              <span class="ops-item__title ops-mono">{{ w.waveNumber }}</span>
              <span class="ops-item__meta">{{ methodLabel(methodValue(w.pickingMethod)) }} · {{ w.totalOrders }} orders · {{ w.totalQuantity }} units</span>
            </span>
            <span [class]="w.status === 'Released' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ w.status }}</span>
          </button>
        } @empty {
          <div class="ops-empty">No waves yet. Plan a wave to group confirmed orders for picking.</div>
        }
      </aside>

      <section class="ops-work">
        @if (selected(); as w) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ methodLabel(methodValue(w.pickingMethod)) }} · Priority {{ w.priority }}</div>
              <h2 class="ops-work__title ops-mono">{{ w.waveNumber }}</h2>
            </div>
            <span [class]="w.status === 'Released' ? 'pp-badge pp-badge--ok' : 'pp-badge pp-badge--warn'">{{ w.status }}</span>
          </div>
          <div class="ops-kpis">
            <div class="ops-kpi"><div class="ops-kpi__label">Orders</div><div class="ops-kpi__value">{{ w.totalOrders }}</div></div>
            <div class="ops-kpi"><div class="ops-kpi__label">Lines</div><div class="ops-kpi__value">{{ w.totalLines }}</div></div>
            <div class="ops-kpi"><div class="ops-kpi__label">Units</div><div class="ops-kpi__value">{{ w.totalQuantity }}</div></div>
            <div class="ops-kpi"><div class="ops-kpi__label">Team</div><div class="ops-kpi__value">{{ w.assignedTeam || 'Unassigned' }}</div></div>
          </div>
          <div class="ops-section">
            <div class="ops-section__title">Orders in sequence</div>
            @for (o of w.orders ?? []; track o.id) {
              <div class="wv-order" style="cursor:default">
                <span class="wv-seq">{{ o.sequenceOrder }}</span>
                <span class="ops-mono">{{ o.orderNumber }}</span>
                <span class="ops-muted">{{ o.status }}</span>
              </div>
            }
          </div>
          <div class="ops-foot">
            @if (w.status === 'Planned') {
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="release(w)">Release and create picking tasks</button>
            } @else {
              <span class="ops-banner ops-banner--ok" style="margin-right:auto">Released{{ w.releasedAt ? ' · ' + (w.releasedAt | slice: 0 : 16) : '' }}. Picking tasks are in the picking queue.</span>
            }
          </div>
        } @else {
          <div class="ops-empty">Select a wave to see its orders and release it.</div>
        }
      </section>
    </div>
  `,
})
export class WavePlanningComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly salesOrders = inject(SalesOrderService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly methods = METHODS;
  readonly planning = signal(false);
  readonly busy = signal(false);
  readonly method = signal<number>(3);
  readonly waves = signal<WaveDto[]>([]);
  readonly orders = signal<SalesOrderDto[]>([]);
  readonly selected = signal<WaveDto | null>(null);
  readonly selectedIds = signal<Set<string>>(new Set());

  team = '';
  priority = 3;

  readonly plannable = computed(() => this.orders().filter((o) => PLANNABLE.includes(o.status)));
  readonly selectedUnits = computed(() =>
    this.plannable().filter((o) => this.selectedIds().has(o.id)).reduce((n, o) => n + (o.totalQuantity || 0), 0),
  );
  readonly totalOrders = computed(() => this.waves().reduce((n, w) => n + (w.totalOrders || 0), 0));

  ngOnInit(): void {
    this.loadWaves();
    this.loadOrders();
  }

  loadWaves(): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return;
    this.outbound.getWaves(warehouse).subscribe({
      next: (list) => {
        this.waves.set(list ?? []);
        const current = this.selected();
        this.selected.set(current ? (list ?? []).find((w) => w.id === current.id) ?? null : null);
      },
      error: () => this.toast.show('Could not load waves.'),
    });
  }

  loadOrders(): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return;
    this.salesOrders.getOrders({ warehouseId: warehouse }).subscribe({
      next: (list) => this.orders.set(list ?? []),
      error: () => this.toast.show('Could not load sales orders.'),
    });
  }

  toggleOrder(id: string): void {
    this.selectedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  createWave(): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return this.toast.show('Choose a warehouse first.');
    if (!this.selectedIds().size) return this.toast.show('Select at least one order.');
    this.busy.set(true);
    this.outbound
      .createWave({
        warehouseId: warehouse,
        pickingMethod: this.method(),
        salesOrderIds: [...this.selectedIds()],
        priority: this.priority,
        assignedTeam: this.team.trim() || undefined,
      })
      .subscribe({
        next: (w) => {
          this.busy.set(false);
          this.toast.show(`Wave ${w.waveNumber} planned with ${w.totalOrders} orders.`);
          this.selectedIds.set(new Set());
          this.planning.set(false);
          this.selected.set(w);
          this.loadWaves();
          this.loadOrders();
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Could not plan the wave. Check the orders are allocated.'));
        },
      });
  }

  release(w: WaveDto): void {
    this.busy.set(true);
    this.outbound.releaseWave(w.id).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.toast.show(`Wave ${done.waveNumber} released. Picking tasks created.`);
        this.selected.set(done);
        this.loadWaves();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not release the wave.'));
      },
    });
  }

  countOf(status: string): number {
    return this.waves().filter((w) => w.status === status).length;
  }

  methodValue(label: string | number): number {
    if (typeof label === 'number') return label;
    const key = String(label).toLowerCase().replace(/[^a-z0-9]/g, '');
    const map: Record<string, number> = {
      single: 1, singleorder: 1, '1': 1,
      batch: 2, batchpicking: 2, '2': 2,
      zone: 3, zonepicking: 3, '3': 3,
      cluster: 4, clusterpicking: 4, clustertotebin: 4, '4': 4,
    };
    return map[key] ?? 0;
  }

  methodLabel(value: number): string {
    return METHODS.find((m) => m.value === value)?.label ?? 'Method';
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
