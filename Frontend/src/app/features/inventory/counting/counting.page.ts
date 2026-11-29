import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { problemOf } from '../../../core/http/api-error';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';

interface CountSummary { id: string; countNumber: string; status: string; isBlindCount: boolean; lines: number; counted: number; stockAdjustmentId: string | null; adjustmentStatus: string | null; scheduledDate: string; }
interface SheetLine { lineId: string; locationCode: string; itemSku: string; itemName: string; batchNumber: string | null; systemQuantity: number | null; countedQuantity: number | null; variance: number | null; status: string; attempts: number; }
interface Sheet { cycleCountId: string; countNumber: string; isBlindCount: boolean; status: string; varianceThresholdPercent: number; stockAdjustmentId: string | null; lines: SheetLine[]; }
interface LocationOption { id: string; code: string; }

/**
 * Cycle and blind counts (tasks20 T131, F30). The counter sees the sheet without the system quantity when the count is blind,
 * records what is there (over the threshold one recount is asked), and submits; the differences become one stock adjustment
 * that another person approves and posts, or rejects with a reason (the differences are then counted again).
 * Replaces v1's counting screen, which showed the system quantity and filled in invented counts.
 */
@Component({
  selector: 'app-counting-page',
  imports: [FormsModule, SlicePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    PAGE_STYLES,
    `
      .ct { display: flex; flex-direction: column; gap: 16px; }
      .ct__card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 16px; min-width: 0; }
      .ct__card h2 { margin: 0 0 12px; font-size: 15px; }
      .ct__row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
      .ct__locs { display: flex; flex-wrap: wrap; gap: 6px; max-height: 160px; overflow: auto; margin: 8px 0; }
      .ct__loc { display: inline-flex; gap: 4px; align-items: center; padding: 4px 8px; border: 1px solid var(--color-border); border-radius: 999px; font-size: 12px; font-family: ui-monospace, monospace; }
      .ct__table { width: 100%; border-collapse: collapse; font-size: 13px; }
      .ct__table th, .ct__table td { padding: 8px 10px; text-align: start; border-bottom: 1px solid var(--color-border-subtle); }
      .ct__table th { font-size: 12px; color: var(--color-muted); }
      .ct__table input { width: 90px; height: 34px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
      .ct__scroll { overflow-x: auto; }
      .ct__mono { font-family: ui-monospace, monospace; direction: ltr; unicode-bidi: isolate; }
      .ct__blind { display: inline-block; padding: 1px 8px; border-radius: 999px; background: #e0e7ff; color: #3730a3; font-size: 11px; font-weight: 700; }
      .ct__recount { color: #b45309; font-weight: 700; }
      .ct__neg { color: #b91c1c; font-weight: 700; }
      .ct__pos { color: #047857; font-weight: 700; }
    `,
  ],
  template: `
    <section class="ct">
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow">{{ 'ct.eyebrow' | t }}</div>
          <h1 class="pp-title">{{ 'ct.title' | t }}</h1>
          <p class="pp-subtitle">{{ 'ct.subtitle' | t }}</p>
        </div>
      </header>

      @if (sheet(); as s) {
        <div class="ct__card" data-testid="ct-sheet">
          <div class="ct__row" style="justify-content:space-between">
            <h2 style="margin:0"><span class="ct__mono">{{ s.countNumber }}</span> · {{ s.status }} @if (s.isBlindCount) { <span class="ct__blind">{{ 'ct.blind' | t }}</span> }</h2>
            <button type="button" class="pp-btn" (click)="closeSheet()">{{ 'ct.back' | t }}</button>
          </div>
          <div class="ct__scroll" style="margin-top:12px">
            <table class="ct__table">
              <thead><tr><th>{{ 'ct.col.location' | t }}</th><th>SKU</th><th>{{ 'ct.col.batch' | t }}</th>
                @if (!s.isBlindCount || showVariance(s)) { <th>{{ 'ct.col.system' | t }}</th> }
                <th>{{ 'ct.col.counted' | t }}</th>
                @if (showVariance(s)) { <th>{{ 'ct.col.variance' | t }}</th> }
                <th>{{ 'ct.col.status' | t }}</th></tr></thead>
              <tbody>
                @for (l of s.lines; track l.lineId) {
                  <tr>
                    <td class="ct__mono">{{ l.locationCode }}</td>
                    <td class="ct__mono">{{ l.itemSku }}<div style="font-size:11px">{{ l.itemName }}</div></td>
                    <td class="ct__mono">{{ l.batchNumber || '—' }}</td>
                    @if (!s.isBlindCount || showVariance(s)) { <td data-testid="ct-system">{{ l.systemQuantity }}</td> }
                    <td>
                      @if (canCount(s, l)) {
                        <input type="number" min="0" [(ngModel)]="entries[l.lineId]" (keyup.enter)="record(l)" [attr.data-testid]="'ct-count-' + l.locationCode" />
                        <button type="button" class="pp-btn pp-btn--sm" (click)="record(l)">{{ 'ct.save' | t }}</button>
                      } @else { {{ l.countedQuantity ?? '—' }} }
                    </td>
                    @if (showVariance(s)) { <td [class.ct__neg]="(l.variance ?? 0) < 0" [class.ct__pos]="(l.variance ?? 0) > 0">{{ l.variance }}</td> }
                    <td [class.ct__recount]="l.status === 'RecountRequested'">{{ ('ct.line.' + l.status) | t }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="ct__row" style="margin-top:12px">
            @if (s.status === 'InProgress' && mayCount()) {
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="submit()" data-testid="ct-submit">{{ 'ct.submit' | t }}</button>
            }
            @if (s.status === 'ReviewPending' && s.stockAdjustmentId && mayApprove()) {
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="approve(s.stockAdjustmentId)" data-testid="ct-approve">{{ 'ct.approve' | t }}</button>
              <input style="flex:1;min-width:200px;height:38px;padding:0 10px;border:1px solid var(--color-border);border-radius:var(--radius-sm)" [(ngModel)]="rejectReason" [placeholder]="'ct.rejectReason' | t" />
              <button type="button" class="pp-btn pp-btn--danger" [disabled]="busy() || rejectReason.trim().length < 5" (click)="reject(s.stockAdjustmentId)" data-testid="ct-reject">{{ 'ct.reject' | t }}</button>
            }
          </div>
        </div>
      } @else {
        @if (mayCount()) {
          <div class="ct__card">
            <h2>{{ 'ct.new' | t }}</h2>
            <div class="ct__row">
              <label class="ct__row"><input type="checkbox" [(ngModel)]="blind" /> {{ 'ct.blindOption' | t }}</label>
              <label class="ct__row">{{ 'ct.threshold' | t }} <input type="number" min="0" style="width:70px;height:34px" [(ngModel)]="threshold" /> %</label>
            </div>
            <div class="ct__locs">
              @for (l of locations(); track l.id) {
                <label class="ct__loc"><input type="checkbox" [checked]="picked().has(l.id)" (change)="toggle(l.id)" /> {{ l.code }}</label>
              } @empty { <span>{{ 'ct.noLocations' | t }}</span> }
            </div>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || picked().size === 0" (click)="create()" data-testid="ct-create">{{ 'ct.create' | t: { n: picked().size } }}</button>
          </div>
        }
        <div class="ct__card">
          <h2>{{ 'ct.list' | t }}</h2>
          <div class="ct__scroll">
            <table class="ct__table">
              <thead><tr><th>{{ 'ct.col.count' | t }}</th><th>{{ 'ct.col.status' | t }}</th><th>{{ 'ct.col.progress' | t }}</th><th>{{ 'ct.col.adjustment' | t }}</th><th>{{ 'ct.col.date' | t }}</th></tr></thead>
              <tbody>
                @for (c of counts(); track c.id) {
                  <tr>
                    <td><button type="button" class="pp-btn pp-btn--sm ct__mono" (click)="open(c.id)">{{ c.countNumber }}</button> @if (c.isBlindCount) { <span class="ct__blind">{{ 'ct.blind' | t }}</span> }</td>
                    <td>{{ c.status }}</td><td>{{ c.counted }} / {{ c.lines }}</td><td>{{ c.adjustmentStatus || '—' }}</td><td>{{ c.scheduledDate | slice: 0 : 10 }}</td>
                  </tr>
                } @empty { <tr><td colspan="5">{{ 'ct.none' | t }}</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
      }
    </section>
  `,
})
export class CountingPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly context = inject(ActiveContextService);
  private readonly base = `${environment.apiBaseUrl}`;

  readonly counts = signal<CountSummary[]>([]);
  readonly sheet = signal<Sheet | null>(null);
  readonly locations = signal<LocationOption[]>([]);
  readonly picked = signal(new Set<string>());
  readonly busy = signal(false);
  readonly mayCount = computed(() => this.auth.can('CycleCount.Edit'));
  readonly mayApprove = computed(() => this.auth.can('Inventory.Approve'));
  entries: Record<string, number | null> = {};
  blind = true;
  threshold = 5;
  rejectReason = '';

  private get warehouseId(): string | null {
    return this.context.context().warehouseId ?? null;
  }

  ngOnInit(): void {
    this.loadCounts();
    const wh = this.warehouseId;
    if (wh) {
      this.http.get<{ items?: LocationOption[] } | LocationOption[]>(`${this.base}/locations`, { params: { warehouseId: wh, pageSize: 200 } }).subscribe({
        next: (res) => this.locations.set((Array.isArray(res) ? res : res.items ?? []).sort((a, b) => a.code.localeCompare(b.code))),
        error: () => this.locations.set([]),
      });
    }
  }

  showVariance(s: Sheet): boolean {
    return s.lines.some((l) => l.variance !== null);
  }

  canCount(s: Sheet, l: SheetLine): boolean {
    return this.mayCount() && s.status === 'InProgress' && (l.status === 'Pending' || l.status === 'RecountRequested');
  }

  toggle(id: string): void {
    const next = new Set(this.picked());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.picked.set(next);
  }

  create(): void {
    const wh = this.warehouseId;
    if (!wh) return;
    this.busy.set(true);
    this.http.post<{ id: string }>(`${this.base}/counting/cycle-counts`, { warehouseId: wh, scopeType: 4 /* Manual */, isBlindCount: this.blind, varianceThresholdPercent: Number(this.threshold), locationIds: [...this.picked()] }).subscribe({
      next: (c) => {
        this.busy.set(false);
        this.picked.set(new Set());
        this.loadCounts();
        this.open(c.id);
      },
      error: (e) => this.fail(e),
    });
  }

  open(id: string): void {
    this.entries = {};
    this.http.get<Sheet>(`${this.base}/counting/cycle-counts/${id}/sheet`).subscribe({ next: (s) => this.sheet.set(s), error: (e) => this.fail(e) });
  }

  closeSheet(): void {
    this.sheet.set(null);
    this.loadCounts();
  }

  record(l: SheetLine): void {
    const value = this.entries[l.lineId];
    if (value === null || value === undefined || String(value) === '' || Number(value) < 0) return;
    this.http.post<SheetLine>(`${this.base}/counting/record-count`, { cycleCountLineId: l.lineId, countedQuantity: Number(value) }).subscribe({
      next: (line) => {
        if (line.status === 'RecountRequested') this.toast.info('ct.recountAsked', { location: line.locationCode });
        this.entries[l.lineId] = null;
        this.open(this.sheet()!.cycleCountId);
      },
      error: (e) => this.fail(e),
    });
  }

  submit(): void {
    const s = this.sheet();
    if (!s) return;
    this.busy.set(true);
    this.http.post<Sheet>(`${this.base}/counting/cycle-counts/${s.cycleCountId}/submit`, {}).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.sheet.set(res);
        this.toast.success(res.stockAdjustmentId ? 'ct.submittedWithDiff' : 'ct.submittedNoDiff');
      },
      error: (e) => this.fail(e),
    });
  }

  approve(adjustmentId: string): void {
    const s = this.sheet();
    if (!s) return;
    this.busy.set(true);
    this.http.post(`${this.base}/stock-adjustments/${adjustmentId}/approve`, {}).subscribe({
      next: () =>
        this.http.post(`${this.base}/stock-adjustments/${adjustmentId}/post`, {}).subscribe({
          next: () => {
            this.busy.set(false);
            this.toast.success('ct.posted');
            this.open(s.cycleCountId);
          },
          error: (e) => this.fail(e),
        }),
      error: (e) => this.fail(e),
    });
  }

  reject(adjustmentId: string): void {
    const s = this.sheet();
    if (!s) return;
    this.busy.set(true);
    this.http.post(`${this.base}/stock-adjustments/${adjustmentId}/reject`, { reason: this.rejectReason.trim() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.rejectReason = '';
        this.open(s.cycleCountId);
      },
      error: (e) => this.fail(e),
    });
  }

  private loadCounts(): void {
    const wh = this.warehouseId;
    if (!wh) return;
    this.http.get<CountSummary[]>(`${this.base}/counting/cycle-counts/${wh}`).subscribe({ next: (l) => this.counts.set(l ?? []), error: () => this.counts.set([]) });
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    const p = problemOf(error);
    this.toast.error('ct.failed', { reason: p.code === 'self_approval' ? 'self_approval' : p.message ?? '' });
  }
}
