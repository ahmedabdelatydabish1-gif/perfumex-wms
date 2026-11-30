import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AiStatusLabelComponent } from '../ai/ai-status-label.component';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface Exchange { messageId: string; mode: string; direction: string; documentType: string; reference: string; payload: string; status: string }

/**
 * ERP exchange (tasks20 T153, F72), Simulated: no ERP is connected. Outbound documents are built from real WMS records and logged;
 * an inbound order is logged as Pending for a person.
 */
@Component({
  selector: 'app-erp-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, AiStatusLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, `
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; margin: 10px 0; }
    .row label { display: grid; gap: 4px; font-size: 13px; }
    pre { white-space: pre-wrap; word-break: break-word; font-size: 12px; background: var(--color-surface); border: 1px solid var(--color-border); padding: 10px; border-radius: var(--radius-md); max-height: 320px; overflow: auto; direction: ltr; }
    .err { color: #b91c1c; }
    .head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  `],
  template: `
    <header class="pp-header"><div>
      <div class="pp-eyebrow">{{ 'xs.erp.eyebrow' | t }}</div>
      <div class="head"><h1 class="pp-title">{{ 'xs.erp.title' | t }}</h1><app-ai-status-label status="Simulated" /></div>
      <p class="pp-subtitle">{{ 'xs.erp.subtitle' | t }}</p>
    </div></header>
    <div class="row">
      <button type="button" class="pp-btn" (click)="stock()">{{ 'xs.erp.stock' | t }}</button>
    </div>
    <div class="row">
      <label>{{ 'xs.erp.grnId' | t }}<input [(ngModel)]="grnId" /></label>
      <button type="button" class="pp-btn" [disabled]="!grnId" (click)="send('goods-receipts/' + grnId)">{{ 'xs.erp.grn' | t }}</button>
      <label>{{ 'xs.erp.shipmentId' | t }}<input [(ngModel)]="shipmentId" /></label>
      <button type="button" class="pp-btn" [disabled]="!shipmentId" (click)="send('shipments/' + shipmentId)">{{ 'xs.erp.shipment' | t }}</button>
    </div>
    <div class="row">
      <label>{{ 'xs.erp.orderType' | t }}<select [(ngModel)]="orderType"><option value="SalesOrder">SalesOrder</option><option value="PurchaseOrder">PurchaseOrder</option></select></label>
      <label>{{ 'xs.erp.reference' | t }}<input [(ngModel)]="reference" /></label>
      <label>{{ 'xs.erp.payload' | t }}<input [(ngModel)]="payload" placeholder='{"lines":[...]}' /></label>
      <button type="button" class="pp-btn" [disabled]="!reference || !payload" (click)="importOrder()">{{ 'xs.erp.import' | t }}</button>
    </div>
    @if (error()) { <p class="err">{{ error() }}</p> }
    @if (last(); as x) {
      <p>{{ x.direction }} · {{ x.documentType }} · {{ x.reference }} · {{ x.status }}</p>
      <pre>{{ x.payload }}</pre>
    }
  `,
})
export class ErpPage {
  private readonly http = inject(HttpClient);
  private readonly context = inject(ActiveContextService);
  private readonly base = `${environment.apiBaseUrl}/erp`;
  readonly last = signal<Exchange | null>(null);
  readonly error = signal<string | null>(null);
  grnId = ''; shipmentId = ''; orderType = 'SalesOrder'; reference = ''; payload = '';

  stock(): void {
    const wh = this.context.context().warehouseId;
    if (wh) this.send(`stock-levels/${wh}`);
  }

  send(path: string): void {
    this.error.set(null);
    this.http.post<Exchange>(`${this.base}/${path}`, {}).subscribe({
      next: (x) => this.last.set(x),
      error: (e) => this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'),
    });
  }

  importOrder(): void {
    this.error.set(null);
    this.http.post<Exchange>(`${this.base}/orders`, { orderType: this.orderType, externalReference: this.reference, payload: this.payload }).subscribe({
      next: (x) => this.last.set(x),
      error: (e) => this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'),
    });
  }
}
