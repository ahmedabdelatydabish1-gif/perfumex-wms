import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { ActiveContextService } from '../../core/context/active-context.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SearchableSelectComponent } from '../../shared/forms/searchable-select.component';
import { AI_PAGE_STYLES } from './ai-pages';
import { AiStatusLabelComponent } from './ai-status-label.component';
import {
  AiDraftSaved,
  AiExtractField,
  AiExtractKind,
  AiExtractResult,
  AiExtractService,
  AsnDraft,
  SalesOrderDraft,
  StoredDocument,
} from './ai-extract.service';

const CONFIRM_BELOW = 0.8;
type AsnText = 'poReference' | 'shippingReference' | 'carrierName' | 'vehicleInfo';

/**
 * CP-3 Extract in the slots `inbound.asn.create` and `sales.order.create` (tasks20 T114 to T120). A person uploads a
 * supplier invoice or packing list (or pastes a customer message), the AI reads it into a draft, the person checks the
 * fields (those below 0.8 are marked, each shows the line it came from) and saves it as a Draft. Nothing is saved before.
 */
@Component({
  selector: 'app-ai-extract-panel',
  imports: [FormsModule, NgTemplateOutlet, RouterLink, TranslatePipe, SearchableSelectComponent, AiStatusLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    AI_PAGE_STYLES,
    `
      :host { display: block; margin: 0 0 20px; }
      .ax { border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); padding: 16px 18px; }
      .ax__head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .ax__head h2 { margin: 0; font-size: 15px; color: var(--color-text); }
      .ax__hint { margin: 6px 0 12px; color: var(--color-muted); font-size: 13px; line-height: 1.6; }
      .ax__input { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
      .ax__input textarea { width: 100%; min-height: 110px; padding: 10px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font: inherit; font-size: 13px; }
      .ax__conf { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
      .ax__conf--ok { background: #dcfce7; color: #166534; }
      .ax__conf--low { background: #fef3c7; color: #92400e; }
      .ax__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin: 14px 0; }
      .ax__field { display: flex; flex-direction: column; gap: 4px; padding: 8px; border-radius: var(--radius-sm); border: 1px solid transparent; }
      .ax__field--low { border-color: #f59e0b; background: #fffbeb; }
      .ax__field label { font-size: 12px; font-weight: 600; color: var(--color-muted); }
      .ax__field input { height: 36px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font: inherit; font-size: 13px; }
      .ax__meta { font-size: 11px; color: var(--color-muted); overflow-wrap: anywhere; }
      .ax__meta b { color: #92400e; }
      .ax__lines td { vertical-align: top; min-width: 120px; }
      .ax__lines td:first-child { min-width: 220px; }
      .ax__lines td input { width: 100%; height: 34px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font: inherit; font-size: 13px; }
      .ax__lines tr.ax__row--low td { background: #fffbeb; }
      .ax__confirm { display: flex; gap: 8px; align-items: flex-start; margin: 12px 0; padding: 10px 12px; border-radius: var(--radius-sm); background: #fffbeb; border: 1px solid #f59e0b; font-size: 13px; }
      .ax__actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
      .ax__ok { margin: 12px 0 0; padding: 10px 12px; border-radius: var(--radius-sm); background: #dcfce7; color: #166534; font-size: 13px; }
      .ax__bad { margin: 12px 0 0; color: #b91c1c; font-size: 13px; font-weight: 600; }
      .ax__notes { margin: 8px 0 0; padding-inline-start: 18px; color: var(--color-muted); font-size: 12px; }
    `,
  ],
  template: `
    <!-- Its own direction: some v1 pages force right-to-left on the whole page, whatever the language. -->
    <section class="ax" [attr.data-test]="'ai-extract-' + kind()" [attr.dir]="language.lang() === 'ar' ? 'rtl' : 'ltr'">
      <div class="ax__head">
        <h2>{{ (kind() === 'asn' ? 'ai.extract.asnTitle' : 'ai.extract.soTitle') | t }}</h2>
        <app-ai-status-label status="Real" />
      </div>
      <p class="ax__hint">{{ (kind() === 'asn' ? 'ai.extract.asnHint' : 'ai.extract.soHint') | t }}</p>

      <div class="ax__input">
        <input type="file" [attr.accept]="accept" (change)="pick($event)" data-test="extract-file" />
        @if (kind() === 'sales-order') {
          <textarea dir="auto" [(ngModel)]="pasted" [placeholder]="'ai.extract.paste' | t" data-test="extract-text"></textarea>
        }
        <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || (!file && !pasted.trim())" (click)="read()" data-test="extract-read">
          {{ (busy() ? 'ai.extract.reading' : 'ai.extract.read') | t }}
        </button>
      </div>

      @if (error(); as err) {
        <p class="ax__bad" data-test="extract-error">{{ err.key | t }}@if (err.detail) { {{ err.detail }} }</p>
      }

      @if (result(); as r) {
        <div class="ax__head" style="margin-top: 14px">
          <span class="ax__conf" [class.ax__conf--ok]="!r.needsConfirmation" [class.ax__conf--low]="r.needsConfirmation" data-test="extract-confidence">
            {{ 'ai.extract.confidence' | t }} {{ percent(r.confidence) }}
          </span>
          <span class="ax__meta">{{ 'ai.extract.source.' + (r.source ?? 'none') | t }}</span>
        </div>
        @if (r.notes.length) {
          <ul class="ax__notes">
            @for (note of r.notes; track $index) { <li>{{ note }}</li> }
          </ul>
        }

        @if (asn(); as d) {
          <div class="ax__grid">
            <div class="ax__field" [class.ax__field--low]="low('supplierId')">
              <label>{{ 'ai.extract.f.supplier' | t }}</label>
              <app-searchable-select lookup="suppliers" [(ngModel)]="d.supplierId" />
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('supplierId') }" />
            </div>
            <div class="ax__field" [class.ax__field--low]="low('expectedArrivalDate')">
              <label for="ax-eta">{{ 'ai.extract.f.eta' | t }}</label>
              <input id="ax-eta" type="date" [(ngModel)]="d.expectedArrivalDate" />
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('expectedArrivalDate') }" />
            </div>
            @for (name of asnTexts; track name) {
              <div class="ax__field">
                <label [for]="'ax-' + name">{{ 'ai.extract.f.' + name | t }}</label>
                <input [id]="'ax-' + name" type="text" [ngModel]="textOf(d, name)" (ngModelChange)="setText(d, name, $event)" />
                <ng-container *ngTemplateOutlet="meta; context: { $implicit: field(name) }" />
              </div>
            }
          </div>
          <div class="ai-scroll">
            <table class="ai-table ax__lines">
              <thead><tr><th>{{ 'ai.extract.f.item' | t }}</th><th>{{ 'ai.extract.f.qty' | t }}</th><th>{{ 'ai.extract.f.batch' | t }}</th><th>{{ 'ai.extract.f.expiry' | t }}</th></tr></thead>
              <tbody>
                @for (line of d.lines; track $index; let i = $index) {
                  <tr [class.ax__row--low]="low('lines[' + i + '].itemId') || low('lines[' + i + '].expectedQuantity')">
                    <td>
                      <app-searchable-select lookup="items" [(ngModel)]="line.itemId" [attr.data-test]="'extract-item-' + i" />
                      <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('lines[' + i + '].itemId') }" />
                    </td>
                    <td><input type="number" min="0" [(ngModel)]="line.expectedQuantity" /></td>
                    <td><input type="text" [(ngModel)]="line.expectedBatchCode" /></td>
                    <td><input type="date" [ngModel]="day(line.expectedExpiryDate)" (ngModelChange)="line.expectedExpiryDate = $event" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (salesOrder(); as d) {
          <div class="ax__grid">
            <div class="ax__field" [class.ax__field--low]="low('customerId')">
              <label>{{ 'ai.extract.f.customer' | t }}</label>
              <app-searchable-select lookup="customers" [(ngModel)]="d.customerId" />
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('customerId') }" />
            </div>
            <div class="ax__field">
              <label for="ax-delivery">{{ 'ai.extract.f.delivery' | t }}</label>
              <input id="ax-delivery" type="date" [ngModel]="day(d.requestedDeliveryDate)" (ngModelChange)="d.requestedDeliveryDate = $event" />
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('requestedDeliveryDate') }" />
            </div>
            <div class="ax__field">
              <label for="ax-ref">{{ 'ai.extract.f.externalReference' | t }}</label>
              <input id="ax-ref" type="text" [(ngModel)]="d.externalReference" />
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('externalReference') }" />
            </div>
            <div class="ax__field">
              <label for="ax-addr">{{ 'ai.extract.f.deliveryAddress' | t }}</label>
              <input id="ax-addr" type="text" [(ngModel)]="d.deliveryAddress" />
              <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('deliveryAddress') }" />
            </div>
          </div>
          <div class="ai-scroll">
            <table class="ai-table ax__lines">
              <thead><tr><th>{{ 'ai.extract.f.item' | t }}</th><th>{{ 'ai.extract.f.qty' | t }}</th><th>{{ 'so.price.unit' | t }}</th></tr></thead>
              <tbody>
                @for (line of d.lines; track $index; let i = $index) {
                  <tr [class.ax__row--low]="low('lines[' + i + '].itemId') || low('lines[' + i + '].quantity')">
                    <td>
                      <app-searchable-select lookup="items" [(ngModel)]="line.itemId" [attr.data-test]="'extract-item-' + i" />
                      <ng-container *ngTemplateOutlet="meta; context: { $implicit: field('lines[' + i + '].itemId') }" />
                    </td>
                    <td><input type="number" min="0" [(ngModel)]="line.quantity" /></td>
                    <td><input type="number" min="0" step="0.01" [(ngModel)]="line.unitPrice" [placeholder]="'ai.extract.listPrice' | t" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (r.needsConfirmation) {
          <label class="ax__confirm">
            <input type="checkbox" [(ngModel)]="confirmed" data-test="extract-confirm" />
            <span>{{ 'ai.extract.confirm' | t }}</span>
          </label>
        }
        <div class="ax__actions">
          <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || (r.needsConfirmation && !confirmed)" (click)="save()" data-test="extract-save">
            {{ 'ai.extract.save' | t }}
          </button>
          <span class="ax__meta">{{ 'ai.extract.nothingSaved' | t }}</span>
        </div>
      }

      @if (saved(); as s) {
        <p class="ax__ok" data-test="extract-saved">
          {{ 'ai.extract.saved' | t: { number: s.number } }}
          <a [routerLink]="s.kind === 'asn' ? '/inbound/asn' : '/sales-orders'">{{ 'ai.extract.open' | t }}</a>
        </p>
      }

      <ng-template #meta let-f>
        @if (f) {
          <span class="ax__meta" [title]="f.evidence ?? ''">
            @if (f.confidence < confirmBelow) { <b>{{ percent(f.confidence) }}</b> } @else { {{ percent(f.confidence) }} }
            @if (f.matchedName) { · {{ f.matchedName }} }
            @if (f.read && !f.matchedName && f.value !== f.read) { · {{ 'ai.extract.readAs' | t }} "{{ f.read }}" }
            @if (f.note) { · {{ f.note }} }
          </span>
        }
      </ng-template>
    </section>
  `,
})
export class AiExtractPanelComponent {
  /** What the slot passes; the panel takes the warehouse from the active context when the screen does not. */
  readonly context = input<Record<string, unknown> | null>(null);
  readonly kind = input<AiExtractKind>('asn');

  private readonly api = inject(AiExtractService);
  private readonly activeContext = inject(ActiveContextService);
  protected readonly language = inject(LanguageService);

  protected readonly confirmBelow = CONFIRM_BELOW;
  protected readonly accept = '.pdf,.txt,.csv,.eml,.png,.jpg,.jpeg';
  protected readonly asnTexts: readonly AsnText[] = ['poReference', 'shippingReference', 'carrierName', 'vehicleInfo'];
  protected file: File | null = null;
  protected pasted = '';
  protected confirmed = false;

  protected readonly busy = signal(false);
  protected readonly result = signal<AiExtractResult | null>(null);
  protected readonly saved = signal<AiDraftSaved | null>(null);
  protected readonly error = signal<{ key: string; detail: string | null } | null>(null);
  protected readonly asn = computed(() => (this.result()?.kind === 'asn' ? (this.result()!.draft as AsnDraft) : null));
  protected readonly salesOrder = computed(() => (this.result()?.kind === 'sales-order' ? (this.result()!.draft as SalesOrderDraft) : null));
  private readonly fields = computed(() => new Map((this.result()?.fields ?? []).map((f) => [f.path, f])));

  protected pick(event: Event): void {
    this.file = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  protected read(): void {
    const warehouseId = (this.context()?.['warehouseId'] as string | undefined) ?? this.activeContext.context().warehouseId ?? null;
    const kind = this.kind();
    this.busy.set(true);
    this.error.set(null);
    this.saved.set(null);
    this.confirmed = false;
    const upload$: Observable<StoredDocument | null> = this.file ? this.api.upload(this.file, kind === 'asn' ? 'SupplierInvoice' : 'CustomerMessage') : of(null);
    upload$
      .pipe(
        switchMap((doc) =>
          this.api.extract({ kind, documentId: doc?.id ?? null, text: doc ? null : this.pasted.trim(), warehouseId, locale: this.language.lang() }),
        ),
      )
      .subscribe({
        next: (result) => {
          // Dates come as full ISO times; the date inputs need yyyy-MM-dd.
          if (result.kind === 'asn') {
            const d = result.draft as AsnDraft;
            d.expectedArrivalDate = this.day(d.expectedArrivalDate);
          }
          this.result.set(result);
          this.busy.set(false);
        },
        error: (e: HttpErrorResponse) => {
          this.error.set(this.errorKey(e));
          this.busy.set(false);
        },
      });
  }

  protected save(): void {
    const result = this.result();
    if (!result) return;
    if (result.kind === 'asn' && !(result.draft as AsnDraft).expectedArrivalDate) {
      // The arrival date is required by the v1 create; the person enters it, nothing fills it in.
      this.error.set({ key: 'ai.extract.err.missing', detail: this.language.lang() === 'ar' ? 'تاريخ الوصول' : 'expected arrival date' });
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const call =
      result.kind === 'asn'
        ? this.api.saveAsn(result.extractionId, this.asnRequest(result.draft as AsnDraft), this.confirmed)
        : this.api.saveSalesOrder(result.extractionId, this.orderRequest(result.draft as SalesOrderDraft), this.confirmed);
    call.subscribe({
      next: (saved) => {
        this.saved.set(saved);
        this.result.set(null);
        this.busy.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(this.errorKey(e));
        this.busy.set(false);
      },
    });
  }

  /** The v1 create DTO. A value the person left empty goes as an empty id, which the backend refuses with the field named. */
  private asnRequest(d: AsnDraft): unknown {
    const empty = '00000000-0000-0000-0000-000000000000';
    return {
      supplierId: d.supplierId ?? empty,
      poReference: d.poReference || null,
      expectedArrivalDate: d.expectedArrivalDate,
      warehouseId: d.warehouseId ?? empty,
      vehicleInfo: d.vehicleInfo || null,
      shippingReference: d.shippingReference || null,
      carrierName: d.carrierName || null,
      notes: d.notes || null,
      lines: d.lines.map((l) => ({
        itemId: l.itemId ?? empty,
        expectedQuantity: Number(l.expectedQuantity ?? 0),
        uomId: l.uomId ?? empty,
        productVariantId: l.productVariantId,
        expectedBatchCode: l.expectedBatchCode || null,
        expectedExpiryDate: l.expectedExpiryDate || null,
        notes: l.notes,
      })),
    };
  }

  private orderRequest(d: SalesOrderDraft): unknown {
    const empty = '00000000-0000-0000-0000-000000000000';
    return {
      ...d,
      customerId: d.customerId ?? empty,
      warehouseId: d.warehouseId ?? empty,
      requestedDeliveryDate: d.requestedDeliveryDate || null,
      lines: d.lines.map((l) => ({
        ...l,
        itemId: l.itemId ?? empty,
        quantity: Number(l.quantity ?? 0),
        uomId: l.uomId ?? empty,
        unitPrice: l.unitPrice === null || l.unitPrice === undefined || String(l.unitPrice) === '' ? null : Number(l.unitPrice),
      })),
    };
  }

  protected field(path: string): AiExtractField | null {
    return this.fields().get(path) ?? null;
  }

  protected low(path: string): boolean {
    const f = this.field(path);
    return f !== null && f.confidence < CONFIRM_BELOW;
  }

  protected percent(value: number): string {
    return `${Math.round(value * 100)}%`;
  }

  protected day(value: string | null): string | null {
    return value ? value.slice(0, 10) : null;
  }

  protected textOf(d: AsnDraft, name: AsnText): string | null {
    return d[name];
  }

  protected setText(d: AsnDraft, name: AsnText, value: string): void {
    d[name] = value;
  }

  private errorKey(error: HttpErrorResponse): { key: string; detail: string | null } {
    const problem = error.error as { code?: string; errors?: { field?: string; message?: string }[] } | null;
    const detail = problem?.errors?.map((e) => e.field).filter(Boolean).join(', ') || null;
    const code = problem?.code;
    if (error.status === 403) return { key: 'ai.error.denied', detail: null };
    if (code === 'needs-confirmation') return { key: 'ai.extract.err.confirm', detail: null };
    if (code === 'extraction-expired') return { key: 'ai.extract.err.expired', detail: null };
    if (code === 'draft-reference-missing') return { key: 'ai.extract.err.missing', detail };
    if (error.status === 400) return { key: 'ai.extract.err.file', detail: (error.error as { error?: string } | null)?.error ?? null };
    if (error.status === 422) return { key: 'ai.error.invalid', detail: problem?.errors?.find((e) => e.message)?.message ?? null };
    if (error.status === 503 || error.status === 504) return { key: 'ai.error.unavailable', detail: null };
    return { key: 'ai.error.generic', detail: null };
  }
}

/** The ASN slot (`inbound.asn.create`). */
@Component({
  selector: 'app-ai-extract-asn',
  imports: [AiExtractPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-ai-extract-panel kind="asn" [context]="context()" />`,
})
export class AiExtractAsnSlotComponent {
  readonly context = input<Record<string, unknown> | null>(null);
}

/** The sales order slot (`sales.order.create`). */
@Component({
  selector: 'app-ai-extract-sales-order',
  imports: [AiExtractPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-ai-extract-panel kind="sales-order" [context]="context()" />`,
})
export class AiExtractSalesOrderSlotComponent {
  readonly context = input<Record<string, unknown> | null>(null);
}
