import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ReceivingVarianceDto } from '../services/inbound.service';

interface ScannedLine {
  sku: string;
  qty: number;
  batch?: string;
  expiry?: string;
  serial?: string;
}

@Component({
  selector: 'app-receiving',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'ops.recv.title' | t }}</h1>
          <p class="master-data__hint">{{ 'ops.recv.subtitle' | t }}</p>
        </div>
        <div class="master-data__actions">
          <a routerLink="/inbound/grn" mat-stroked-button>{{ 'ops.recv.grnHistory' | t }}</a>
          <button mat-flat-button color="primary" type="button" disabled>{{ 'ops.recv.postGrn' | t }}</button>
        </div>
      </header>

      <div class="notice notice--info">{{ 'ops.recv.postDisabledHint' | t }}</div>

      <section class="card section-card">
        <h2>{{ 'ops.recv.scannerTitle' | t }}</h2>
        <div class="form-grid">
          <div class="filter-field">
            <label class="field-label" for="recv-sku">{{ 'ops.recv.sku' | t }} *</label>
            <input
              id="recv-sku"
              class="ctl"
              type="text"
              [(ngModel)]="scannedSku"
              (keyup.enter)="onSkuScanned()"
              [placeholder]="'ops.recv.skuPlaceholder' | t"
            />
          </div>
          <div class="filter-field">
            <label class="field-label" for="recv-qty">{{ 'ops.recv.qty' | t }} *</label>
            <input id="recv-qty" class="ctl" type="number" min="0" [(ngModel)]="scannedQty" />
          </div>

          @if (requiresBatch()) {
            <div class="filter-field">
              <label class="field-label" for="recv-batch">{{ 'ops.recv.batch' | t }} *</label>
              <input
                id="recv-batch"
                class="ctl"
                type="text"
                [(ngModel)]="scannedBatch"
                [placeholder]="'ops.recv.batchPlaceholder' | t"
              />
            </div>
            <div class="filter-field">
              <label class="field-label" for="recv-expiry">{{ 'ops.recv.expiry' | t }} *</label>
              <input id="recv-expiry" class="ctl" type="date" [(ngModel)]="scannedExpiry" />
            </div>
          }

          @if (requiresSerial()) {
            <div class="filter-field form-grid__wide">
              <label class="field-label" for="recv-serial">{{ 'ops.recv.serial' | t }} *</label>
              <input
                id="recv-serial"
                class="ctl"
                type="text"
                [(ngModel)]="scannedSerial"
                [placeholder]="'ops.recv.serialPlaceholder' | t"
              />
            </div>
          }
        </div>

        <div class="actions-end">
          <button mat-flat-button color="primary" type="button" (click)="confirmLineScan()">
            {{ 'ops.recv.addLine' | t }}
          </button>
        </div>
      </section>

      @if (variances().length > 0) {
        <section class="notice notice--warning">
          <strong>{{ 'ops.recv.variances' | t }}</strong>
          @for (v of variances(); track v.id) {
            <p>
              {{ v.itemSku }} · {{ 'ops.recv.expected' | t }} {{ v.expectedQuantity }},
              {{ 'ops.recv.received' | t }} {{ v.receivedQuantity }} ({{ v.varianceType }}: {{ v.varianceQuantity }})
              · {{ v.requiresApproval ? ('ops.recv.pendingApproval' | t) : ('ops.recv.withinTolerance' | t) }}
            </p>
          }
        </section>
      }

      <div class="master-data__table-wrap">
        <div class="table-scroll">
          <table class="master-data__table">
            <thead>
              <tr>
                <th>{{ 'ops.col.sku' | t }}</th>
                <th>{{ 'ops.col.batch' | t }}</th>
                <th>{{ 'ops.col.expiry' | t }}</th>
                <th>{{ 'ops.col.serial' | t }}</th>
                <th class="num">{{ 'ops.col.qty' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (l of scannedLines(); track $index) {
                <tr>
                  <td><strong>{{ l.sku }}</strong></td>
                  <td>{{ l.batch || '—' }}</td>
                  <td>{{ l.expiry || '—' }}</td>
                  <td class="cell-mono">{{ l.serial || '—' }}</td>
                  <td class="num"><strong>{{ l.qty }}</strong></td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty-cell">{{ 'ops.recv.emptyLines' | t }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
})
export class ReceivingComponent {
  readonly scannedLines = signal<ScannedLine[]>([]);
  readonly variances = signal<ReceivingVarianceDto[]>([]);

  scannedSku = '';
  scannedQty = 0;
  scannedBatch = '';
  scannedExpiry = '';
  scannedSerial = '';
  readonly requiresBatch = signal(true);
  readonly requiresSerial = signal(false);

  onSkuScanned(): void {
    this.requiresBatch.set(true);
  }

  confirmLineScan(): void {
    if (!this.scannedSku.trim() || this.scannedQty <= 0) return;
    this.scannedLines.update((arr) => [
      ...arr,
      {
        sku: this.scannedSku.trim(),
        qty: this.scannedQty,
        batch: this.scannedBatch || undefined,
        expiry: this.scannedExpiry || undefined,
        serial: this.scannedSerial || undefined,
      },
    ]);
    this.scannedSku = '';
    this.scannedBatch = '';
    this.scannedSerial = '';
  }
}
