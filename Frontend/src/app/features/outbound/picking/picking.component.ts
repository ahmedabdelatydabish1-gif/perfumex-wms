import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OutboundService, PickingLineDto, PickingTaskDto } from '../services/outbound.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

type TaskFilter = 'open' | 'all' | 'Completed';

const SHORT_REASONS = [
  { value: 'InventoryDiscrepancy', label: 'Inventory discrepancy (not found in bin)' },
  { value: 'Damaged', label: 'Damaged unit' },
  { value: 'Expired', label: 'Expired or near expiry' },
  { value: 'Other', label: 'Other' },
];

const LOCAL_STYLES = `
.pk-stats-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.pk-lines { display: grid; gap: 8px; }
.pk-line { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 110px 120px auto; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; text-align: start; font: inherit; color: inherit; cursor: pointer; width: 100%; }
.pk-line:hover { border-color: #c9b98f; }
.pk-line--selected { border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.14); }
.pk-line--done { background: #f0fdf4; border-color: #bbf7d0; cursor: default; }
.pk-line--short { background: #fffbeb; border-color: #fde68a; }
@media (max-width: 960px) { .pk-line { grid-template-columns: 1fr 1fr; } }
.pk-qty { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; text-align: end; }
.pk-loc { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 8px; background: #f5f5f4; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; font-weight: 700; color: #1c1917; }
.pk-status { font-size: 12px; font-weight: 600; color: #78716c; }
`;

@Component({
  selector: 'app-picking',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Picking</div>
        <h1 class="pp-title">Picking queue</h1>
        <p class="pp-subtitle">Pick each line from its bin. Scan the bin, then the item, then confirm the quantity. Short picks are recorded with a reason.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadTasks()">Refresh</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">Open tasks</div><div class="pp-stat__value">{{ openCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Lines to pick</div><div class="pp-stat__value pp-stat__value--accent">{{ linesRemaining() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Units picked</div><div class="pp-stat__value pp-stat__value--ok">{{ unitsPicked() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Completed tasks</div><div class="pp-stat__value">{{ completedCount() }}</div></div>
    </section>

    <div class="ops-split">
      <aside class="ops-queue">
        <div class="ops-queue__head">
          <h2 class="ops-queue__title">Tasks</h2>
          <div class="pp-chips">
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === 'open'" (click)="filter.set('open')">Open</button>
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === 'Completed'" (click)="filter.set('Completed')">Done</button>
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === 'all'" (click)="filter.set('all')">All</button>
          </div>
        </div>
        @for (t of visibleTasks(); track t.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="selected()?.id === t.id" (click)="select(t)">
            <span class="ops-item__main">
              <span class="ops-item__title">{{ t.taskNumber }}</span>
              <span class="ops-item__meta">{{ t.zone || t.pickingMethod }} · {{ t.lines.length }} lines · {{ t.totalPickedQuantity }} / {{ t.totalRequestedQuantity }} units</span>
            </span>
            <span [class]="statusBadge(t.status)">{{ statusLabel(t.status) }}</span>
          </button>
        } @empty {
          <div class="ops-empty">{{ warehouseId() ? 'No picking tasks in this view. Release a wave to create them.' : 'Choose a warehouse in the context switcher to see its picking tasks.' }}</div>
        }
      </aside>

      <section class="ops-work">
        @if (selected(); as task) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ task.pickingMethod }} · {{ task.zone || 'All zones' }}</div>
              <h2 class="ops-work__title ops-mono">{{ task.taskNumber }}</h2>
            </div>
            <span [class]="statusBadge(task.status)">{{ statusLabel(task.status) }}</span>
          </div>

          <div class="ops-section">
            <div class="ops-section__title">Progress · {{ task.totalPickedQuantity }} of {{ task.totalRequestedQuantity }} units</div>
            <div class="ops-progress" [class.ops-progress--ok]="progress(task) === 100">
              <span [style.width.%]="progress(task)"></span>
            </div>
          </div>

          <div class="ops-section">
            <div class="ops-section__title">Pick lines · choose a line to scan</div>
            <div class="pk-lines">
              @for (l of task.lines; track l.id) {
                <button type="button"
                  class="pk-line"
                  [class.pk-line--selected]="activeLine()?.id === l.id"
                  [class.pk-line--done]="isDone(l)"
                  [class.pk-line--short]="isShort(l)"
                  [disabled]="isDone(l) || task.status === 'Completed'"
                  (click)="pickLine(l)">
                  <span>
                    <span class="ops-mono">{{ l.itemSku }}</span>
                    <span class="ops-muted" style="display:block">{{ l.itemName }}</span>
                  </span>
                  <span>
                    <span class="pk-loc">{{ l.fromLocationCode }}</span>
                    <span class="ops-muted" style="display:block;margin-top:4px">Batch {{ l.batchNumber || 'any' }}</span>
                  </span>
                  <span class="pk-qty">{{ l.pickedQuantity }} / {{ l.requestedQuantity }}</span>
                  <span class="pk-status">{{ lineStatusLabel(l) }}</span>
                  <span class="ops-muted">#{{ l.sequenceNumber }}</span>
                </button>
              }
            </div>
          </div>

          @if (activeLine(); as line) {
            @if (task.status !== 'Completed' && !isDone(line)) {
              <div class="ops-section">
                <div class="ops-section__title">Scan to pick · {{ line.itemSku }}</div>
                <div class="ops-scan">
                  <div class="pp-field">
                    <label for="pk-loc">Bin barcode</label>
                    <input id="pk-loc" class="pp-input" [(ngModel)]="scanLocation" autocomplete="off" [placeholder]="line.fromLocationBarcode || line.fromLocationCode" />
                  </div>
                  <div class="pp-field">
                    <label for="pk-item">Item barcode</label>
                    <input id="pk-item" class="pp-input" [(ngModel)]="scanItem" autocomplete="off" placeholder="Scan the item" />
                  </div>
                  <div class="pp-field">
                    <label for="pk-qty">Qty</label>
                    <input id="pk-qty" class="pp-input" type="number" min="0.0001" step="any" [(ngModel)]="scanQty" />
                  </div>
                  <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="confirmScan(task, line)">
                    {{ busy() ? 'Saving…' : 'Confirm pick' }}
                  </button>
                </div>
                <div class="ops-muted">{{ line.requestedQuantity - line.pickedQuantity }} unit(s) still to pick on this line.</div>

                <details class="ops-muted">
                  <summary style="cursor:pointer;font-weight:600">Short pick: the bin is missing units</summary>
                  <div class="ops-form" style="margin-top:12px">
                    <div class="pp-field">
                      <label for="pk-short-qty">Units actually picked</label>
                      <input id="pk-short-qty" class="pp-input" type="number" min="0" step="any" [(ngModel)]="shortQty" />
                    </div>
                    <div class="pp-field">
                      <label for="pk-short-reason">Reason</label>
                      <select id="pk-short-reason" class="pp-input" [(ngModel)]="shortReason">
                        @for (r of reasons; track r.value) {
                          <option [value]="r.value">{{ r.label }}</option>
                        }
                      </select>
                    </div>
                    <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy()" (click)="confirmShort(task, line)">Record short pick</button>
                  </div>
                </details>
              </div>
            }
          }

          <div class="ops-foot">
            @if (task.status !== 'Completed') {
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !allDone(task)" (click)="complete(task)">Complete task</button>
            }
          </div>
        } @else {
          <div class="ops-empty">Select a picking task from the queue to start picking.</div>
        }
      </section>
    </div>
  `,
})
export class PickingComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly tasks = signal<PickingTaskDto[]>([]);
  readonly selected = signal<PickingTaskDto | null>(null);
  readonly activeLine = signal<PickingLineDto | null>(null);
  readonly filter = signal<TaskFilter>('open');
  readonly busy = signal(false);
  readonly warehouseId = computed(() => this.context.context().warehouseId);

  readonly reasons = SHORT_REASONS;
  scanLocation = '';
  scanItem = '';
  scanQty = 1;
  shortQty = 0;
  shortReason = 'InventoryDiscrepancy';

  readonly visibleTasks = computed(() => {
    const f = this.filter();
    const list = this.tasks();
    if (f === 'all') return list;
    if (f === 'Completed') return list.filter((t) => t.status === 'Completed');
    return list.filter((t) => t.status !== 'Completed');
  });

  readonly openCount = computed(() => this.tasks().filter((t) => t.status !== 'Completed').length);
  readonly completedCount = computed(() => this.tasks().filter((t) => t.status === 'Completed').length);
  readonly linesRemaining = computed(() =>
    this.tasks().filter((t) => t.status !== 'Completed').reduce((n, t) => n + t.lines.filter((l) => !this.isDone(l)).length, 0),
  );
  readonly unitsPicked = computed(() => this.tasks().reduce((n, t) => n + (t.totalPickedQuantity || 0), 0));

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    const warehouse = this.warehouseId();
    if (!warehouse) {
      this.tasks.set([]);
      return;
    }
    this.outbound.getPickingTasks(warehouse).subscribe({
      next: (list) => {
        this.tasks.set(list ?? []);
        const current = this.selected();
        const refreshed = current ? (list ?? []).find((t) => t.id === current.id) ?? null : null;
        this.selected.set(refreshed);
        if (refreshed) this.syncActiveLine(refreshed);
      },
      error: () => this.toast.show('Could not load picking tasks.'),
    });
  }

  select(task: PickingTaskDto): void {
    this.selected.set(task);
    this.syncActiveLine(task);
    this.outbound.getPickingTaskById(task.id).subscribe({
      next: (fresh) => {
        this.selected.set(fresh);
        this.syncActiveLine(fresh);
      },
    });
  }

  pickLine(line: PickingLineDto): void {
    if (this.isDone(line)) return;
    this.activeLine.set(line);
    this.scanLocation = '';
    this.scanItem = '';
    this.scanQty = Math.max(1, line.requestedQuantity - line.pickedQuantity);
    this.shortQty = line.pickedQuantity;
  }

  confirmScan(task: PickingTaskDto, line: PickingLineDto): void {
    if (!this.scanLocation.trim()) return this.toast.show('Scan the bin barcode first.');
    if (!this.scanItem.trim()) return this.toast.show('Scan the item barcode first.');
    if (!(Number(this.scanQty) > 0)) return this.toast.show('Enter a quantity greater than zero.');
    this.busy.set(true);
    this.outbound
      .recordScanPick({
        pickingTaskId: task.id,
        pickingLineId: line.id,
        scannedLocationBarcode: this.scanLocation.trim(),
        scannedItemBarcode: this.scanItem.trim(),
        quantity: Number(this.scanQty),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`Picked ${this.scanQty} × ${line.itemSku}.`);
          this.refreshTask(task.id);
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Scan rejected. Check the bin and the item barcode.'));
        },
      });
  }

  confirmShort(task: PickingTaskDto, line: PickingLineDto): void {
    if (Number(this.shortQty) < 0 || Number(this.shortQty) >= line.requestedQuantity) {
      return this.toast.show('A short pick must be less than the requested quantity.');
    }
    this.busy.set(true);
    this.outbound
      .recordShortPick({ pickingTaskId: task.id, pickingLineId: line.id, pickedQuantity: Number(this.shortQty), reason: this.shortReason })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`Short pick recorded for ${line.itemSku}.`);
          this.refreshTask(task.id);
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Could not record the short pick.'));
        },
      });
  }

  complete(task: PickingTaskDto): void {
    this.busy.set(true);
    this.outbound.completePickingTask(task.id).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.toast.show(`Picking task ${task.taskNumber} completed.`);
        this.selected.set(done);
        this.tasks.update((list) => list.map((t) => (t.id === done.id ? done : t)));
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.show(this.errorMessage(err, 'Could not complete the task. Pick every line first.'));
      },
    });
  }

  refreshTask(id: string): void {
    this.outbound.getPickingTaskById(id).subscribe({
      next: (fresh) => {
        this.selected.set(fresh);
        this.tasks.update((list) => list.map((t) => (t.id === fresh.id ? fresh : t)));
        this.syncActiveLine(fresh);
        this.scanLocation = '';
        this.scanItem = '';
      },
    });
  }

  isDone(line: PickingLineDto): boolean {
    return line.status === 'Picked' || line.status === 'ShortPicked' || line.pickedQuantity >= line.requestedQuantity;
  }

  isShort(line: PickingLineDto): boolean {
    return line.status === 'ShortPicked' || (this.isDone(line) && line.pickedQuantity < line.requestedQuantity);
  }

  allDone(task: PickingTaskDto): boolean {
    return task.lines.every((l) => this.isDone(l));
  }

  progress(task: PickingTaskDto): number {
    if (!task.totalRequestedQuantity) return 0;
    return Math.min(100, Math.round((task.totalPickedQuantity / task.totalRequestedQuantity) * 100));
  }

  lineStatusLabel(line: PickingLineDto): string {
    if (this.isShort(line)) return 'Short picked';
    if (this.isDone(line)) return 'Picked';
    if (line.pickedQuantity > 0) return 'In progress';
    return 'To pick';
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'Completed': return 'Done';
      case 'InProgress': return 'In progress';
      case 'Released':
      case 'Pending': return 'Ready';
      default: return status;
    }
  }

  statusBadge(status: string): string {
    switch (status) {
      case 'Completed': return 'pp-badge pp-badge--ok';
      case 'InProgress': return 'pp-badge pp-badge--warn';
      default: return 'pp-badge pp-badge--neutral';
    }
  }

  private syncActiveLine(task: PickingTaskDto): void {
    const current = this.activeLine();
    const same = current ? task.lines.find((l) => l.id === current.id) : undefined;
    if (same && !this.isDone(same)) {
      this.activeLine.set(same);
      return;
    }
    const next = task.lines.find((l) => !this.isDone(l)) ?? null;
    if (next) this.pickLine(next);
    else this.activeLine.set(null);
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
