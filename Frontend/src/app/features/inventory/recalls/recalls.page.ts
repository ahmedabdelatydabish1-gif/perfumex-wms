import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { problemOf } from '../../../core/http/api-error';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';

interface RecallListItem { recallId: string; recallCode: string; targetBatchNumber: string; status: string; severityLevel: string; initiatedAt: string; totalAffected: number; }
interface RecallLot { batchNumber: string; itemSku: string; warehouseCode: string; locationCode: string; quantity: number; statusBefore: string | null; held: boolean; }
interface RecallCustomer { customerCode: string; customerName: string; contactEmail: string | null; orderNumber: string | null; orderStatus: string | null; batchNumber: string | null; quantity: number; channel: string; notificationStatus: string; }
interface RecallReport {
  recallId: string; recallCode: string; status: string; reason: string; severityLevel: string; targetBatchNumber: string; targetItemSku: string | null;
  batches: string[]; initiatedAt: string; initiatedBy: string | null; quarantinedAt: string | null; quarantinedBy: string | null;
  notifiedAt: string | null; notifiedBy: string | null; closedAt: string | null; closedBy: string | null; closeNotes: string | null;
  totalAffected: number; totalHeld: number; lots: RecallLot[]; customers: RecallCustomer[];
}
interface BatchOption { id: string; number: string; itemSku: string; itemName: string; expiryDate: string | null; }

/**
 * Batch recall (tasks20 T130, F29): a person starts it for a batch; the system shows the batches, stock and customers it
 * reaches (from the genealogy), holds the stock in quarantine, notifies (customer messages are Simulated) and keeps the report.
 * `/inventory/recalls` lists and starts recalls; `/inventory/recalls/:id` is the report with the next step.
 */
@Component({
  selector: 'app-recalls-page',
  imports: [FormsModule, RouterLink, SlicePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    PAGE_STYLES,
    `
      .rc { display: flex; flex-direction: column; gap: 16px; }
      .rc__card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 16px; min-width: 0; }
      .rc__card h2 { margin: 0 0 12px; font-size: 15px; }
      .rc__form { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: end; }
      .rc__form label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; color: var(--color-muted); }
      .rc__form input, .rc__form select, .rc__form textarea { height: 38px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font: inherit; font-size: 13px; }
      .rc__table { width: 100%; border-collapse: collapse; font-size: 13px; }
      .rc__table th, .rc__table td { padding: 8px 10px; text-align: start; border-bottom: 1px solid var(--color-border-subtle); }
      .rc__table th { font-size: 12px; color: var(--color-muted); }
      .rc__scroll { overflow-x: auto; }
      .rc__mono { font-family: ui-monospace, monospace; direction: ltr; unicode-bidi: isolate; }
      .rc__steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
      .rc__step { border: 1px solid var(--color-border-subtle); border-radius: var(--radius-sm); padding: 10px; font-size: 13px; }
      .rc__step--done { border-color: #86efac; background: #f0fdf4; }
      .rc__step b { display: block; margin-bottom: 4px; }
      .rc__sim { display: inline-block; padding: 1px 8px; border-radius: 999px; background: #e0e7ff; color: #3730a3; font-size: 11px; font-weight: 700; }
      .rc__held { color: #b91c1c; font-weight: 700; }
      .rc__actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
      .rc__crit { color: #b91c1c; font-weight: 700; }
      @media print { .rc__actions, .pp-actions { display: none !important; } }
    `,
  ],
  template: `
    <section class="rc">
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow">{{ 'rc.eyebrow' | t }}</div>
          <h1 class="pp-title">{{ (report() ? 'rc.reportTitle' : 'rc.title') | t }}</h1>
          <p class="pp-subtitle">{{ 'rc.subtitle' | t }}</p>
        </div>
        <div class="pp-actions">
          @if (report()) {
            <a class="pp-btn" routerLink="/inventory/recalls">{{ 'rc.all' | t }}</a>
            <button type="button" class="pp-btn" (click)="print()">{{ 'rc.print' | t }}</button>
          }
        </div>
      </header>

      @if (report(); as r) {
        <div class="rc__card" data-testid="rc-report">
          <h2><span class="rc__mono">{{ r.recallCode }}</span> · {{ r.status }} · <span [class.rc__crit]="r.severityLevel === 'Critical'">{{ r.severityLevel }}</span></h2>
          <p style="margin:0 0 6px">{{ 'rc.batch' | t }} <span class="rc__mono">{{ r.targetBatchNumber }}</span> ({{ r.targetItemSku }}) · {{ r.reason }}</p>
          <p style="margin:0" class="rc__mono">{{ 'rc.reaches' | t }} {{ r.batches.join(', ') }}</p>
        </div>

        <div class="rc__steps">
          <div class="rc__step rc__step--done"><b>1 · {{ 'rc.step.start' | t }}</b>{{ r.initiatedAt | slice: 0 : 16 }} · {{ r.initiatedBy }}</div>
          <div class="rc__step" [class.rc__step--done]="r.quarantinedAt"><b>2 · {{ 'rc.step.hold' | t }}</b>
            @if (r.quarantinedAt) { {{ r.quarantinedAt | slice: 0 : 16 }} · {{ r.quarantinedBy }} } @else { — }
          </div>
          <div class="rc__step" [class.rc__step--done]="r.notifiedAt"><b>3 · {{ 'rc.step.notify' | t }}</b>
            @if (r.notifiedAt) { {{ r.notifiedAt | slice: 0 : 16 }} · {{ r.notifiedBy }} } @else { — }
          </div>
          <div class="rc__step" [class.rc__step--done]="r.closedAt"><b>4 · {{ 'rc.step.close' | t }}</b>
            @if (r.closedAt) { {{ r.closedAt | slice: 0 : 16 }} · {{ r.closedBy }} · {{ r.closeNotes }} } @else { — }
          </div>
        </div>

        @if (mayEdit() && r.status !== 'Closed') {
          <div class="rc__card rc__actions">
            @if (!r.quarantinedAt) {
              <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy()" (click)="step('quarantine')" data-testid="rc-hold">{{ 'rc.hold' | t: { n: r.totalAffected } }}</button>
            }
            @if (!r.notifiedAt) {
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="step('notify')" data-testid="rc-notify">{{ 'rc.notify' | t }}</button>
            }
            @if (r.quarantinedAt) {
              <input style="flex:1;min-width:200px;height:38px;padding:0 10px;border:1px solid var(--color-border);border-radius:var(--radius-sm)" [(ngModel)]="closeNotes" [placeholder]="'rc.closeNotes' | t" data-testid="rc-close-notes" />
              <button type="button" class="pp-btn" [disabled]="busy() || closeNotes.trim().length < 5" (click)="close()" data-testid="rc-close">{{ 'rc.close' | t }}</button>
            }
          </div>
        }

        <div class="rc__card">
          <h2>{{ 'rc.stock' | t }} · {{ r.totalAffected }} · <span [class.rc__held]="r.totalHeld > 0">{{ 'rc.held' | t }} {{ r.totalHeld }}</span></h2>
          <div class="rc__scroll">
            <table class="rc__table" data-testid="rc-lots">
              <thead><tr><th>{{ 'rc.col.batch' | t }}</th><th>SKU</th><th>{{ 'rc.col.location' | t }}</th><th>{{ 'rc.col.qty' | t }}</th><th>{{ 'rc.col.before' | t }}</th><th>{{ 'rc.col.held' | t }}</th></tr></thead>
              <tbody>
                @for (l of r.lots; track $index) {
                  <tr><td class="rc__mono">{{ l.batchNumber }}</td><td class="rc__mono">{{ l.itemSku }}</td><td class="rc__mono">{{ l.warehouseCode }} / {{ l.locationCode }}</td><td>{{ l.quantity }}</td><td>{{ l.statusBefore }}</td><td>{{ l.held ? '✓' : '—' }}</td></tr>
                } @empty { <tr><td colspan="6">{{ 'rc.noStock' | t }}</td></tr> }
              </tbody>
            </table>
          </div>
        </div>

        <div class="rc__card">
          <h2>{{ 'rc.customers' | t }} <span class="rc__sim">{{ 'rc.simulated' | t }}</span></h2>
          <div class="rc__scroll">
            <table class="rc__table" data-testid="rc-customers">
              <thead><tr><th>{{ 'rc.col.customer' | t }}</th><th>{{ 'rc.col.order' | t }}</th><th>{{ 'rc.col.batch' | t }}</th><th>{{ 'rc.col.qty' | t }}</th><th>{{ 'rc.col.message' | t }}</th></tr></thead>
              <tbody>
                @for (c of r.customers; track $index) {
                  <tr><td>{{ c.customerName }} <span class="rc__mono">{{ c.customerCode }}</span><div class="rc__mono" style="font-size:11px">{{ c.contactEmail }}</div></td><td class="rc__mono">{{ c.orderNumber }} · {{ c.orderStatus }}</td><td class="rc__mono">{{ c.batchNumber }}</td><td>{{ c.quantity }}</td><td>{{ c.notificationStatus }} · {{ c.channel }}</td></tr>
                } @empty { <tr><td colspan="5">{{ 'rc.noCustomers' | t }}</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
      } @else {
        @if (mayEdit()) {
          <div class="rc__card">
            <h2>{{ 'rc.start' | t }}</h2>
            <div class="rc__form">
              <label>{{ 'rc.searchBatch' | t }}
                <input [(ngModel)]="batchSearch" (ngModelChange)="searchBatches()" placeholder="B26-OIL-OUD-001" data-testid="rc-batch-search" />
              </label>
              <label>{{ 'rc.batch' | t }}
                <select [(ngModel)]="batchId" data-testid="rc-batch">
                  <option value="">—</option>
                  @for (b of batchOptions(); track b.id) { <option [value]="b.id">{{ b.number }} · {{ b.itemSku }}</option> }
                </select>
              </label>
              <label>{{ 'rc.severity' | t }}
                <select [(ngModel)]="severity"><option value="Critical">Critical</option><option value="High">High</option><option value="Moderate">Moderate</option></select>
              </label>
              <label>{{ 'rc.reason' | t }}
                <input [(ngModel)]="reason" data-testid="rc-reason" />
              </label>
              <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy() || !batchId || reason.trim().length < 3" (click)="start()" data-testid="rc-start">{{ 'rc.startButton' | t }}</button>
            </div>
          </div>
        }
        <div class="rc__card">
          <h2>{{ 'rc.list' | t }}</h2>
          <div class="rc__scroll">
            <table class="rc__table">
              <thead><tr><th>{{ 'rc.col.code' | t }}</th><th>{{ 'rc.col.batch' | t }}</th><th>{{ 'rc.col.status' | t }}</th><th>{{ 'rc.severity' | t }}</th><th>{{ 'rc.col.qty' | t }}</th><th>{{ 'rc.col.date' | t }}</th></tr></thead>
              <tbody>
                @for (x of list(); track x.recallId) {
                  <tr><td><a class="rc__mono" [routerLink]="['/inventory/recalls', x.recallId]">{{ x.recallCode }}</a></td><td class="rc__mono">{{ x.targetBatchNumber }}</td><td>{{ x.status }}</td><td>{{ x.severityLevel }}</td><td>{{ x.totalAffected }}</td><td>{{ x.initiatedAt | slice: 0 : 10 }}</td></tr>
                } @empty { <tr><td colspan="6">{{ 'rc.none' | t }}</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
      }
    </section>
  `,
})
export class RecallsPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly base = `${environment.apiBaseUrl}/recalls`;

  readonly list = signal<RecallListItem[]>([]);
  readonly report = signal<RecallReport | null>(null);
  readonly batchOptions = signal<BatchOption[]>([]);
  readonly busy = signal(false);
  readonly mayEdit = computed(() => this.auth.can('Recall.Edit'));
  batchSearch = '';
  batchId = '';
  severity = 'High';
  reason = '';
  closeNotes = '';
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) this.loadReport(id);
      else {
        this.report.set(null);
        this.loadList();
      }
    });
    const batchId = this.route.snapshot.queryParamMap.get('batchId');
    if (batchId) {
      this.http.get<BatchOption>(`${environment.apiBaseUrl}/batches/${batchId}`).subscribe((b) => {
        this.batchOptions.set([b]);
        this.batchId = b.id;
      });
    }
  }

  searchBatches(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      const search = this.batchSearch.trim();
      if (search.length < 2) return;
      this.http.get<{ items: BatchOption[] }>(`${environment.apiBaseUrl}/batches`, { params: { search, pageSize: 20 } }).subscribe({
        next: (page) => this.batchOptions.set(page.items ?? []),
        error: () => this.batchOptions.set([]),
      });
    }, 300);
  }

  start(): void {
    this.busy.set(true);
    this.http.post<{ recallId: string }>(`${this.base}/initiate`, { targetItemId: '00000000-0000-0000-0000-000000000000', batchNumber: '', reason: this.reason.trim(), severityLevel: this.severity, batchId: this.batchId }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.router.navigate(['/inventory/recalls', r.recallId]);
      },
      error: (e) => this.fail(e),
    });
  }

  step(kind: 'quarantine' | 'notify'): void {
    const r = this.report();
    if (!r) return;
    this.busy.set(true);
    this.http.post(`${this.base}/${r.recallId}/${kind}`, {}).subscribe({
      next: () => {
        this.busy.set(false);
        this.loadReport(r.recallId);
      },
      error: (e) => this.fail(e),
    });
  }

  close(): void {
    const r = this.report();
    if (!r) return;
    this.busy.set(true);
    this.http.post(`${this.base}/${r.recallId}/close`, { notes: this.closeNotes.trim() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.loadReport(r.recallId);
      },
      error: (e) => this.fail(e),
    });
  }

  print(): void {
    window.print();
  }

  private loadList(): void {
    this.http.get<RecallListItem[]>(this.base).subscribe({ next: (l) => this.list.set(l ?? []), error: () => this.list.set([]) });
  }

  private loadReport(id: string): void {
    this.http.get<RecallReport>(`${this.base}/${id}/report`).subscribe({
      next: (r) => this.report.set(r),
      error: (e) => this.fail(e),
    });
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    this.toast.error('rc.failed', { reason: problemOf(error).message ?? '' });
  }
}
