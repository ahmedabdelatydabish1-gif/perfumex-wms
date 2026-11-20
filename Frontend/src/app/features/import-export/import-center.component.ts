import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ImportExportService } from './import-export.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

@Component({
  selector: 'app-import-center',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .imp-card {
      background: var(--color-surface, #131920);
      border: 1px solid rgba(201, 169, 97, 0.22);
      border-radius: var(--radius-lg, 16px);
      padding: 24px;
      margin-bottom: 20px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
    }
    .imp-dropzone {
      border: 2px dashed rgba(201, 169, 97, 0.35);
      border-radius: 14px;
      padding: 40px 24px;
      text-align: center;
      background: rgba(201, 169, 97, 0.03);
      cursor: pointer;
      transition: all 180ms ease;
    }
    .imp-dropzone:hover {
      border-color: var(--color-accent, #c9a961);
      background: rgba(201, 169, 97, 0.08);
      transform: translateY(-2px);
    }
    .imp-select {
      background: #0b0f14;
      border: 1px solid rgba(201, 169, 97, 0.3);
      color: #f0ece1;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
    }
    .imp-select option {
      background: #131920;
      color: #f0ece1;
    }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Enterprise Data Management</div>
        <h1 class="pp-title">{{ 'pg.import-center.1' | t }}</h1>
        <p class="pp-sub">Fast, validated import wizard with duplicate checks, preview, and Excel/CSV template generator.</p>
      </div>
    </header>

    <div class="imp-card">
      <h2 style="font-size: 16px; font-weight: 700; color: #dfc282; margin: 0 0 16px;">1. Select Entity & Download Master Template</h2>
      <div style="display: flex; gap: 14px; align-items: center; flex-wrap: wrap;">
        <select [(ngModel)]="selectedEntity" class="imp-select">
          <option value="Items">Items & SKUs</option>
          <option value="Locations">Warehouse Locations</option>
          <option value="Suppliers">Suppliers</option>
          <option value="Customers">Customers</option>
          <option value="Brands">Brands</option>
          <option value="Barcodes">Barcodes</option>
        </select>
        <button (click)="downloadTemplate()" class="pp-btn pp-btn-primary" style="display: inline-flex; align-items: center; gap: 8px;">
          <span>📥</span> Download Sample Template (CSV)
        </button>
      </div>
    </div>

    <div class="imp-card">
      <h2 style="font-size: 16px; font-weight: 700; color: #dfc282; margin: 0 0 16px;">2. Upload & Validate File</h2>
      <div class="imp-dropzone">
        <div style="font-size: 42px; margin-bottom: 8px; filter: drop-shadow(0 2px 8px rgba(201, 169, 97, 0.3));">📄</div>
        <div style="font-size: 15px; font-weight: 600; color: #f0ece1;">Click to select CSV/Excel file or drag and drop</div>
        <p style="font-size: 12px; color: #959ba2; margin: 6px 0 0;">Supports UTF-8 CSV, XLSX up to 50,000 rows with automated schema validation</p>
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
