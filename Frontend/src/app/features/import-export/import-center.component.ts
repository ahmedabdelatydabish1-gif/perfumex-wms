import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ImportExportService } from './import-export.service';

@Component({
  selector: 'app-import-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 class="text-2xl font-bold text-gray-800">Bulk Data Import & Template Center</h1>
        <p class="text-sm text-gray-500">Fast, validated import wizard with duplicate checks, preview, and Excel/CSV template generator.</p>
      </div>

      <!-- Step 1: Select Entity -->
      <div class="bg-white p-6 rounded-lg shadow border space-y-4">
        <h2 class="text-lg font-bold text-gray-800">1. Select Entity & Download Template</h2>
        <div class="flex gap-4 items-center">
          <select [(ngModel)]="selectedEntity" class="border rounded p-2 text-sm w-64">
            <option value="Items">Items & SKUs</option>
            <option value="Locations">Warehouse Locations</option>
            <option value="Suppliers">Suppliers</option>
            <option value="Customers">Customers</option>
            <option value="Brands">Brands</option>
            <option value="Barcodes">Barcodes</option>
          </select>
          <button (click)="downloadTemplate()" class="px-4 py-2 bg-indigo-600 text-white rounded font-medium hover:bg-indigo-700 text-sm">
            📥 Download Sample Template (CSV)
          </button>
        </div>
      </div>

      <!-- Step 2: Upload File -->
      <div class="bg-white p-6 rounded-lg shadow border space-y-4">
        <h2 class="text-lg font-bold text-gray-800">2. Upload & Validate File</h2>
        <div class="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:bg-gray-50 cursor-pointer">
          <div class="text-3xl text-gray-400">📄</div>
          <div class="mt-2 font-medium text-gray-700">Click to select CSV/Excel file or drag and drop</div>
          <p class="text-xs text-gray-400 mt-1">Supports UTF-8 CSV, XLSX up to 50,000 rows</p>
        </div>
      </div>
    </div>
  `
})
export class ImportCenterComponent {
  private service = inject(ImportExportService);
  selectedEntity = 'Items';

  downloadTemplate() {
    this.service.downloadTemplate(this.selectedEntity).subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.selectedEntity}_Template.csv`;
      a.click();
    });
  }
}
