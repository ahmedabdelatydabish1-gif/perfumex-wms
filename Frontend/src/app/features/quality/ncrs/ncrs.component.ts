import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { QualityService, NonConformanceReportDto } from '../services/quality.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-ncrs',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-red-700">{{ 'pg.ncrs.1' | t }}</h1>
          <p class="text-sm text-gray-500">Root cause analysis, corrective/preventive action workflows, and closure verification.</p>
        </div>
        <button mat-flat-button color="warn" (click)="openCreateModal()">+ Issue NCR</button>
      </div>

      <div class="table-card">
        <table class="w-full text-left text-sm">
          <thead class="bg-red-50 border-b text-red-900">
            <tr>
              <th class="p-3">NCR #</th>
              <th class="p-3">Title</th>
              <th class="p-3">Severity</th>
              <th class="p-3">SKU</th>
              <th class="p-3">Issued Date</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (ncr of ncrs(); track ncr.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ ncr.ncrNumber }}</td>
                <td class="p-3">{{ ncr.title }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-red-100 text-red-800 font-bold">{{ ncr.severity }}</span></td>
                <td class="p-3">{{ ncr.itemSku || '-' }}</td>
                <td class="p-3 text-xs text-gray-500">{{ ncr.issuedAt | slice:0:10 }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-gray-100 font-semibold">{{ ncr.status }}</span></td>
                <td class="p-3 text-center">
                  @if (ncr.status === 'Open') {
                    <button mat-stroked-button (click)="closeNcr(ncr.id)">Close with Evidence</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No active Non-Conformance Reports.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class NcrsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);
  readonly ncrs = signal<NonConformanceReportDto[]>([]);

  ngOnInit(): void {
    this.quality.getNcrs().subscribe({
      next: (res) => this.ncrs.set(res)
    });
  }

  openCreateModal(): void {
    this.toast.show('Create NCR: Enter title, severity, and root cause analysis.');
  }

  closeNcr(id: string): void {
    this.quality.closeNcr({ ncrId: id, closureEvidence: 'Replacement stock delivered and approved by QC.' }).subscribe({
      next: () => {
        this.toast.show('NCR closed with verification evidence.');
        this.ngOnInit();
      }
    });
  }
}
