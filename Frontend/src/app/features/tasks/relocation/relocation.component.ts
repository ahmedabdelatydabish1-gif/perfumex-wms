import { ChangeDetectionStrategy, Component, inject, OnInit, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import {
  BatchOption,
  InternalTransferDto,
  ItemOption,
  LocationOption,
  TaskService,
} from '../services/task.service';

const LOCAL_STYLES = `
.rl-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 20px; padding: 20px; }
.rl-wide { grid-column: 1 / -1; }
.rl-results { margin-top: 8px; border: 1px solid #e7e5e4; border-radius: 10px; overflow: hidden; max-height: 260px; overflow-y: auto; }
.rl-result { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; background: #ffffff; border: 0; border-bottom: 1px solid #f5f5f4; text-align: start; cursor: pointer; font: inherit; color: #1c1917; }
.rl-result:hover { background: #fafaf9; }
.rl-picked { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; border-radius: 10px; background: #faf7f0; border: 1px solid #e8dcc4; }
.rl-hint { font-size: 12px; color: #78716c; margin-top: 6px; }
.rl-avail { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; color: #1c1917; padding-top: 6px; }
.rl-avail--zero { color: #b91c1c; }
.rl-foot { display: flex; justify-content: flex-end; padding: 0 20px 20px; }
.tw-badge { display: inline-flex; align-items: center; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px; white-space: nowrap; }
.tw-badge--ok { background: #ecfdf5; color: #047857; }
@media (max-width: 720px) { .rl-form { grid-template-columns: 1fr; } }
`;

@Component({
  selector: 'app-relocation',
  standalone: true,
  imports: [TranslatePipe, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Inventory · Relocation</div>
        <h1 class="pp-title">Stock relocation</h1>
        <p class="pp-subtitle">Move stock between bins in the same warehouse. Total on-hand stays the same and every move is written to the ledger.</p>
      </div>
      <div class="pp-actions">
        <a class="pp-btn pp-btn--ghost" routerLink="/tasks/transfers">Inter-warehouse transfers</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Moves recorded</div>
        <div class="pp-stat__value">{{ moves().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Units moved</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ unitsMoved() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Batch-tracked moves</div>
        <div class="pp-stat__value">{{ batchMoves() }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <strong class="pp-card__title">New relocation</strong>
      </div>

      @if (!warehouseId) {
        <div class="pp-empty">Select a warehouse first to load its bins and stock.</div>
      } @else {
        <div class="rl-form">
          <div class="pp-field">
            <label for="rl-src">Source bin</label>
            <select id="rl-src" class="pp-input" [(ngModel)]="sourceId" (ngModelChange)="refreshAvailable()">
              <option value="">Choose a bin</option>
              @for (l of locations(); track l.id) {
                <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
              }
            </select>
          </div>

          <div class="pp-field">
            <label for="rl-item">Item</label>
            @if (selectedItem(); as item) {
              <div class="rl-picked">
                <div>
                  <div class="pp-strong">{{ item.sku }}</div>
                  <div class="pp-sub">{{ item.nameEn || item.nameAr }}</div>
                </div>
                <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="clearItem()">Change</button>
              </div>
            } @else {
              <input id="rl-item" class="pp-input" [(ngModel)]="itemQuery" (ngModelChange)="searchItems()" placeholder="Search by SKU, name or barcode" />
              @if (itemResults().length) {
                <div class="rl-results">
                  @for (it of itemResults(); track it.id) {
                    <button type="button" class="rl-result" (click)="pickItem(it)">
                      <span><span class="pp-code">{{ it.sku }}</span> &nbsp;{{ it.nameEn || it.nameAr }}</span>
                      <span class="pp-sub">{{ it.brandName }}</span>
                    </button>
                  }
                </div>
              }
            }
          </div>

          <div class="pp-field">
            <label for="rl-batch">Batch</label>
            <select id="rl-batch" class="pp-input" [(ngModel)]="batchId" (ngModelChange)="refreshAvailable()" [disabled]="!selectedItem()">
              <option value="">No batch (untracked stock)</option>
              @for (b of batches(); track b.id) {
                <option [value]="b.id">{{ b.number }}{{ b.expiryDate ? ' · exp ' + b.expiryDate.slice(0, 10) : '' }}</option>
              }
            </select>
            <div class="rl-hint">Choose the batch you are moving so the ledger keeps its traceability.</div>
          </div>

          <div class="pp-field">
            <label>Available in source bin</label>
            <div class="rl-avail" [class.rl-avail--zero]="available() === 0">{{ available() === null ? '—' : available() }}</div>
          </div>

          <div class="pp-field">
            <label for="rl-dst">Destination bin</label>
            <select id="rl-dst" class="pp-input" [(ngModel)]="destId">
              <option value="">Choose a bin</option>
              @for (l of destinationOptions(); track l.id) {
                <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
              }
            </select>
          </div>

          <div class="pp-field">
            <label for="rl-qty">Quantity</label>
            <input id="rl-qty" type="number" min="1" class="pp-input" [(ngModel)]="qty" />
          </div>

          <div class="pp-field">
            <label for="rl-reason">Reason</label>
            <select id="rl-reason" class="pp-input" [(ngModel)]="reason">
              <option value="Relocation">Relocation</option>
              <option value="Consolidation">Consolidation</option>
              <option value="Replenishment">Replenishment</option>
            </select>
          </div>
        </div>

        <div class="rl-foot">
          <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canSubmit()" (click)="submit()">
            {{ submitting() ? 'Moving…' : 'Execute relocation' }}
          </button>
        </div>
      }
    </section>

    <section class="pp-panel">
      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>Move</th>
              <th>Item</th>
              <th>Batch</th>
              <th>From → To</th>
              <th class="pp-num">Qty</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for (m of moves(); track m.id) {
              <tr>
                <td><span class="pp-code">{{ m.transferNumber }}</span></td>
                <td>
                  <div class="pp-strong">{{ m.itemSku }}</div>
                  <div class="pp-sub">{{ m.itemName }}</div>
                </td>
                <td><span class="pp-code">{{ m.batchNumber || '—' }}</span></td>
                <td>
                  <span class="pp-code">{{ m.sourceLocationBarcode }}</span>
                  <span class="pp-sub"> → </span>
                  <span class="pp-code">{{ m.destinationLocationBarcode }}</span>
                </td>
                <td class="pp-num">{{ m.quantity }}</td>
                <td><span class="pp-sub">{{ m.reasonCode }}</span></td>
                <td><span class="tw-badge tw-badge--ok">{{ m.status }}</span></td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7"><div class="pp-empty">No relocation moves recorded yet.</div></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class RelocationComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);

  readonly moves = signal<InternalTransferDto[]>([]);
  readonly locations = signal<LocationOption[]>([]);
  readonly itemResults = signal<ItemOption[]>([]);
  readonly selectedItem = signal<ItemOption | null>(null);
  readonly batches = signal<BatchOption[]>([]);
  readonly available = signal<number | null>(null);
  readonly submitting = signal(false);

  itemQuery = '';
  sourceId = '';
  destId = '';
  batchId = '';
  qty = 1;
  reason = 'Relocation';

  get warehouseId(): string | null {
    return this.activeContext.context().warehouseId ?? null;
  }

  ngOnInit(): void {
    const warehouseId = this.warehouseId;
    if (!warehouseId) return;

    this.taskService.getWarehouseLocations(warehouseId).subscribe({
      next: (res) => this.locations.set(res.items ?? []),
      error: () => this.toast.show('Could not load the bins for this warehouse.'),
    });

    this.taskService.getInternalTransfers(warehouseId).subscribe({
      next: (res) => this.moves.set(res),
      error: () => this.moves.set([]),
    });
  }

  readonly unitsMoved = computed(() => this.moves().reduce((sum, m) => sum + Number(m.quantity || 0), 0));
  readonly batchMoves = computed(() => this.moves().filter((m) => !!m.batchId).length);

  destinationOptions(): LocationOption[] {
    return this.locations().filter((l) => l.id !== this.sourceId);
  }

  canSubmit(): boolean {
    const available = this.available();
    return !this.submitting()
      && !!this.warehouseId
      && !!this.selectedItem()
      && !!this.sourceId
      && !!this.destId
      && this.sourceId !== this.destId
      && this.qty > 0
      && available !== null
      && this.qty <= available;
  }

  searchItems(): void {
    const term = this.itemQuery.trim();
    if (term.length < 2) {
      this.itemResults.set([]);
      return;
    }
    this.taskService.searchItemsForTransfer(term).subscribe({
      next: (res) => this.itemResults.set(res.items ?? []),
      error: () => this.itemResults.set([]),
    });
  }

  pickItem(item: ItemOption): void {
    this.selectedItem.set(item);
    this.itemResults.set([]);
    this.itemQuery = '';
    this.batchId = '';
    this.batches.set([]);
    this.available.set(null);

    this.taskService.getItemBatches(item.id).subscribe({
      next: (list) => this.batches.set(list.filter((b) => !b.isExpired && b.status !== 'Recalled')),
      error: () => this.batches.set([]),
    });
    this.refreshAvailable();
  }

  clearItem(): void {
    this.selectedItem.set(null);
    this.batches.set([]);
    this.batchId = '';
    this.available.set(null);
  }

  refreshAvailable(): void {
    const warehouseId = this.warehouseId;
    const item = this.selectedItem();
    if (!warehouseId || !item || !this.sourceId) {
      this.available.set(null);
      return;
    }
    this.taskService.getAvailableStock(warehouseId, this.sourceId, item.id, this.batchId || undefined).subscribe({
      next: (qty) => this.available.set(Number(qty) || 0),
      error: () => this.available.set(null),
    });
  }

  submit(): void {
    const item = this.selectedItem();
    const warehouseId = this.warehouseId;
    if (!this.canSubmit() || !item || !warehouseId) return;

    this.submitting.set(true);
    this.taskService.relocateStock({
      warehouseId,
      sourceLocationId: this.sourceId,
      destinationLocationId: this.destId,
      itemId: item.id,
      quantity: this.qty,
      uomId: item.baseUomId,
      reasonCode: this.reason,
      batchId: this.batchId || null,
    }).subscribe({
      next: (move) => {
        this.moves.update((list) => [move, ...list]);
        this.toast.show(`Moved ${move.quantity} × ${move.itemSku} to ${move.destinationLocationBarcode}.`);
        this.submitting.set(false);
        this.qty = 1;
        this.destId = '';
        this.refreshAvailable();
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast.show(this.errorMessage(err));
      },
    });
  }

  private errorMessage(err: any): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return 'Relocation failed. Check the stock in the source bin and try again.';
  }
}
