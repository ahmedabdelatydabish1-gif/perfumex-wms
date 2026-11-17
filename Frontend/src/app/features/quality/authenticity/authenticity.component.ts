import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { QualityService, AuthenticityReviewDto } from '../services/quality.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-authenticity',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Fragrance Authenticity & Anti-Counterfeit</h1>
          <p class="text-sm text-gray-500">Certificate verification, micro-engraving evidence inspection, and automated suspicious stock isolation.</p>
        </div>
        <a routerLink="/quality/inspections" mat-stroked-button>Back to QC</a>
      </div>

      <!-- Warning Note (P9-16 Rule) -->
      <div class="bg-white border border-slate-200 p-4 rounded-lg text-xs text-slate-800">
        ℹ <strong>Golden Rule:</strong> Barcode match alone never marks an item as "Verified". A certified Certificate of Origin or Brand Authorization document is strictly enforced.
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Review #</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3">Batch</th>
              <th class="p-3">Documents</th>
              <th class="p-3">Workflow Status</th>
              <th class="p-3">Auto-Quarantine</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (r of reviews(); track r.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ r.reviewNumber }}</td>
                <td class="p-3">{{ r.itemSku }} — {{ r.itemName }}</td>
                <td class="p-3">{{ r.batchNumber || '-' }}</td>
                <td class="p-3">{{ r.documents.length }} attached</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-semibold ' + (r.workflowStatus === 'VerifiedDocuments' ? 'bg-green-100 text-green-800' : 'bg-amber-50 text-amber-800')">
                    {{ r.workflowStatus }}
                  </span>
                </td>
                <td class="p-3">
                  @if (r.autoQuarantined) {
                    <span class="px-2 py-0.5 rounded text-xs bg-red-100 text-red-800 font-bold">LOCKED</span>
                  } @else {
                    <span class="text-gray-400 text-xs">No</span>
                  }
                </td>
                <td class="p-3 text-center">
                  @if (r.workflowStatus !== 'VerifiedDocuments') {
                    <button mat-stroked-button color="warn" (click)="flagSuspicious(r.id)">Flag Suspicious</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No authenticity reviews currently flagged.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class AuthenticityComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);
  readonly reviews = signal<AuthenticityReviewDto[]>([]);

  ngOnInit(): void {
    this.quality.getAuthenticityReviews().subscribe({
      next: (res) => this.reviews.set(res)
    });
  }

  flagSuspicious(id: string): void {
    this.quality.updateAuthenticityStatus({
      reviewId: id,
      newStatus: 'Suspicious',
      decisionReason: 'Atomizer engraving does not match brand specification. Stock automatically quarantined.'
    }).subscribe({
      next: () => {
        this.toast.show('Item marked Suspicious and automatically quarantined. Stock issuance blocked.');
        this.ngOnInit();
      }
    });
  }
}
