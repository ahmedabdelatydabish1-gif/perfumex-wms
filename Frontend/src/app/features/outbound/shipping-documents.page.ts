import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface Shipment { id: string; shipmentNumber: string; status: string }
interface Flag { code: string; sku: string; message: string }
interface Line { sku: string; name: string; quantity: number; netWeightKg?: number | null; unNumber?: string | null; dgClass?: string | null; packingGroup?: string | null; source?: string | null }
interface Doc {
  id: string; kind: string; status: string; flags: Flag[]; createdAt: string; reviewedByUserId: string | null; reviewNote: string | null;
  content: { title: string; shipment: string; order: string | null; consignee: string | null; carrier?: string | null; destination?: string | null; packages?: number; grossWeightKg?: number; lines: Line[]; note: string };
}

/**
 * Shipping documents (tasks20 T188, T189): the dangerous-goods declaration and the export packing list as drafts, printed from the
 * browser (print to PDF). A classification the safety data sheet does not give stays blank and flagged; another person reviews.
 */
@Component({
  selector: 'app-shipping-documents-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  providers: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, `
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; margin: 10px 0 16px; }
    .row label { display: grid; gap: 4px; font-size: 13px; }
    .doc { border: 1px solid var(--color-border); border-radius: var(--radius-md); background: #fff; color: #111; padding: 20px; margin: 12px 0; }
    .doc h2 { margin: 0 0 6px; } .doc table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; }
    .doc td, .doc th { border: 1px solid #ccc; padding: 6px; text-align: start; }
    .flags { color: #b91c1c; margin: 8px 0; } .draft { color: #9a5b00; font-weight: 700; }
    .scroll { overflow-x: auto; } .err { color: #b91c1c; }
    @media print { :host ::ng-deep .no-print, .no-print { display: none !important; } .doc { border: none; } }
  `],
  template: `
    <header class="pp-header no-print"><div>
      <div class="pp-eyebrow">{{ 'xs.pod.eyebrow' | t }}</div>
      <h1 class="pp-title">{{ 'xs.doc.title' | t }}</h1>
      <p class="pp-subtitle">{{ 'xs.doc.subtitle' | t }}</p>
    </div></header>
    <div class="row no-print">
      <label>{{ 'xs.pod.shipment' | t }}
        <select [(ngModel)]="shipmentId" (ngModelChange)="load()">
          @for (s of shipments(); track s.id) { <option [value]="s.id">{{ s.shipmentNumber }} · {{ s.status }}</option> }
        </select>
      </label>
      <label>{{ 'xs.doc.kind' | t }}
        <select [(ngModel)]="kind"><option value="DangerousGoodsDeclaration">{{ 'xs.doc.dg' | t }}</option><option value="ExportPackingList">{{ 'xs.doc.export' | t }}</option></select>
      </label>
      <button type="button" class="pp-btn" [disabled]="!shipmentId" (click)="draft()">{{ 'xs.doc.draft' | t }}</button>
    </div>
    @if (error()) { <p class="err no-print">{{ error() }}</p> }
    @for (d of docs(); track d.id) {
      <article class="doc">
        <h2>{{ d.content.title }} @if (d.status === 'Draft') { <span class="draft">· {{ 'xs.doc.draftMark' | t }}</span> }</h2>
        <p>{{ d.content.shipment }} · {{ d.content.order }} · {{ d.content.consignee }}</p>
        @if (d.flags.length) {
          <div class="flags">@for (f of d.flags; track $index) { <div>{{ f.sku }}: {{ flagText(f) }}</div> }</div>
        }
        <div class="scroll"><table>
          <thead><tr><th>SKU</th><th>{{ 'xs.doc.name' | t }}</th><th>{{ 'xs.doc.qty' | t }}</th><th>UN</th><th>{{ 'xs.item.class' | t }}</th><th>{{ 'xs.item.pg' | t }}</th></tr></thead>
          <tbody>
            @for (l of d.content.lines; track $index) {
              <tr><td>{{ l.sku }}</td><td>{{ l.name }}</td><td>{{ l.quantity }}</td><td>{{ l.unNumber ?? '' }}</td><td>{{ l.dgClass ?? '' }}</td><td>{{ l.packingGroup ?? '' }}</td></tr>
            } @empty { <tr><td colspan="6">—</td></tr> }
          </tbody>
        </table></div>
        <p><small>{{ d.content.note }}</small></p>
        @if (d.status === 'Reviewed') { <p>{{ 'xs.doc.reviewed' | t }}: {{ d.reviewNote }}</p> }
        <div class="row no-print">
          <button type="button" class="pp-btn" (click)="print()">{{ 'xs.doc.print' | t }}</button>
          @if (d.status === 'Draft') {
            <input [(ngModel)]="note" [placeholder]="'xs.doc.reviewNote' | t" />
            <button type="button" class="pp-btn" [disabled]="d.flags.length > 0" (click)="review(d)">{{ 'xs.doc.review' | t }}</button>
          }
        </div>
      </article>
    }
  `,
})
export class ShippingDocumentsPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly context = inject(ActiveContextService);
  private readonly api = environment.apiBaseUrl;
  readonly shipments = signal<Shipment[]>([]);
  readonly docs = signal<Doc[]>([]);
  readonly error = signal<string | null>(null);
  shipmentId = ''; kind = 'DangerousGoodsDeclaration'; note = '';

  ngOnInit(): void {
    const warehouseId = this.context.context().warehouseId;
    if (!warehouseId) return;
    this.http.get<Shipment[]>(`${this.api}/shipments`, { params: { warehouseId } }).subscribe((s) => {
      this.shipments.set(s);
      this.shipmentId = s[0]?.id ?? '';
      this.load();
    });
  }

  load(): void {
    if (!this.shipmentId) return;
    this.http.get<Doc[]>(`${this.api}/shipments/${this.shipmentId}/documents`).subscribe((d) => this.docs.set(d));
  }

  draft(): void {
    this.error.set(null);
    this.http.post<Doc>(`${this.api}/shipments/${this.shipmentId}/documents`, { kind: this.kind }).subscribe({
      next: () => this.load(),
      error: (e) => this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'),
    });
  }

  review(d: Doc): void {
    this.error.set(null);
    this.http.post(`${this.api}/shipments/${this.shipmentId}/documents/${d.id}/review`, { note: this.note }).subscribe({
      next: () => this.load(),
      error: (e) => this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'),
    });
  }

  private readonly translate = inject(TranslatePipe);

  flagText(f: Flag): string {
    const key = 'xs.doc.flag.' + f.code;
    const text = this.translate.transform(key);
    return text === key ? f.message : text;
  }

  print(): void {
    window.print();
  }
}
