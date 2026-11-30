import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface Shipment { id: string; shipmentNumber: string; status: string }

/**
 * Proof of delivery (tasks20 T145, F51): a shipped shipment is marked Delivered only with who received it and a photo or signature,
 * uploaded first and linked to the confirmation. The backend refuses anything less.
 */
@Component({
  selector: 'app-delivery-proof-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, `
    .form { display: grid; gap: 12px; max-width: 520px; }
    .form label { display: grid; gap: 4px; font-size: 13px; }
    .ok { color: #1b6e3a; } .err { color: #b91c1c; }
  `],
  template: `
    <header class="pp-header"><div>
      <div class="pp-eyebrow">{{ 'xs.pod.eyebrow' | t }}</div>
      <h1 class="pp-title">{{ 'xs.pod.title' | t }}</h1>
      <p class="pp-subtitle">{{ 'xs.pod.subtitle' | t }}</p>
    </div></header>
    <div class="form">
      <label>{{ 'xs.pod.shipment' | t }}
        <select [(ngModel)]="shipmentId">
          @for (s of shipments(); track s.id) { <option [value]="s.id">{{ s.shipmentNumber }} · {{ s.status }}</option> }
        </select>
      </label>
      <label>{{ 'xs.pod.receivedBy' | t }}<input [(ngModel)]="receivedBy" /></label>
      <label>{{ 'xs.pod.proof' | t }}<input type="file" accept="image/*,.pdf" capture="environment" (change)="upload($any($event.target).files?.[0])" /></label>
      <label>{{ 'xs.pod.notes' | t }}<textarea rows="2" [(ngModel)]="notes"></textarea></label>
      <button type="button" class="pp-btn" [disabled]="!shipmentId || !receivedBy || !proofId" (click)="confirm()">{{ 'xs.pod.confirm' | t }}</button>
      @if (!shipments().length) { <p>{{ 'xs.pod.none' | t }}</p> }
      @if (message()) { <p [class.ok]="!failed()" [class.err]="failed()">{{ message() }}</p> }
    </div>
  `,
})
export class DeliveryProofPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly context = inject(ActiveContextService);
  private readonly api = environment.apiBaseUrl;
  readonly shipments = signal<Shipment[]>([]);
  readonly message = signal<string | null>(null);
  readonly failed = signal(false);
  shipmentId = ''; receivedBy = ''; notes = ''; proofId: string | null = null;

  ngOnInit(): void {
    const warehouseId = this.context.context().warehouseId;
    if (!warehouseId) return;
    this.http.get<Shipment[]>(`${this.api}/shipments`, { params: { warehouseId, status: 'Shipped' } }).subscribe((s) => {
      this.shipments.set(s);
      this.shipmentId = s[0]?.id ?? '';
    });
  }

  upload(file: File | undefined): void {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', 'ProofOfDelivery');
    this.http.post<{ id: string }>(`${this.api}/documents/upload`, form).subscribe({
      next: (d) => { this.proofId = d.id; },
      error: (e) => { this.failed.set(true); this.message.set(problemOf(e).message ?? problemOf(e).plainError ?? 'Error'); },
    });
  }

  confirm(): void {
    this.http.post(`${this.api}/dispatch/deliveries/confirm`, {
      shipmentId: this.shipmentId, status: 'Delivered', receivedBy: this.receivedBy, proofDocumentId: this.proofId, proofOfDeliveryNotes: this.notes || null,
    }).subscribe({
      next: () => { this.failed.set(false); this.message.set('✓'); this.shipments.update((l) => l.filter((x) => x.id !== this.shipmentId)); },
      error: (e) => { this.failed.set(true); this.message.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'); },
    });
  }
}
