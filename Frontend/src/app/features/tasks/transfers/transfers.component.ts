import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { InterWarehouseTransferDto, TaskService } from '../services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

type TransferFilter = 'all' | 'Approved' | 'transit' | 'PartiallyReceived' | 'closed';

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
        <button type="button" class="pp-btn pp-btn--primary" (click)="newTransfer()">New transfer order</button>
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
                    @case ('InTransit') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="receivePrompt(t)">Receive at destination</button>
                    }
                    @case ('PartiallyReceived') {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="reconcilePrompt(t)">Reconcile</button>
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

  readonly transfers = signal<InterWarehouseTransferDto[]>([]);
  readonly filter = signal<TransferFilter>('all');
  readonly dispatching = signal<InterWarehouseTransferDto | null>(null);
  readonly busy = signal(false);

  carrier = '';
  tracking = '';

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

  newTransfer(): void {
    this.toast.show('Creating a transfer order from this page is not connected yet.');
  }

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

  close(t: InterWarehouseTransferDto): void {
    this.taskService.closeTransfer(t.id).subscribe({
      next: () => {
        this.toast.show(`Transfer ${t.transferNumber} closed.`);
        this.load();
      },
      error: (err) => this.toast.show(this.errorMessage(err, 'Could not close the transfer.')),
    });
  }

  receivePrompt(t: InterWarehouseTransferDto): void {
    this.toast.show(`Scan the items at the destination warehouse to receive ${t.transferNumber}.`);
  }

  reconcilePrompt(t: InterWarehouseTransferDto): void {
    this.toast.show(`Review the shortages on ${t.transferNumber} before closing it.`);
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
