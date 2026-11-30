import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SalesOrderDto, SalesOrderService } from '../sales-orders/services/sales-order.service';
import { AI_PAGE_STYLES } from './ai-pages';
import { AiStatusLabelComponent } from './ai-status-label.component';

interface Violation { code: string; message: string; subject: string | null }
interface Plan {
  id: string;
  kind: string;
  status: string;
  plan: Record<string, unknown>;
  violations: Violation[];
  canAccept: boolean;
  summary: string | null;
  acceptedByUserId: string | null;
}
interface TypeOption { id: string; code: string; name: string }
interface PalletPlacement { pallet: number; layer: number; sku: string; weightKg: number; fragile: boolean; flammable: boolean }
interface LoadAssignment { vehicle: number; reference: string; routeOrder: number; loadSequence: number }
interface PickStep { sequence: number; locationCode: string; sku: string; pickUnit: string; count: number; units: number }

/**
 * Plan viewers (tasks20 T228, CP-5): carton, pallet, load, slotting and pick plans from POST /api/v1/ai/plans. The backend re-checks
 * every plan; a plan with violations shows them and cannot be accepted. Accepting records the person and executes nothing.
 */
@Component({
  selector: 'app-ai-plans',
  standalone: true,
  imports: [TranslatePipe, AiStatusLabelComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    AI_PAGE_STYLES,
    `
      .form { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-bottom: 16px; }
      .form label { display: grid; gap: 4px; font-size: 13px; }
      .form select, .form input { min-width: 180px; }
      .violations { border: 1px solid #b91c1c; border-radius: var(--radius-md); padding: 10px 14px; color: #b91c1c; margin: 12px 0; }
      .ok { color: #1b6e3a; font-weight: 600; }
      .pallets { display: flex; gap: 16px; flex-wrap: wrap; }
      .pallet { display: flex; flex-direction: column-reverse; gap: 2px; border-bottom: 4px solid #8a6d3b; padding: 4px; min-width: 120px; }
      .layer { display: flex; gap: 2px; }
      .box { font-size: 11px; padding: 4px 6px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 3px; }
      .box.fragile { border-color: #9a5b00; }
      .box.flammable { background: #fde8e8; }
      h2 { font-size: 15px; margin: 16px 0 8px; }
    `,
  ],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'ai.eyebrow' | t }}</div>
        <div class="ai-head-row">
          <h1 class="pp-title">{{ 'plan.title' | t }}</h1>
          <app-ai-status-label status="Real" />
        </div>
        <p class="pp-subtitle">{{ 'plan.subtitle' | t }}</p>
      </div>
    </header>

    <div class="form">
      <label>{{ 'plan.kind' | t }}
        <select [(ngModel)]="kind">
          @for (k of kinds; track k) { <option [value]="k">{{ 'plan.kind.' + k | t }}</option> }
        </select>
      </label>
      @if (needsOrder()) {
        <label>{{ 'plan.order' | t }}
          <select [(ngModel)]="orderId">
            @for (o of orders(); track o.id) { <option [value]="o.id">{{ o.orderNumber }}</option> }
          </select>
        </label>
      }
      @if (kind === 'pallet') {
        <label>{{ 'plan.palletType' | t }}
          <select [(ngModel)]="palletTypeId">
            @for (p of palletTypes(); track p.id) { <option [value]="p.id">{{ p.code }} · {{ p.name }}</option> }
          </select>
        </label>
      }
      @if (kind === 'load') {
        <label>{{ 'plan.vehicleType' | t }}
          <select [(ngModel)]="vehicleTypeId">
            @for (v of vehicleTypes(); track v.id) { <option [value]="v.id">{{ v.code }} · {{ v.name }}</option> }
          </select>
        </label>
        <label>{{ 'plan.shipments' | t }}<input [(ngModel)]="shipmentIds" [placeholder]="'plan.shipmentsHint' | t" /></label>
      }
      <button type="button" class="pp-btn" [disabled]="busy()" (click)="run()">{{ 'plan.run' | t }}</button>
    </div>

    @if (error()) { <p class="ai-note">{{ error() }}</p> }

    @if (plan(); as p) {
      <section class="pp-panel">
        <p><strong>{{ 'plan.kind.' + p.kind | t }}</strong> · {{ p.summary }} · {{ 'plan.status.' + p.status | t }}</p>
        @if (p.violations.length) {
          <div class="violations">
            <strong>{{ 'plan.violations' | t: { n: p.violations.length } }}</strong>
            <ul>
              @for (v of p.violations; track $index) { <li><span class="ai-code">{{ v.code }}</span> {{ v.message }} {{ v.subject ?? '' }}</li> }
            </ul>
          </div>
        } @else {
          <p class="ok">{{ 'plan.noViolations' | t }}</p>
        }

        @switch (p.kind) {
          @case ('carton') {
            <p>{{ 'plan.carton' | t }}: <strong>{{ $any(p.plan)['cartonCode'] ?? '—' }}</strong> · {{ 'plan.fill' | t }} {{ (($any(p.plan)['fillRatio'] ?? 0) * 100).toFixed(0) }}%</p>
          }
          @case ('pallet') {
            <div class="pallets">
              @for (pallet of pallets(); track pallet.no) {
                <div class="pallet" [attr.aria-label]="'plan.pallet' | t: { n: pallet.no }">
                  @for (layer of pallet.layers; track $index) {
                    <div class="layer">
                      @for (b of layer; track $index) {
                        <span class="box" [class.fragile]="b.fragile" [class.flammable]="b.flammable">{{ b.sku }} · {{ b.weightKg }} kg</span>
                      }
                    </div>
                  }
                  <small>{{ 'plan.pallet' | t: { n: pallet.no } }}</small>
                </div>
              }
            </div>
          }
          @case ('load') {
            <table class="ai-table">
              <thead><tr><th>{{ 'plan.col.vehicle' | t }}</th><th>{{ 'plan.col.loadSeq' | t }}</th><th>{{ 'plan.col.shipment' | t }}</th><th>{{ 'plan.col.stop' | t }}</th></tr></thead>
              <tbody>
                @for (a of loads(); track $index) { <tr><td>{{ a.vehicle }}</td><td>{{ a.loadSequence }}</td><td>{{ a.reference }}</td><td>{{ a.routeOrder }}</td></tr> }
              </tbody>
            </table>
          }
          @case ('pick') {
            <table class="ai-table">
              <thead><tr><th>#</th><th>{{ 'plan.col.location' | t }}</th><th>SKU</th><th>{{ 'plan.col.unit' | t }}</th><th>{{ 'plan.col.count' | t }}</th></tr></thead>
              <tbody>
                @for (s of picks(); track s.sequence) { <tr><td>{{ s.sequence }}</td><td>{{ s.locationCode }}</td><td>{{ s.sku }}</td><td>{{ s.pickUnit }}</td><td>{{ s.count }} ({{ s.units }})</td></tr> }
              </tbody>
            </table>
          }
          @case ('slotting') {
            <p>{{ 'plan.walking' | t: { before: $any(p.plan)['walkingBefore'], after: $any(p.plan)['walkingAfter'] } }}</p>
          }
        }

        @if (p.status === 'Proposed') {
          <button type="button" class="pp-btn" [disabled]="!p.canAccept || busy()" (click)="accept(p)">{{ 'plan.accept' | t }}</button>
        }
      </section>
    }
  `,
})
export class AiPlansPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly orderService = inject(SalesOrderService);
  private readonly context = inject(ActiveContextService);
  private readonly base = `${environment.apiBaseUrl}/ai/plans`;

  readonly kinds = ['carton', 'pallet', 'load', 'slotting', 'pick'];
  kind = 'carton';
  orderId = '';
  palletTypeId = '';
  vehicleTypeId = '';
  shipmentIds = '';
  readonly orders = signal<SalesOrderDto[]>([]);
  readonly palletTypes = signal<TypeOption[]>([]);
  readonly vehicleTypes = signal<TypeOption[]>([]);
  readonly plan = signal<Plan | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly needsOrder = () => ['carton', 'pallet', 'pick'].includes(this.kind);
  readonly pallets = computed(() => {
    const placements = (this.plan()?.plan['placements'] as PalletPlacement[] | undefined) ?? [];
    const nos = [...new Set(placements.map((p) => p.pallet))];
    return nos.map((no) => {
      const mine = placements.filter((p) => p.pallet === no);
      const layers = [...new Set(mine.map((p) => p.layer))].sort((a, b) => a - b).map((l) => mine.filter((p) => p.layer === l));
      return { no, layers };
    });
  });
  readonly loads = computed(() => ((this.plan()?.plan['assignments'] as LoadAssignment[] | undefined) ?? []));
  readonly picks = computed(() => ((this.plan()?.plan['steps'] as PickStep[] | undefined) ?? []));

  ngOnInit(): void {
    const warehouseId = this.context.context().warehouseId ?? undefined;
    this.orderService.getOrders({ warehouseId }).subscribe({ next: (o) => { this.orders.set(o); this.orderId = o[0]?.id ?? ''; }, error: () => undefined });
    this.http.get<TypeOption[]>(`${this.base}/pallet-types`).subscribe({ next: (p) => { this.palletTypes.set(p); this.palletTypeId = p[0]?.id ?? ''; }, error: () => undefined });
    this.http.get<TypeOption[]>(`${this.base}/vehicle-types`).subscribe({ next: (v) => { this.vehicleTypes.set(v); this.vehicleTypeId = v[0]?.id ?? ''; }, error: () => undefined });
  }

  run(): void {
    const warehouseId = this.context.context().warehouseId;
    const byOrder = this.needsOrder();
    const entityId = byOrder ? this.orderId : warehouseId;
    if (!entityId) {
      this.error.set(byOrder ? 'order' : 'warehouse');
      return;
    }
    const options: Record<string, unknown> = {};
    if (this.kind === 'pallet') options['palletTypeId'] = this.palletTypeId;
    if (this.kind === 'load') {
      options['vehicleTypeId'] = this.vehicleTypeId;
      options['shipmentIds'] = this.shipmentIds.split(/[\s,]+/).filter((x) => x);
    }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<Plan>(this.base, { kind: this.kind, entityType: byOrder ? 'SalesOrder' : 'Warehouse', entityId, options }).subscribe({
      next: (p) => { this.plan.set(p); this.busy.set(false); },
      error: (e) => { this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'); this.busy.set(false); },
    });
  }

  accept(p: Plan): void {
    this.busy.set(true);
    this.http.post<Plan>(`${this.base}/${p.id}/accept`, {}).subscribe({
      next: (updated) => { this.plan.set(updated); this.busy.set(false); },
      error: (e) => { this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'); this.busy.set(false); },
    });
  }
}
