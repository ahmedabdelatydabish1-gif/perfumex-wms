import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, BrandBatchRule, BatchParseResult } from '../services/inventory.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-brand-batch-rules',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Brand Batch Rules & Parser</h1>
          <p class="text-sm text-gray-500">Configure regex extraction patterns for perfume brands. Rules require review before use.</p>
        </div>
        <a routerLink="/inventory/batches" mat-stroked-button>Back to Batches</a>
      </div>

      <!-- Live Parser Test Tool (P7-21) -->
      <div class="bg-white border border-slate-200 p-4 rounded-lg space-y-3">
        <h2 class="text-sm font-bold text-slate-900 uppercase">Test Batch Code Parser (Requires User Confirmation)</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input type="text" [(ngModel)]="testCode" placeholder="Enter batch code (e.g. 3B01, 22M101)..." class="border rounded px-3 py-2 text-sm bg-white" />
          <button mat-flat-button color="primary" (click)="testParser()">Parse Code</button>
        </div>
        @if (parseResult(); as r) {
          <div [class]="'p-3 rounded text-sm ' + (r.success ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900')">
            <div class="font-bold">{{ r.message }}</div>
            @if (r.success) {
              <div class="text-xs mt-1">
                Extracted Mfg Date: <strong>{{ r.extractedMfgDate ? (r.extractedMfgDate | slice:0:10) : 'N/A' }}</strong> |
                Expiry Date: <strong>{{ r.extractedExpiryDate ? (r.extractedExpiryDate | slice:0:10) : 'N/A' }}</strong>
                <span class="block text-amber-700 font-semibold mt-1">⚠ User Confirmation Required: Dates must be verified before saving.</span>
              </div>
            }
          </div>
        }
      </div>

      <!-- Rules List -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Brand</th>
              <th class="p-3">Pattern (Regex)</th>
              <th class="p-3">Format</th>
              <th class="p-3">Version</th>
              <th class="p-3">Review Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (rule of rules(); track rule.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ rule.brandName }}</td>
                <td class="p-3 font-mono text-xs bg-gray-50">{{ rule.pattern }}</td>
                <td class="p-3">{{ rule.format }}</td>
                <td class="p-3">{{ rule.version }}</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-medium ' + (rule.reviewStatus === 'Approved' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800')">
                    {{ rule.reviewStatus }}
                  </span>
                </td>
                <td class="p-3 text-center">
                  @if (rule.reviewStatus === 'Draft') {
                    <button mat-stroked-button color="primary" (click)="approveRule(rule.id)">Approve</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class BrandBatchRulesComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  readonly rules = signal<BrandBatchRule[]>([]);
  readonly parseResult = signal<BatchParseResult | null>(null);

  testCode = '';

  ngOnInit(): void {
    this.loadRules();
  }

  loadRules(): void {
    this.inventory.getBrandRules().subscribe({
      next: (res) => this.rules.set(res)
    });
  }

  testParser(): void {
    if (!this.testCode) return;
    const brandId = this.rules()[0]?.brandId;
    if (!brandId) return;
    this.inventory.parseBatchCode(brandId, this.testCode).subscribe({
      next: (res) => this.parseResult.set(res)
    });
  }

  approveRule(id: string): void {
    this.inventory.reviewBrandRule(id, true, 'Approved by Quality Manager').subscribe({
      next: () => this.loadRules()
    });
  }
}
