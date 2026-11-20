import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  BatchOption,
  InterWarehouseTransferDto,
  ItemOption,
  LocationOption,
  TaskService,
} from '../services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

type TransferFilter = 'all' | 'Approved' | 'transit' | 'PartiallyReceived' | 'closed';
type TransferLine = InterWarehouseTransferDto['lines'][number];

interface NewTransferLine {
  item: ItemOption;
  quantity: number;
  batchId: string;
  batches: BatchOption[];
}

const LOCAL_STYLES = `
.tr-route { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tr-arrow { color: #a8a29e; }
.tw-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px; white-space: nowrap; }
.tw-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.tw-badge--ready { background: #eff6ff; color: #1d4ed8; }
.tw-badge--transit { background: #fffbeb; color: #92400e; }
.tw-badge--variance { background: #fef2f2; color: #b91c1c; }
.tw-badge--closed { background: #ecfdf5; color: #047857; }
.tw-badge--neutral { background: #f5f5f4; color: #57534e; }
.tr-form { display: grid; gap: 14px; padding: 20px; }
.tr-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 20px; border-top: 1px solid #e7e5e4; background: #fafaf9; }
.tr-picks { display: flex; flex-wrap: wrap; gap: 6px; }
.tr-line { display: grid; grid-template-columns: 1fr 110px 170px 32px; gap: 8px; align-items: center; }
@media (max-width: 720px) { .tr-line { grid-template-columns: 1fr; } }
.tr-hint { font-size: 12px; color: #78716c; }
`;

@Component({
  selector: 'app-transfers',
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Tasks · Inter-warehouse</div>
        <h1 class="pp-title">Inter-warehouse transfers</h1>
        <p class="pp-subtitle">Stock moves from one warehouse to another in four steps: approve, dispatch, receive at the destination, then close.</p>
      </div>
      <div class="pp-actions">
        <a class="pp-btn pp-btn--ghost" routerLink="/tasks/relocation">Bin relocation</a>
        <button type="button" class="pp-btn pp-btn--primary" (click)="openCreate()">New transfer order</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">All transfers</div>
        <div class="pp-stat__value">{{ transfers().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Ready to dispatch</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ countOf('Approved') }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">In transit</div>
        <div class="pp-stat__value">{{ inTransitCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Needs reconciliation</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ countOf('PartiallyReceived') }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === f.value" (click)="filter.set(f.value)">
              {{ f.label }}
            </button>
          }
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>Transfer</th>
              <th>Route</th>
              <th class="pp-num">Lines</th>
              <th class="pp-num">Requested → Received</th>
              <th>Carrier & tracking</th>
              <th>Status</th>
              <th class="pp-center">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (t of filtered(); track t.id) {
              <tr>
                <td><span class="pp-code">{{ t.transferNumber }}</span></td>
                <td>
                  <div class="tr-route">
                    <span class="pp-strong">{{ t.sourceWarehouseName }}</span>
                    <span class="tr-arrow">→</span>
                    <span class="pp-strong">{{ t.destinationWarehouseName }}</span>
                  </div>
                </td>
                <td class="pp-num">{{ t.lines.length }}</td>
                <td class="pp-num">{{ requested(t) }} → {{ received(t) }}</td>
                <td>
                  <div class="pp-sub">{{ t.shippingCarrier || '—' }}</div>
                  @if (t.trackingNumber) {
                    <div class="pp-code">{{ t.trackingNumber }}</div>
                  }
                </td>
                <td><span [class]="'tw-badge ' + statusTone(t.status)">{{ statusLabel(t.status) }}</span></td>
                <td class="pp-center">
                  @switch (t.status) {
                    @case ('Approved') {
                      <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openDispatch(t)">Dispatch</button>
                    }
                    @case ('Dispatched') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openReceive(t)">Receive at destination</button>
                    }
                    @case ('InTransit') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openReceive(t)">Receive at destination</button>
                    }
                    @case ('PartiallyReceived') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openReconcile(t)">Reconcile</button>
                    }
                    @case ('Received') {
                      <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="close(t)">Close transfer</button>
                    }
                    @default {
                      <span class="pp-sub">—</span>
                    }
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">
                  <div class="pp-empty">No inter-warehouse transfers in this view.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (creating()) {
      <div class="pp-overlay" (click)="creating.set(false)">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-eyebrow">Tasks · Inter-warehouse</div>
              <h2 class="pp-modal__title">New transfer order</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="Close" (click)="creating.set(false)">×</button>
          </div>
          <div class="tr-form">
            <div class="pp-field">
              <label for="tr-dest">Destination warehouse</label>
              <select id="tr-dest" class="pp-input" [(ngModel)]="newDestinationId">
                <option value="">Choose a warehouse</option>
                @for (w of warehouses(); track w.id) {
                  <option [value]="w.id">{{ w.name }}</option>
                }
              </select>
            </div>
            <div class="pp-field">
              <label for="tr-search">Add item</label>
              <input id="tr-search" class="pp-input" [ngModel]="itemQuery" (ngModelChange)="searchItems($event)" placeholder="Search by SKU or name" autocomplete="off" />
              @if (itemResults().length) {
                <div class="tr-picks">
                  @for (item of itemResults(); track item.id) {
                    <button type="button" class="pp-chip" (click)="addLine(item)">{{ item.sku }} · {{ item.nameEn || item.nameAr }}</button>
                  }
                </div>
              }
            </div>
            @for (line of newLines(); track line.item.id; let i = $index) {
              <div class="tr-line">
                <div>
                  <div class="pp-code">{{ line.item.sku }}</div>
                  <div class="pp-sub">{{ line.item.nameEn || line.item.nameAr }}</div>
                </div>
                <input class="pp-input" type="number" min="0" step="any" aria-label="Quantity"
                  [ngModel]="line.quantity" (ngModelChange)="patchLine(i, { quantity: $event })" />
                <select class="pp-input" aria-label="Batch" [ngModel]="line.batchId" (ngModelChange)="patchLine(i, { batchId: $event })">
                  <option value="">Any batch</option>
                  @for (b of line.batches; track b.id) {
                    <option [value]="b.id" [disabled]="b.isExpired">{{ b.number }}{{ b.isExpired ? ' (expired)' : '' }}</option>
                  }
                </select>
                <button type="button" class="pp-icon-btn" aria-label="Remove line" (click)="removeLine(i)">×</button>
              </div>
            } @empty {
              <div class="tr-hint">Add at least one item to the transfer.</div>
            }
            <div class="pp-field">
              <label for="tr-notes">Notes</label>
              <input id="tr-notes" class="pp-input" [(ngModel)]="newNotes" placeholder="Optional" />
            </div>
          </div>
          <div class="tr-foot">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="creating.set(false)">Cancel</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="submitCreate()">
              {{ busy() ? 'Creating…' : 'Create transfer' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (receiving(); as t) {
      <div class="pp-overlay" (click)="receiving.set(null)">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-code">{{ t.transferNumber }}</div>
              <h2 class="pp-modal__title">Receive at destination</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="Close" (click)="receiving.set(null)">×</button>
          </div>
          <div class="tr-form">
            <div class="pp-field">
              <label for="rc-line">Line</label>
              <select id="rc-line" class="pp-input" [ngModel]="recvLineId" (ngModelChange)="selectRecvLine($event)">
                @for (l of t.lines; track l.id) {
                  <option [value]="l.id">{{ l.itemSku }} · {{ l.itemName }} ({{ remaining(l) }} to receive)</option>
                }
              </select>
            </div>
            <div class="pp-field">
              <label for="rc-barcode">Scan the item barcode</label>
              <input id="rc-barcode" class="pp-input" [(ngModel)]="recvBarcode" autocomplete="off" placeholder="Scan or type the code" />
            </div>
            <div class="pp-field">
              <label for="rc-qty">Received quantity</label>
              <input id="rc-qty" class="pp-input" type="number" min="0" step="any" [(ngModel)]="recvQty" />
            </div>
            <div class="pp-field">
              <label for="rc-loc">Destination bin</label>
              <select id="rc-loc" class="pp-input" [(ngModel)]="recvLocationId">
                <option value="">Choose a bin</option>
                @for (loc of recvLocations(); track loc.id) {
                  <option [value]="loc.id">{{ loc.code }} · {{ loc.name }}</option>
                }
              </select>
            </div>
          </div>
          <div class="tr-foot">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="receiving.set(null)">Cancel</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="confirmReceive(t)">
              {{ busy() ? 'Receiving…' : 'Confirm receipt' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (reconciling(); as t) {
      <div class="pp-overlay" (click)="reconciling.set(null)">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-code">{{ t.transferNumber }}</div>
              <h2 class="pp-modal__title">Reconcile variance</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="Close" (click)="reconciling.set(null)">×</button>
          </div>
          <div class="tr-form">
            <div class="pp-field">
              <label for="rv-variance">Variance</label>
              <select id="rv-variance" class="pp-input" [(ngModel)]="varianceId">
                @for (v of openVariances(t); track v.id) {
                  <option [value]="v.id">{{ v.itemSku }} · short by {{ v.varianceQuantity }}</option>
                }
              </select>
            </div>
            <div class="pp-field">
              <label for="rv-status">Decision</label>
              <select id="rv-status" class="pp-input" [(ngModel)]="varianceStatus">
                <option value="LostConfirmed">Loss confirmed</option>
                <option value="ExceptionApproved">Exception approved</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div class="pp-field">
              <label for="rv-cause">Root cause</label>
              <input id="rv-cause" class="pp-input" [(ngModel)]="rootCause" placeholder="e.g. damaged in transit" />
            </div>
            <div class="pp-field">
              <label for="rv-notes">Resolution notes</label>
              <input id="rv-notes" class="pp-input" [(ngModel)]="resolutionNotes" placeholder="What was done about it" />
            </div>
          </div>
          <div class="tr-foot">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="reconciling.set(null)">Cancel</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="confirmReconcile(t)">
              {{ busy() ? 'Saving…' : 'Save decision' }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (dispatching(); as t) {
      <div class="pp-overlay" (click)="dispatching.set(null)">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-code">{{ t.transferNumber }}</div>
              <h2 class="pp-modal__title">Dispatch transfer</h2>
            </div>
            <button type="button" class="pp-icon-btn" aria-label="Close" (click)="dispatching.set(null)">×</button>
          </div>
          <div class="tr-form">
            <div class="pp-field">
              <label for="tr-carrier">Carrier</label>
              <input id="tr-carrier" class="pp-input" [(ngModel)]="carrier" placeholder="e.g. DHL Express" />
            </div>
            <div class="pp-field">
              <label for="tr-tracking">Tracking number</label>
              <input id="tr-tracking" class="pp-input" [(ngModel)]="tracking" placeholder="Optional" />
            </div>
            <div class="pp-sub">Dispatching issues the stock out of {{ t.sourceWarehouseName }} and marks it in transit.</div>
          </div>
          <div class="tr-foot">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="dispatching.set(null)">Cancel</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="confirmDispatch(t)">
              {{ busy() ? 'Dispatching…' : 'Confirm dispatch' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class TransfersComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);

  readonly transfers = signal<InterWarehouseTransferDto[]>([]);
  readonly filter = signal<TransferFilter>('all');
  readonly dispatching = signal<InterWarehouseTransferDto | null>(null);
  readonly receiving = signal<InterWarehouseTransferDto | null>(null);
  readonly reconciling = signal<InterWarehouseTransferDto | null>(null);
  readonly creating = signal(false);
  readonly busy = signal(false);

  readonly warehouses = signal<{ id: string; name: string }[]>([]);
  readonly itemResults = signal<ItemOption[]>([]);
  readonly newLines = signal<NewTransferLine[]>([]);
  readonly recvLocations = signal<LocationOption[]>([]);

  carrier = '';
  tracking = '';
  newDestinationId = '';
  newNotes = '';
  itemQuery = '';
  recvLineId = '';
  recvBarcode = '';
  recvQty = 0;
  recvLocationId = '';
  varianceId = '';
  varianceStatus = 'Resolved';
  rootCause = '';
  resolutionNotes = '';

  readonly filters: { value: TransferFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'Approved', label: 'Ready to dispatch' },
    { value: 'transit', label: 'In transit' },
    { value: 'PartiallyReceived', label: 'Needs reconciliation' },
    { value: 'closed', label: 'Received & closed' },
  ];

  readonly filtered = computed(() => {
    const f = this.filter();
    return this.transfers().filter((t) => {
      if (f === 'all') return true;
      if (f === 'transit') return t.status === 'Dispatched' || t.status === 'InTransit';
      if (f === 'closed') return t.status === 'Received' || t.status === 'Closed';
      return t.status === f;
    });
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.taskService.getInterWarehouseTransfers().subscribe({
      next: (res) => this.transfers.set(res),
      error: () => this.transfers.set([]),
    });
  }

  countOf(status: string): number {
    return this.transfers().filter((t) => t.status === status).length;
  }

  inTransitCount(): number {
    return this.transfers().filter((t) => t.status === 'Dispatched' || t.status === 'InTransit').length;
  }

  requested(t: InterWarehouseTransferDto): number {
    return t.lines.reduce((sum, l) => sum + Number(l.requestedQuantity || 0), 0);
  }

  received(t: InterWarehouseTransferDto): number {
    return t.lines.reduce((sum, l) => sum + Number(l.receivedQuantity || 0), 0);
  }

  /** Quantity still expected at the destination for a line: what was shipped (or requested) minus what was received. */
  remaining(l: TransferLine): number {
    const expected = Number(l.shippedQuantity || l.requestedQuantity || 0);
    return Math.max(0, expected - Number(l.receivedQuantity || 0));
  }

  openVariances(t: InterWarehouseTransferDto): InterWarehouseTransferDto['variances'] {
    return t.variances.filter((v) => v.investigationStatus !== 'Resolved');
  }

  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      Draft: 'Draft',
      PendingApproval: 'Pending approval',
      Approved: 'Ready to dispatch',
      Picking: 'Picking',
      Dispatched: 'Dispatched',
      InTransit: 'In transit',
      PartiallyReceived: 'Partially received',
      Received: 'Received',
      Closed: 'Closed',
    };
    return labels[status] ?? status;
  }

  statusTone(status: string): string {
    switch (status) {
      case 'Approved': return 'tw-badge--ready';
      case 'Dispatched':
      case 'InTransit': return 'tw-badge--transit';
      case 'PartiallyReceived': return 'tw-badge--variance';
      case 'Received':
      case 'Closed': return 'tw-badge--closed';
      default: return 'tw-badge--neutral';
    }
  }

  // ---- New transfer order ----

  openCreate(): void {
    if (!this.activeContext.context().warehouseId) {
      this.toast.show('Choose the source warehouse first.');
      return;
    }
    this.newDestinationId = '';
    this.newNotes = '';
    this.itemQuery = '';
    this.itemResults.set([]);
    this.newLines.set([]);
    this.creating.set(true);

    if (!this.warehouses().length) {
      this.taskService.getWarehouses().subscribe({
        next: (res) => {
          const list: { id: string; name: string }[] = Array.isArray(res) ? res : res?.items ?? [];
          const source = this.activeContext.context().warehouseId;
          this.warehouses.set(list.filter((w) => w.id !== source));
        },
        error: () => this.toast.show('Could not load the warehouses.'),
      });
    }
  }

  searchItems(query: string): void {
    this.itemQuery = query;
    const term = query.trim();
    if (!term) {
      this.itemResults.set([]);
      return;
    }
    this.taskService.searchItemsForTransfer(term).subscribe({
      next: (res) => this.itemResults.set(res.items ?? []),
      error: () => this.itemResults.set([]),
    });
  }

  addLine(item: ItemOption): void {
    if (this.newLines().some((l) => l.item.id === item.id)) {
      this.toast.show(`${item.sku} is already on this transfer.`);
      return;
    }
    this.newLines.update((list) => [...list, { item, quantity: 1, batchId: '', batches: [] }]);
    this.itemQuery = '';
    this.itemResults.set([]);
    this.taskService.getItemBatches(item.id).subscribe({
      next: (batches) => this.newLines.update((list) => list.map((l) => (l.item.id === item.id ? { ...l, batches } : l))),
      error: () => this.toast.show(`Could not load batches for ${item.sku}.`),
    });
  }

  patchLine(index: number, patch: Partial<Pick<NewTransferLine, 'quantity' | 'batchId'>>): void {
    this.newLines.update((list) => list.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  removeLine(index: number): void {
    this.newLines.update((list) => list.filter((_, i) => i !== index));
  }

  submitCreate(): void {
    const sourceWarehouseId = this.activeContext.context().warehouseId;
    const lines = this.newLines();
    if (!sourceWarehouseId || !this.newDestinationId) {
      this.toast.show('Choose a destination warehouse.');
      return;
    }
    if (!lines.length) {
      this.toast.show('Add at least one item.');
      return;
    }
    if (lines.some((l) => !(Number(l.quantity) > 0))) {
      this.toast.show('Every line needs a quantity greater than zero.');
      return;
    }

    this.busy.set(true);
    this.taskService
      .createInterWarehouseTransfer({
        sourceWarehouseId,
        destinationWarehouseId: this.newDestinationId,
        notes: this.newNotes.trim() || null,
        lines: lines.map((l) => ({
          itemId: l.item.id,
          quantity: Number(l.quantity),
          uomId: l.item.baseUomId,
          batchId: l.batchId || null,
          serialId: null,
        })),
      })
      .subscribe({
        next: (t) => {
          this.busy.set(false);
          this.creating.set(false);
          this.toast.show(`Transfer ${t.transferNumber} created.`);
          this.load();
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Could not create the transfer. Check the stock and the lines.'));
        },
      });
  }

  // ---- Dispatch ----

  openDispatch(t: InterWarehouseTransferDto): void {
    this.carrier = t.shippingCarrier ?? '';
    this.tracking = t.trackingNumber ?? '';
    this.dispatching.set(t);
  }

  confirmDispatch(t: InterWarehouseTransferDto): void {
    this.busy.set(true);
    this.taskService.dispatchTransfer(t.id, this.carrier.trim() || undefined, this.tracking.trim() || undefined).subscribe({
      next: () => {
        this.busy.set(false);
        this.dispatching.set(null);
        this.toast.show(`Transfer ${t.transferNumber} dispatched. Stock is now in transit.`);
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Dispatch failed. Check the stock in the source warehouse.'));
      },
    });
  }

  // ---- Receive at destination ----

  openReceive(t: InterWarehouseTransferDto): void {
    const first = t.lines.find((l) => this.remaining(l) > 0) ?? t.lines[0];
    this.receiving.set(t);
    this.recvLocations.set([]);
    this.recvLocationId = '';
    this.selectRecvLine(first?.id ?? '');

    this.taskService.getWarehouseLocations(t.destinationWarehouseId).subscribe({
      next: (res) => this.recvLocations.set(res.items ?? []),
      error: () => this.toast.show('Could not load the bins at the destination.'),
    });
  }

  selectRecvLine(lineId: string): void {
    this.recvLineId = lineId;
    this.recvBarcode = '';
    const line = this.receiving()?.lines.find((l) => l.id === lineId);
    this.recvQty = line ? this.remaining(line) : 0;
  }

  confirmReceive(t: InterWarehouseTransferDto): void {
    const line = t.lines.find((l) => l.id === this.recvLineId);
    if (!line) {
      this.toast.show('Choose the line you are receiving.');
      return;
    }
    const scanned = this.recvBarcode.trim();
    if (!scanned) {
      this.toast.show('Scan the item barcode before receiving.');
      return;
    }
    const qty = Number(this.recvQty);
    const left = this.remaining(line);
    if (!(qty > 0) || qty > left) {
      this.toast.show(`Enter a quantity between 1 and ${left}.`);
      return;
    }
    if (!this.recvLocationId) {
      this.toast.show('Choose the destination bin.');
      return;
    }

    this.busy.set(true);
    this.taskService
      .receiveTransferScan({
        interWarehouseTransferId: t.id,
        transferLineId: line.id,
        scannedBarcode: scanned,
        receivedQuantity: qty,
        destinationLocationId: this.recvLocationId,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.receiving.set(null);
          this.toast.show(`Received ${qty} × ${line.itemSku} on ${t.transferNumber}.`);
          this.load();
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Receiving failed. Nothing was changed.'));
        },
      });
  }

  // ---- Reconcile variance ----

  openReconcile(t: InterWarehouseTransferDto): void {
    this.reconciling.set(t);
    this.varianceId = this.openVariances(t)[0]?.id ?? '';
    this.varianceStatus = 'Resolved';
    this.rootCause = '';
    this.resolutionNotes = '';
  }

  confirmReconcile(t: InterWarehouseTransferDto): void {
    if (!this.varianceId) {
      this.toast.show('This transfer has no open variance.');
      return;
    }
    if (!this.rootCause.trim() || !this.resolutionNotes.trim()) {
      this.toast.show('Write the root cause and the resolution notes.');
      return;
    }

    this.busy.set(true);
    this.taskService
      .reconcileTransferVariance({
        varianceId: this.varianceId,
        investigationStatus: this.varianceStatus,
        rootCause: this.rootCause.trim(),
        resolutionNotes: this.resolutionNotes.trim(),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.reconciling.set(null);
          this.toast.show(`Variance on ${t.transferNumber} saved.`);
          this.load();
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Could not save the decision.'));
        },
      });
  }

  // ---- Close ----

  close(t: InterWarehouseTransferDto): void {
    this.taskService.closeTransfer(t.id).subscribe({
      next: () => {
        this.toast.show(`Transfer ${t.transferNumber} closed.`);
        this.load();
      },
      error: (err) => this.toast.show(this.errorMessage(err, 'Could not close the transfer.')),
    });
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
