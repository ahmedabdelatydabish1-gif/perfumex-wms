import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { problemOf } from '../../../core/http/api-error';
import { ToastService } from '../../../shared/feedback/toast.service';
import { SlicePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';

interface GenealogyBatch {
  id: string;
  number: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  expiryDate: string | null;
  qcStatus: string;
  status: string;
}

interface GenealogyLink {
  batch: GenealogyBatch;
  productionOrderRef: string;
  quantity: number;
  document: string;
}

interface GenealogyCustomer {
  customerId: string;
  customerCode: string;
  customerName: string;
  salesOrderId: string;
  orderNumber: string;
  orderStatus: string;
  batchNumber: string;
  quantity: number;
}

interface BatchGenealogy {
  batch: GenealogyBatch;
  productionOrders: string[];
  rawLots: GenealogyLink[];
  finishedBatches: GenealogyLink[];
  customers: GenealogyCustomer[];
}

/**
 * Batch genealogy (tasks20 T129, F28): the raw lots that went into a batch, the finished batches made from it and the customers
 * whose orders hold them, on one page (GET /api/v1/batches/{id}/genealogy). Only recorded links are shown.
 */
@Component({
  selector: 'app-batch-genealogy-page',
  imports: [RouterLink, TranslatePipe, SlicePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    PAGE_STYLES,
    `
      .gn { display: flex; flex-direction: column; gap: 16px; }
      .gn__flow { display: grid; grid-template-columns: 1fr auto 1fr auto 1fr; gap: 12px; align-items: stretch; }
      .gn__col { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 14px; min-width: 0; }
      .gn__col h2 { margin: 0 0 10px; font-size: 13px; color: var(--color-muted); text-transform: uppercase; letter-spacing: .05em; }
      .gn__arrow { align-self: center; font-size: 22px; color: var(--color-muted); }
      .gn__card { border: 1px solid var(--color-border-subtle); border-radius: var(--radius-sm); padding: 10px; margin-bottom: 8px; }
      .gn__card--focus { border-color: var(--color-brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand) 20%, transparent); }
      .gn__num { font-family: ui-monospace, monospace; font-weight: 700; direction: ltr; unicode-bidi: isolate; }
      .gn__meta { font-size: 12px; color: var(--color-muted); margin-top: 4px; }
      .gn__none { font-size: 13px; color: var(--color-muted); }
      .gn__table { width: 100%; border-collapse: collapse; font-size: 13px; }
      .gn__table th, .gn__table td { padding: 8px 10px; text-align: start; border-bottom: 1px solid var(--color-border-subtle); }
      .gn__table th { font-size: 12px; color: var(--color-muted); }
      .gn__scroll { overflow-x: auto; }
      .gn__decide { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
      .gn__decide input { height: 34px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font: inherit; font-size: 13px; }
      @media (max-width: 900px) {
        .gn__flow { grid-template-columns: 1fr; }
        .gn__arrow { transform: rotate(90deg); justify-self: center; }
      }
    `,
  ],
  template: `
    <section class="gn">
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow">{{ 'gen.eyebrow' | t }}</div>
          <h1 class="pp-title">{{ 'gen.title' | t }}</h1>
          <p class="pp-subtitle">{{ 'gen.subtitle' | t }}</p>
        </div>
        <div class="pp-actions">
          <a class="pp-btn" routerLink="/inventory/batches">{{ 'gen.back' | t }}</a>
          @if (data(); as g) {
            <a class="pp-btn pp-btn--danger" routerLink="/inventory/recalls" [queryParams]="{ batchId: g.batch.id }" data-testid="gen-recall">{{ 'gen.recall' | t }}</a>
          }
        </div>
      </header>

      @if (error()) {
        <p class="pp-note pp-note--bad" data-testid="gen-error">{{ 'gen.loadFailed' | t }}</p>
      }

      @if (data(); as g) {
        @if (g.productionOrders.length) {
          <p class="gn__meta">{{ 'gen.orders' | t }} <span class="gn__num">{{ g.productionOrders.join(', ') }}</span></p>
        }
        <div class="gn__flow" data-testid="gen-flow">
          <div class="gn__col">
            <h2>{{ 'gen.raw' | t }}</h2>
            @for (r of g.rawLots; track r.batch.id + r.document) {
              <a class="gn__card" style="display:block;text-decoration:none;color:inherit" [routerLink]="['/inventory/batches', r.batch.id, 'genealogy']">
                <div class="gn__num">{{ r.batch.number }}</div>
                <div class="gn__meta">{{ r.batch.itemSku }} · {{ r.batch.itemName }}</div>
                <div class="gn__meta">{{ r.quantity }} · {{ r.document }}</div>
              </a>
            } @empty {
              <p class="gn__none">{{ 'gen.noRaw' | t }}</p>
            }
          </div>
          <div class="gn__arrow" aria-hidden="true">→</div>
          <div class="gn__col">
            <h2>{{ 'gen.this' | t }}</h2>
            <div class="gn__card gn__card--focus">
              <div class="gn__num" data-testid="gen-batch">{{ g.batch.number }}</div>
              <div class="gn__meta">{{ g.batch.itemSku }} · {{ g.batch.itemName }}</div>
              <div class="gn__meta">{{ 'gen.expiry' | t }} {{ g.batch.expiryDate ? (g.batch.expiryDate | slice: 0 : 10) : '—' }} · QC <span data-testid="gen-qc">{{ g.batch.qcStatus }}</span></div>
            </div>
            @if (mayDecide() && g.batch.qcStatus === 'Pending' && g.batch.status !== 'Recalled') {
              <div class="gn__decide" data-testid="gen-decide">
                <input [(ngModel)]="reason" [placeholder]="'gen.reason' | t" data-testid="gen-reason" />
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" [disabled]="busy() || reason.trim().length < 5" (click)="decide(g.batch.id, 'Release')" data-testid="gen-release">{{ 'gen.release' | t }}</button>
                  <button type="button" class="pp-btn pp-btn--danger pp-btn--sm" [disabled]="busy() || reason.trim().length < 5" (click)="decide(g.batch.id, 'Reject')">{{ 'gen.reject' | t }}</button>
                </div>
                <div class="gn__meta">{{ 'gen.decideHint' | t }}</div>
              </div>
            }
          </div>
          <div class="gn__arrow" aria-hidden="true">→</div>
          <div class="gn__col">
            <h2>{{ 'gen.finished' | t }}</h2>
            @for (f of g.finishedBatches; track f.batch.id + f.document) {
              <a class="gn__card" style="display:block;text-decoration:none;color:inherit" [routerLink]="['/inventory/batches', f.batch.id, 'genealogy']">
                <div class="gn__num">{{ f.batch.number }}</div>
                <div class="gn__meta">{{ f.batch.itemSku }} · {{ f.batch.itemName }}</div>
                <div class="gn__meta">{{ f.quantity }} · {{ f.document }} · QC {{ f.batch.qcStatus }}</div>
              </a>
            } @empty {
              <p class="gn__none">{{ 'gen.noFinished' | t }}</p>
            }
          </div>
        </div>

        <div class="gn__col">
          <h2>{{ 'gen.customers' | t }}</h2>
          @if (g.customers.length) {
            <div class="gn__scroll">
              <table class="gn__table" data-testid="gen-customers">
                <thead><tr><th>{{ 'gen.customer' | t }}</th><th>{{ 'gen.order' | t }}</th><th>{{ 'gen.batch' | t }}</th><th>{{ 'gen.qty' | t }}</th><th>{{ 'gen.status' | t }}</th></tr></thead>
                <tbody>
                  @for (c of g.customers; track c.salesOrderId + c.batchNumber) {
                    <tr><td>{{ c.customerName }} <span class="gn__meta">{{ c.customerCode }}</span></td><td class="gn__num">{{ c.orderNumber }}</td><td class="gn__num">{{ c.batchNumber }}</td><td>{{ c.quantity }}</td><td>{{ c.orderStatus }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="gn__none">{{ 'gen.noCustomers' | t }}</p>
          }
        </div>
      }
    </section>
  `,
})
export class BatchGenealogyPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly data = signal<BatchGenealogy | null>(null);
  readonly error = signal(false);
  readonly busy = signal(false);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  readonly mayDecide = computed(() => this.auth.can('Quality.Inspections.Approve'));
  reason = '';

  /** A person's quality decision on the batch (tasks20 T133): release or reject, with a reason; never automatic. */
  decide(batchId: string, decision: 'Release' | 'Reject'): void {
    this.busy.set(true);
    this.http.post(`${environment.apiBaseUrl}/batches/${batchId}/quality-decision`, { decision, reason: this.reason.trim() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.reason = '';
        this.toast.success(decision === 'Release' ? 'gen.released' : 'gen.rejected');
        this.load(batchId);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error('rc.failed', { reason: problemOf(e).message ?? '' });
      },
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) this.load(id);
    });
  }

  private load(id: string): void {
    this.error.set(false);
    this.http.get<BatchGenealogy>(`${environment.apiBaseUrl}/batches/${id}/genealogy`).subscribe({
      next: (g) => this.data.set(g),
      error: () => {
        this.data.set(null);
        this.error.set(true);
      },
    });
  }
}
