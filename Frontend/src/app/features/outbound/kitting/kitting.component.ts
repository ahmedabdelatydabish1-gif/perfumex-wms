import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { KittingTemplateDto, OutboundService } from '../services/outbound.service';
import { LocationOption, TaskService } from '../../tasks/services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

interface KitResult {
  sessionNumber: string;
  kitBarcode: string;
  quantityProduced: number;
  outputSku: string;
}

const LOCAL_STYLES = `
.kt-bom { width: 100%; border-collapse: collapse; font-size: 13px; }
.kt-bom th { padding: 9px 12px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; }
.kt-bom td { padding: 12px; border-bottom: 1px solid #f5f5f4; }
.kt-bom tr:last-child td { border-bottom: 0; }
.kt-bom .num { text-align: end; font-variant-numeric: tabular-nums; }
.kt-wrap { overflow-x: auto; border: 1px solid #e7e5e4; border-radius: 10px; }
.kt-kit { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.kt-result { display: grid; gap: 6px; padding: 16px; border-radius: 10px; background: #ecfdf5; border: 1px solid #a7f3d0; }
`;

@Component({
  selector: 'app-kitting',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Outbound · Gift sets & kitting</div>
        <h1 class="pp-title">Gift set assembly</h1>
        <p class="pp-subtitle">Pick a gift set template, check the components it needs, then assemble kits from the source bin into the finished-goods bin. Each kit gets a barcode.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadTemplates()">Refresh</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">Templates</div><div class="pp-stat__value">{{ templates().length }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Components per kit</div><div class="pp-stat__value">{{ selected()?.components?.length ?? 0 }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Kits to assemble</div><div class="pp-stat__value pp-stat__value--accent">{{ quantity }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">Kits assembled today</div><div class="pp-stat__value pp-stat__value--ok">{{ producedToday() }}</div></div>
    </section>

    <div class="ops-split">
      <aside class="ops-queue">
        <div class="ops-queue__head"><h2 class="ops-queue__title">Templates</h2><span class="ops-muted">{{ templates().length }}</span></div>
        @for (t of templates(); track t.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="selected()?.id === t.id" (click)="choose(t)">
            <span class="ops-item__main">
              <span class="ops-item__title">{{ t.name }}</span>
              <span class="ops-item__meta"><span class="ops-mono">{{ t.templateCode }}</span> · makes {{ t.outputItemSku }}</span>
            </span>
            <span class="pp-badge pp-badge--neutral">{{ t.components.length }} parts</span>
          </button>
        } @empty {
          <div class="ops-empty">No gift set templates yet. Create one in Master data → Gift sets.</div>
        }
      </aside>

      <section class="ops-work">
        @if (selected(); as t) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ t.templateCode }} · Output {{ t.outputItemSku }}</div>
              <h2 class="ops-work__title">{{ t.name }}</h2>
            </div>
          </div>
          @if (t.assemblyInstructions) {
            <div class="ops-banner ops-banner--info">{{ t.assemblyInstructions }}</div>
          }

          <div class="ops-section">
            <div class="ops-section__title">Bill of materials · per kit</div>
            <div class="kt-wrap">
              <table class="kt-bom">
                <thead><tr><th>Component</th><th>Name</th><th class="num">Per kit</th><th class="num">For {{ quantity || 0 }} kits</th></tr></thead>
                <tbody>
                  @for (c of t.components; track c.id) {
                    <tr>
                      <td><span class="ops-mono">{{ c.componentItemSku }}</span></td>
                      <td>{{ c.componentItemName }}</td>
                      <td class="num">{{ c.quantity }}</td>
                      <td class="num"><strong>{{ c.quantity * (quantity || 0) }}</strong></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div class="ops-section">
            <div class="ops-section__title">Assemble</div>
            <div class="ops-form">
              <div class="pp-field">
                <label for="kt-qty">Kits to assemble</label>
                <input id="kt-qty" class="pp-input" type="number" min="1" step="1" [(ngModel)]="quantity" />
              </div>
              <div class="pp-field">
                <label for="kt-src">Component bin (source)</label>
                <select id="kt-src" class="pp-input" [(ngModel)]="sourceLocationId">
                  <option value="">Choose a bin</option>
                  @for (l of locations(); track l.id) {
                    <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
                  }
                </select>
              </div>
              <div class="pp-field">
                <label for="kt-dst">Kit bin (target)</label>
                <select id="kt-dst" class="pp-input" [(ngModel)]="targetLocationId">
                  <option value="">Choose a bin</option>
                  @for (l of locations(); track l.id) {
                    <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
                  }
                </select>
              </div>
            </div>
            <div class="ops-foot" style="justify-content:space-between">
              <span class="ops-muted">Components are taken from the source bin. If a part is short, the assembly is refused and nothing moves.</span>
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy()" (click)="assemble(t)">{{ busy() ? 'Assembling…' : 'Assemble kits' }}</button>
            </div>
          </div>

          @if (result(); as r) {
            <div class="kt-result">
              <div class="pp-eyebrow" style="color:#047857">Assembled · {{ r.sessionNumber }}</div>
              <div><strong>{{ r.quantityProduced }} × {{ r.outputSku }}</strong> ready in the kit bin.</div>
              <div class="ops-muted">Kit barcode <span class="ops-mono">{{ r.kitBarcode }}</span></div>
            </div>
          }
        } @else {
          <div class="ops-empty">Choose a gift set template to see its components and assemble kits.</div>
        }
      </section>
    </div>
  `,
})
export class KittingComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly taskService = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly templates = signal<KittingTemplateDto[]>([]);
  readonly selected = signal<KittingTemplateDto | null>(null);
  readonly locations = signal<LocationOption[]>([]);
  readonly result = signal<KitResult | null>(null);
  readonly busy = signal(false);
  readonly producedToday = signal(0);

  quantity = 10;
  sourceLocationId = '';
  targetLocationId = '';

  ngOnInit(): void {
    this.loadTemplates();
    this.loadLocations();
  }

  loadTemplates(): void {
    this.outbound.getKittingTemplates().subscribe({
      next: (list) => {
        this.templates.set(list ?? []);
        const current = this.selected();
        if (!current && list?.length) this.choose(list[0]);
      },
      error: () => this.toast.show('Could not load gift set templates.'),
    });
  }

  loadLocations(): void {
    const warehouse = this.context.context().warehouseId;
    if (!warehouse) return;
    this.taskService.getWarehouseLocations(warehouse).subscribe({
      next: (res) => this.locations.set(res?.items ?? []),
      error: () => this.toast.show('Could not load the bins for this warehouse.'),
    });
  }

  choose(t: KittingTemplateDto): void {
    this.selected.set(t);
    this.result.set(null);
  }

  assemble(t: KittingTemplateDto): void {
    const warehouse = this.context.context().warehouseId;
    const qty = Number(this.quantity);
    if (!warehouse) return this.toast.show('Choose a warehouse first.');
    if (!(qty > 0)) return this.toast.show('Enter how many kits to assemble.');
    if (!this.sourceLocationId || !this.targetLocationId) return this.toast.show('Choose the component bin and the kit bin.');
    this.busy.set(true);
    this.outbound
      .executeKitting({
        kittingTemplateId: t.id,
        warehouseId: warehouse,
        sourceLocationId: this.sourceLocationId,
        targetLocationId: this.targetLocationId,
        quantityToProduce: qty,
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          const produced = Number(res?.quantityProduced ?? qty);
          this.result.set({
            sessionNumber: res?.sessionNumber ?? '—',
            kitBarcode: res?.kitBarcode ?? '—',
            quantityProduced: produced,
            outputSku: t.outputItemSku,
          });
          this.producedToday.update((n) => n + produced);
          this.toast.show(`${produced} kit(s) of ${t.outputItemSku} assembled.`);
        },
        error: (err) => {
          this.busy.set(false);
          this.toast.show(this.errorMessage(err, 'Assembly refused. Check the component stock in the source bin.'));
        },
      });
  }

  private errorMessage(err: any, fallback: string): string {
    const body = err?.error;
    if (typeof body === 'string' && body) return body;
    if (typeof body?.message === 'string' && body.message) return body.message;
    return fallback;
  }
}
