import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PlatformService } from './platform.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-global-search',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 class="page-title">{{ 'pg.global-search.1' | t }}</h1>
        <p class="page-subtitle">Search instantly across SKUs, items, batches, locations, serials, and transactions in Arabic and English.</p>
      </div>

      <div class="relative">
        <input
          type="text"
          [(ngModel)]="searchTerm"
          (input)="onSearch()"
          placeholder="Type SKU, batch, location barcode, order number..."
          class="w-full text-lg border-2 border-slate-200 rounded-lg p-4 pl-12 shadow-sm focus:border-slate-600 focus:outline-none"
        />
        <span class="absolute left-4 top-4 text-slate-500 text-xl">🔍</span>
      </div>

      <div *ngIf="results.length > 0" class="bg-white rounded-lg shadow border divide-y">
        <div *ngFor="let r of results" class="p-4 hover:bg-gray-50 flex justify-between items-center">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded text-xs font-bold uppercase bg-gray-100 text-gray-700">{{ r.entityType }}</span>
              <span class="font-bold text-gray-800">{{ r.title }}</span>
            </div>
            <div class="text-sm text-gray-500 mt-1">{{ r.subtitle }}</div>
          </div>
          <a [href]="r.url" class="px-3 py-1.5 bg-white text-slate-600 rounded text-sm font-medium hover:bg-slate-50">View Details →</a>
        </div>
      </div>
    </div>
  `
})
export class GlobalSearchComponent {
  private platformService = inject(PlatformService);
  searchTerm = '';
  results: any[] = [];

  onSearch() {
    if (this.searchTerm.length < 2) {
      this.results = [];
      return;
    }
    this.platformService.globalSearch(this.searchTerm).subscribe({
      next: data => this.results = data
    });
  }
}
