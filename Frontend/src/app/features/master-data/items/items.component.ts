import { ChangeDetectionStrategy, Component, ElementRef, inject, OnInit, signal, computed, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MasterDataApi, ItemDto, ItemStatusHistoryDto, ItemCategoryDto, BrandDto, ManufacturerDto, UomDto, ProductTypeDto, TrackingMethodDto } from '../master-data.api';
import { translateText, TranslatePipe } from '../../../core/i18n/translate.pipe';
import { LanguageService } from '../../../core/i18n/language.service';
import { ImportExportService } from '../../import-export/import-export.service';
import { BarcodeInputComponent } from '../../../shared/forms/barcode-input.component';
import { CameraScannerComponent } from '../../../shared/forms/camera-scanner.component';
import { ItemPackagingTabComponent } from '../packaging/item-packaging-tab.component';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';

export interface ImportPreview {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: { rowNumber: number; column: string; message: string; fixHint: string }[];
}

/** Reads a CSV file (quoted fields and line breaks inside quotes allowed). The first line is the header. */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  const filled = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (filled.length === 0) return [];
  const keys = filled[0].map((h) => h.trim());
  return filled.slice(1).map((r) => Object.fromEntries(keys.map((k, idx) => [k, (r[idx] ?? '').trim()])));
}

/** A code scanned on the new-item scan tab and what the catalog said about it. */
export interface ScannedEntry {
  code: string;
  status: 'checking' | 'found' | 'missing' | 'error';
  item: ItemDto | null;
}

@Component({
  selector: 'app-items',
  imports: [ConfirmDialogComponent, BarcodeInputComponent, CameraScannerComponent,
    ReactiveFormsModule,
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTabsModule,
    TranslatePipe,
    ItemPackagingTabComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <input #importFile type="file" accept=".csv,text/csv" hidden (change)="onImportFile($event)" />
      <header class="master-data__header">
        <div>
          <h1>{{ 'nav.items' | t }}</h1>
          <p class="master-data__hint">Manage master catalog items, fragrance attributes, inventory tracking and packaging.</p>
        </div>
        <div class="master-data__actions">
          <button mat-stroked-button type="button" (click)="exportCsv()">
            📥 Export CSV
          </button>
          <button mat-stroked-button type="button" (click)="triggerImport()">
            📤 {{ 'items.import.button' | t }}
          </button>
          <button mat-flat-button color="primary" type="button" (click)="startCreate()">
            + New Item
          </button>
        </div>
      </header>

      <!-- Filters & Search (P3-23 & P3-24) -->
      <div class="master-data__filters">
        <mat-form-field appearance="outline" class="master-data__search">
          <mat-label>Search SKU, name, brand, barcode</mat-label>
          <input matInput (input)="onSearch($any($event.target).value)" placeholder="e.g. DIOR-SAUV, Sauvage, 334890..." />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Status</mat-label>
          <mat-select (selectionChange)="filterStatus.set($event.value); load()">
            <mat-option value="">All Statuses</mat-option>
            <mat-option value="Active">Active</mat-option>
            <mat-option value="Inactive">Inactive</mat-option>
            <mat-option value="Draft">Draft</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label> {{ 'items.wiz.productType' | t }}</mat-label>
          <mat-select (selectionChange)="filterProductType.set($event.value); load()">
            <mat-option value="">All Types</mat-option>
            <mat-option value="Perfume">Perfume</mat-option>
            <mat-option value="FragranceOil">Fragrance Oil</mat-option>
            <mat-option value="Cosmetics"> {{ 'items.wiz.pt.cosmetics' | t }}</mat-option>
            <mat-option value="Packaging">Packaging</mat-option>
            <mat-option value="GiftSet">Gift Set</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      <!-- Bulk Actions Bar (P3-24) -->
      @if (selectedIds().size > 0) {
        <div class="master-data__bulk-bar ui-s-831963a1">
          <span><strong>{{ selectedIds().size }}</strong> items selected</span>
          <button mat-stroked-button (click)="bulkStatus('Active')">Set Active</button>
          <button mat-stroked-button color="warn" (click)="bulkStatus('Inactive')">Set Inactive</button>
          <button mat-button (click)="clearSelection()">Deselect all</button>
        </div>
      }

      <!-- Import preview: nothing is created until the user confirms -->
      @if (importPreview(); as preview) {
        <div class="master-data__bulk-bar">
          <strong>{{ 'items.import.title' | t }}</strong>
          <span>{{ importFileName }}</span>
          <span>{{ 'items.import.rows' | t }}: {{ preview.totalRows }}</span>
          <span>{{ 'items.import.valid' | t }}: {{ preview.validRows }}</span>
          <span>{{ 'items.import.invalid' | t }}: {{ preview.invalidRows }}</span>
          <button mat-flat-button color="primary" type="button" [disabled]="preview.validRows === 0" (click)="commitImport()">{{ 'items.import.confirm' | t }}</button>
          <button mat-button type="button" (click)="cancelImport()">{{ 'items.wiz.cancel' | t }}</button>
        </div>
        @if (preview.errors.length > 0) {
          <ul class="master-data__hint">
            @for (e of preview.errors.slice(0, 20); track $index) {
              <li>{{ 'items.import.errors' | t }} · {{ e.rowNumber }} · {{ e.column }}: {{ e.message }}</li>
            }
          </ul>
        }
      }

      <!-- Items List Data Grid (P3-24) -->
      @if (!isFormOpen()) {
        @if (loading()) {
          <p class="master-data__hint">Loading items catalog…</p>
        } @else if (rows().length === 0) {
          <p class="master-data__hint">No items found matching the selected criteria.</p>
        } @else {
          <div class="master-data__table-wrap">
            <table class="master-data__table">
              <thead>
                <tr>
                  <th class="ui-s-93de2d4b">
                    <mat-checkbox [checked]="isAllSelected()" [indeterminate]="isPartiallySelected()" (change)="toggleSelectAll($event.checked)"></mat-checkbox>
                  </th>
                  <th>SKU / Barcode</th>
                  <th>Name (EN / AR)</th>
                  <th>Category & Brand</th>
                  <th>Type & Tracking</th>
                  <th>Size / Conc.</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (item of rows(); track item.id) {
                  <tr [class.master-data__inactive]="item.status === 'Inactive'">
                    <td>
                      <mat-checkbox [checked]="selectedIds().has(item.id)" (change)="toggleSelect(item.id, $event.checked)"></mat-checkbox>
                    </td>
                    <td>
                      <strong>{{ item.sku }}</strong>
                      @if (item.barcode) {
                        <div class="ui-s-efd0e5e6">🏷️ {{ item.barcode }}</div>
                      }
                    </td>
                    <td>
                      <div>{{ item.nameEn }}</div>
                      @if (item.nameAr) {
                        <div class="ui-s-58aa1b8a" dir="rtl">{{ item.nameAr }}</div>
                      }
                    </td>
                    <td>
                      <div>{{ item.categoryName || '—' }}</div>
                      <div class="ui-s-efa9f1f9">{{ item.brandName || '—' }}</div>
                    </td>
                    <td>
                      <div>{{ item.productTypeName || 'Standard' }}</div>
                      <div class="ui-s-efd0e5e6">{{ item.trackingMethodName || 'Base' }}</div>
                    </td>
                    <td>
                      {{ item.size || '—' }}
                      @if (item.concentration) {
                        <span class="ui-s-efd0e5e6">({{ item.concentration }})</span>
                      }
                    </td>
                    <td>
                      <span class="badge ui-s-b6def6e8" [style.background]="item.status === 'Active' ? '#dcfce7' : '#fee2e2'" [style.color]="item.status === 'Active' ? '#166534' : '#991b1b'">
                        {{ item.status }}
                      </span>
                    </td>
                    <td>
                      <div class="ui-s-e5e86cb2">
                        <button mat-button color="primary" (click)="openPreview(item)">Preview</button>
                        <button mat-button (click)="startEdit(item)">Edit</button>
                        <button mat-button color="warn" (click)="deactivate(item)">Deactivate</button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }

      <!-- Preview Summary Card Modal/Drawer (P3-28) -->
      @if (previewItem(); as item) {
        <div class="preview-modal ui-s-10a62243">
          <div class="ui-s-9e02a1da">
            <h3 class="ui-s-1386d503">Item Summary Preview</h3>
            <button mat-button (click)="previewItem.set(null)">✕ Close</button>
          </div>
          <div class="item-summary-card ui-s-55173e0c">
            <div class="ui-s-3e5d6308">
              {{ item.nameEn }}
              @if (item.nameAr) { <span class="ui-s-f247895e">({{ item.nameAr }})</span> }
            </div>
            <div class="ui-s-85a182a0">
              <strong>SKU:</strong> {{ item.sku }} · 
              <strong> {{ 'items.wiz.category' | t }}</strong> {{ item.categoryName || 'Finished Products' }} · 
              <strong> {{ 'items.wiz.brand' | t }}</strong> {{ item.brandName || '—' }} · 
              <strong> {{ 'items.wiz.variant' | t }}</strong> {{ item.size || 'Standard' }} {{ item.concentration ? '(' + item.concentration + ')' : '' }} · 
              <strong> {{ 'items.wiz.trackingLbl' | t }}</strong> {{ item.trackingMethodName || 'Batch + Expiry' }} · 
              <strong> {{ 'items.wiz.baseUomLbl' | t }}</strong> {{ item.baseUomCode || 'Piece' }} · 
              <strong>Status:</strong> {{ item.status }}
            </div>
            @if (item.barcode) {
              <div class="ui-s-d1f2f617">
                <strong>Barcode:</strong> <code>{{ item.barcode }}</code>
              </div>
            }
          </div>
        </div>
      }

      <!-- Form: Wizard (Create) or Tabs (Edit) (P3-25, P3-26, P3-27) -->
      @if (isFormOpen()) {
        <div class="master-data__form ui-s-6dfb6fb2">
          <div class="ui-s-cc5279e3">
            <h2 class="ui-s-1386d503">{{ editingId() ? ('items.wiz.editTitle' | t) + ': ' + form.value.sku : ('items.wiz.title' | t) }}</h2>
            <button mat-button type="button" (click)="cancelForm()">✕ {{ 'items.wiz.close' | t }}</button>
          </div>

          <!-- Stepper Navigation for Wizard (P3-25) -->
          @if (!editingId()) {
            <nav class="master-data__steps ui-s-5e1b1d3a">
              <button mat-button type="button" [class.active-step]="activeStep() === -1" (click)="activeStep.set(-1)" [style.font-weight]="activeStep() === -1 ? 'bold' : 'normal'" [style.color]="activeStep() === -1 ? 'var(--color-brand)' : 'var(--color-muted)'">
                📷 مسح QR / باركود
              </button>
              @for (step of wizardSteps; track step; let i = $index) {
                <button mat-button type="button" [class.active-step]="activeStep() === i" (click)="activeStep.set(i)" [style.font-weight]="activeStep() === i ? 'bold' : 'normal'" [style.color]="activeStep() === i ? 'var(--color-brand)' : 'var(--color-muted)'">
                  {{ 'items.wiz.step' | t }} {{ i + 1 }}: {{ step | t }}
                </button>
              }
            </nav>
          } @else {
            <!-- Tabbed navigation for Edit (P3-27) -->
            <nav class="master-data__steps ui-s-5e1b1d3a">
              <button mat-button type="button" (click)="activeStep.set(0)" [style.font-weight]="activeStep() === 0 ? 'bold' : 'normal'">Basic Info</button>
              <button mat-button type="button" (click)="activeStep.set(1)" [style.font-weight]="activeStep() === 1 ? 'bold' : 'normal'"> {{ 'items.wiz.s2' | t }}</button>
              <button mat-button type="button" (click)="activeStep.set(2)" [style.font-weight]="activeStep() === 2 ? 'bold' : 'normal'">Inventory & Packaging</button>
              <button mat-button type="button" (click)="activeStep.set(3)" [style.font-weight]="activeStep() === 3 ? 'bold' : 'normal'"> {{ 'items.wiz.s4' | t }}</button>
              <button mat-button type="button" (click)="activeStep.set(4)" [style.font-weight]="activeStep() === 4 ? 'bold' : 'normal'">Review & Preview</button>
              <button mat-button type="button" (click)="activeStep.set(5); loadHistory()" [style.font-weight]="activeStep() === 5 ? 'bold' : 'normal'">Status & History</button>
              <button mat-button type="button" (click)="activeStep.set(6); loadVariants()">Variants</button>
              <button mat-button type="button" (click)="activeStep.set(7); loadFragrance()">Fragrance</button>
              <button mat-button type="button" (click)="activeStep.set(8); loadCosmetics()"> {{ 'items.wiz.pt.cosmetics' | t }}</button>
            </nav>
          }

          <form [formGroup]="form" (ngSubmit)="save()">
            <!-- Scan tab: first tab of a new item. Scanned codes stay listed here until the user picks one. -->
            @if (activeStep() === -1 && !editingId()) {
              <div class="scan-tab" (keydown.enter)="$event.preventDefault()">
                <div class="scan-tab__intro">
                  <h3>امسح QR أو الباركود</h3>
                  <p>امسح بالكاميرا أو بالماسح اليدوي. كل كود بيظهر في القائمة تحت. اختار المنتج عشان تتعبّى بياناته، أو ابدأ صنف جديد بالكود ده.</p>
                </div>
                <div class="scan-tab__inputs">
                  <app-camera-scanner (scanned)="onWizardScan($event)" />
                  <app-barcode-input
                    [label]="'items.wiz.scanLabel' | t"
                    [hint]="'items.wiz.scanHint' | t"
                    [placeholder]="'items.wiz.scanPh' | t"
                    (scanned)="onWizardScan($event.code)" />
                </div>
                <div class="scan-tab__list-head">
                  <h4>المنتجات اللي اتسكانت ({{ scannedEntries().length }})</h4>
                  @if (scannedEntries().length) {
                    <button mat-button type="button" (click)="scannedEntries.set([])">مسح القائمة</button>
                  }
                </div>
                @if (!scannedEntries().length) {
                  <p class="scan-tab__empty">لسه ما اتسكانش حاجة. أول كود هتسكانه هيظهر هنا.</p>
                } @else {
                  <ul class="scan-tab__list">
                    @for (entry of scannedEntries(); track entry.code) {
                      <li class="scan-tab__row">
                        <div class="scan-tab__info">
                          <code>{{ entry.code }}</code>
                          @if (entry.status === 'checking') {
                            <span class="scan-tab__badge">بيتم البحث…</span>
                          } @else if (entry.status === 'found') {
                            <strong>{{ entry.item?.nameAr || entry.item?.nameEn }}</strong>
                            <span class="scan-tab__muted">{{ entry.item?.sku }}</span>
                            <span class="scan-tab__badge scan-tab__badge--ok">موجود في الكتالوج</span>
                          } @else if (entry.status === 'missing') {
                            <span class="scan-tab__badge scan-tab__badge--new">كود جديد</span>
                          } @else {
                            <span class="scan-tab__badge scan-tab__badge--err">تعذر البحث، جرّب تاني</span>
                          }
                        </div>
                        <button
                          mat-stroked-button
                          type="button"
                          [disabled]="entry.status === 'checking' || entry.status === 'error'"
                          (click)="useScannedEntry(entry)">
                          {{ entry.status === 'found' ? 'تعبئة البيانات' : 'صنف جديد بالكود ده' }}
                        </button>
                      </li>
                    }
                  </ul>
                }
              </div>
            }

            <!-- Step 1: Basic Information -->
            @if (activeStep() === 0) {
              <div class="form-grid ui-s-c5ffe379">
                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.sku' | t }}</mat-label>
                  <input class="ui-s-5f7abeb8" matInput formControlName="sku" [readonly]="!!editingId()" [placeholder]="'items.wiz.ph.sku' | t" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.nameEn' | t }}</mat-label>
                  <input matInput formControlName="nameEn" [placeholder]="'items.wiz.ph.nameEn' | t" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.nameAr' | t }}</mat-label>
                  <input matInput formControlName="nameAr" placeholder="سوفاج ماء عطر" dir="rtl" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.categoryId' | t }}</mat-label>
                  <mat-select formControlName="categoryId">
                    @for (cat of categories(); track cat.id) {
                      <mat-option [value]="cat.id">{{ cat.nameAr || cat.name }} ({{ cat.code }})</mat-option>
                    }
                    @if (form.value.categoryId && !isKnownCategory(form.value.categoryId)) {
                      <mat-option [value]="form.value.categoryId">{{ form.value.categoryId }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.brandId' | t }}</mat-label>
                  <mat-select formControlName="brandId">
                    <mat-option [value]="null">-- {{ 'items.wiz.noBrand' | t }} --</mat-option>
                    @for (b of brands(); track b.id) {
                      <mat-option [value]="b.id">{{ b.nameAr || b.name }} ({{ b.code }})</mat-option>
                    }
                    @if (form.value.brandId && !isKnownBrand(form.value.brandId)) {
                      <mat-option [value]="form.value.brandId">{{ form.value.brandId }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.manufacturerId' | t }}</mat-label>
                  <mat-select formControlName="manufacturerId">
                    <mat-option [value]="null">-- {{ 'items.wiz.noManufacturer' | t }} --</mat-option>
                    @for (m of manufacturers(); track m.id) {
                      <mat-option [value]="m.id">{{ m.nameAr || m.name }} ({{ m.code }})</mat-option>
                    }
                    @if (form.value.manufacturerId && !isKnownManufacturer(form.value.manufacturerId)) {
                      <mat-option [value]="form.value.manufacturerId">{{ form.value.manufacturerId }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.productType' | t }}</mat-label>
                  <mat-select formControlName="productType">
                    <mat-option value="Perfume"> {{ 'items.wiz.pt.perfume' | t }}</mat-option>
                    <mat-option value="FragranceOil"> {{ 'items.wiz.pt.oil' | t }}</mat-option>
                    <mat-option value="Cosmetics"> {{ 'items.wiz.pt.cosmetics' | t }}</mat-option>
                    <mat-option value="Packaging"> {{ 'items.wiz.pt.packaging' | t }}</mat-option>
                    <mat-option value="GiftSet"> {{ 'items.wiz.pt.giftset' | t }}</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>
            }

            <!-- Step 2: Product Details & Conditional Attributes (P3-26) -->
            @if (activeStep() === 1) {
              <div class="form-grid ui-s-c5ffe379">
                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.size' | t }}</mat-label>
                  <mat-select formControlName="size">
                    @for (s of sizeOptions; track s) {
                      <mat-option [value]="s">{{ s }}</mat-option>
                    }
                    @if (form.value.size && !sizeOptions.includes(form.value.size)) {
                      <mat-option [value]="form.value.size">{{ form.value.size }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.concentration' | t }}</mat-label>
                  <mat-select formControlName="concentration">
                    @for (c of concentrationOptions; track c.value) {
                      <mat-option [value]="c.value">{{ c.labelAr }}</mat-option>
                    }
                    @if (form.value.concentration && !isKnownConcentration(form.value.concentration)) {
                      <mat-option [value]="form.value.concentration">{{ form.value.concentration }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field class="ui-s-b4526548" appearance="outline">
                  <mat-label> {{ 'items.wiz.description' | t }}</mat-label>
                  <textarea matInput formControlName="description" rows="2" [placeholder]="'items.wiz.ph.description' | t"></textarea>
                </mat-form-field>

                <!-- Conditional Perfume Fields (P3-26) -->
                @if (form.value.productType === 'Perfume' || form.value.productType === 'FragranceOil') {
                  <div class="ui-s-f46f3636">
                    <h4 class="ui-s-596a0b4e"> {{ 'items.wiz.fragHead' | t }}</h4>
                    <div class="ui-s-e467e11a">
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.fragFamily' | t }}</mat-label>
                        <input matInput formControlName="fragranceFamily" [placeholder]="'items.wiz.ph.fragFamily' | t" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.topNotes' | t }}</mat-label>
                        <input matInput formControlName="topNotes" [placeholder]="'items.wiz.ph.topNotes' | t" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.midNotes' | t }}</mat-label>
                        <input matInput formControlName="middleNotes" [placeholder]="'items.wiz.ph.midNotes' | t" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.baseNotes' | t }}</mat-label>
                        <input matInput formControlName="baseNotes" [placeholder]="'items.wiz.ph.baseNotes' | t" />
                      </mat-form-field>
                    </div>
                  </div>
                }

                <!-- Conditional Cosmetics Fields (P3-26) -->
                @if (form.value.productType === 'Cosmetics') {
                  <div class="ui-s-5e4e1d85">
                    <h4 class="ui-s-b791af6a"> {{ 'items.wiz.cosHead' | t }}</h4>
                    <div class="ui-s-e467e11a">
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.ingredients' | t }}</mat-label>
                        <input matInput formControlName="ingredients" [placeholder]="'items.wiz.ph.ingredients' | t" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.skinType' | t }}</mat-label>
                        <input matInput formControlName="skinType" [placeholder]="'items.wiz.ph.skinType' | t" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.shade' | t }}</mat-label>
                        <input matInput formControlName="shade" [placeholder]="'items.wiz.ph.shade' | t" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label> {{ 'items.wiz.pao' | t }}</mat-label>
                        <input matInput type="number" formControlName="paoMonths" placeholder="12" />
                      </mat-form-field>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- Step 3: Inventory Settings (P3-25 & P3-26) -->
            @if (activeStep() === 2) {
              <div class="form-grid ui-s-c5ffe379">
                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.baseUom' | t }}</mat-label>
                  <mat-select formControlName="baseUomId">
                    @for (u of uoms(); track u.id) {
                      <mat-option [value]="u.id">{{ u.nameAr || u.name }} ({{ u.code }})</mat-option>
                    }
                    @if (form.value.baseUomId && !isKnownUom(form.value.baseUomId)) {
                      <mat-option [value]="form.value.baseUomId">{{ form.value.baseUomId }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.tracking' | t }}</mat-label>
                  <mat-select formControlName="trackingMethod">
                    <mat-option value="BatchExpiry"> {{ 'items.wiz.tr.batch' | t }}</mat-option>
                    <mat-option value="Serial"> {{ 'items.wiz.tr.serial' | t }}</mat-option>
                    <mat-option value="None"> {{ 'items.wiz.tr.none' | t }}</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.barcode' | t }}</mat-label>
                  <input matInput formControlName="barcode" [placeholder]="'items.wiz.ph.barcode' | t" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.weight' | t }}</mat-label>
                  <input matInput type="number" step="0.01" formControlName="weightKg" placeholder="0.35" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>{{ 'items.wiz.dimLength' | t }}</mat-label>
                  <input matInput type="number" step="0.1" formControlName="lengthCm" [placeholder]="'items.wiz.ph.dimL' | t" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>{{ 'items.wiz.dimWidth' | t }}</mat-label>
                  <input matInput type="number" step="0.1" formControlName="widthCm" [placeholder]="'items.wiz.ph.dimW' | t" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>{{ 'items.wiz.dimHeight' | t }}</mat-label>
                  <input matInput type="number" step="0.1" formControlName="heightCm" [placeholder]="'items.wiz.ph.dimH' | t" />
                </mat-form-field>

                <!-- Packaging tab if editing -->
                @if (editingId()) {
                  <div class="ui-s-552d062b">
                    <app-item-packaging-tab [itemId]="editingId()!"></app-item-packaging-tab>
                  </div>
                }
              </div>
            }

            <!-- Step 4: Storage Settings (P3-25) -->
            @if (activeStep() === 3) {
              <div class="form-grid ui-s-c5ffe379">
                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.storageType' | t }}</mat-label>
                  <mat-select formControlName="storageType">
                    <mat-option value="AirConditioned"> {{ 'items.wiz.st.ac' | t }}</mat-option>
                    <mat-option value="FlammableSafe"> {{ 'items.wiz.st.flam' | t }}</mat-option>
                    <mat-option value="CoolRoom"> {{ 'items.wiz.st.cool' | t }}</mat-option>
                    <mat-option value="Ambient"> {{ 'items.wiz.st.ambient' | t }}</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.tMin' | t }}</mat-label>
                  <input matInput type="number" formControlName="temperatureMin" placeholder="15" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.tMax' | t }}</mat-label>
                  <input matInput type="number" formControlName="temperatureMax" placeholder="25" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.hMin' | t }}</mat-label>
                  <input matInput type="number" formControlName="humidityMin" placeholder="30" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label> {{ 'items.wiz.hMax' | t }}</mat-label>
                  <input matInput type="number" formControlName="humidityMax" placeholder="60" />
                </mat-form-field>


              </div>
            }

            <!-- Step 5: Review & Save with Item Preview Card (P3-25 & P3-28) -->
            @if (activeStep() === 4) {
              <div>
                <div class="item-summary-card ui-s-08546229">
                  <h4 class="ui-s-c33d33c0">{{ 'items.wiz.previewTitle' | t }}</h4>
                  <div class="ui-s-001c2204">
                    <strong>{{ form.value.nameEn || ('items.wiz.untitled' | t) }}</strong>
                    @if (form.value.nameAr) { <span class="ui-s-d2abea56">({{ form.value.nameAr }})</span> }
                  </div>
                  <div class="ui-s-f256a7ed">
                    <strong>{{ 'items.wiz.category' | t }}</strong> {{ getCategoryName(form.value.categoryId) || 'Finished Products' }} · 
                    <strong> {{ 'items.wiz.brand' | t }}</strong> {{ getBrandName(form.value.brandId) || ('items.wiz.standard' | t) }} · 
                    <strong> {{ 'items.wiz.product' | t }}</strong> {{ form.value.nameEn || '—' }} · 
                    <strong> {{ 'items.wiz.variant' | t }}</strong> {{ form.value.size || '100ml' }} · 
                    <strong> {{ 'items.wiz.trackingLbl' | t }}</strong> {{ form.value.trackingMethod || ('items.wiz.batchExpiry' | t) }} · 
                    <strong> {{ 'items.wiz.baseUomLbl' | t }}</strong> {{ getUomName(form.value.baseUomId) || ('items.wiz.piece' | t) }}
                  </div>
                </div>

                @if (form.invalid) {
                  <div class="ui-s-1d5ed02c">
                    ⚠️ {{ 'items.wiz.requiredHint' | t }}
                  </div>
                }

                <div class="ui-s-8e86974b">
                  <mat-checkbox formControlName="isDraft"> {{ 'items.wiz.draftCheck' | t }}</mat-checkbox>
                </div>
              </div>
            }

            <!-- Step 6 (Edit Mode only): Status Change with Reason & History (P3-27) -->
            @if (activeStep() === 5 && editingId()) {
              <div>
                <div class="ui-s-79d61e54">
                  <h4 class="ui-s-53896af7">Change Item Status</h4>
                  <div class="ui-s-92c46feb">
                    <mat-form-field appearance="outline">
                      <mat-label>New Status</mat-label>
                      <mat-select [(value)]="newStatusSelected">
                        <mat-option value="Active">Active</mat-option>
                        <mat-option value="Inactive">Inactive</mat-option>
                      </mat-select>
                    </mat-form-field>
                    <mat-form-field class="ui-s-da5cd676" appearance="outline">
                      <mat-label>Reason for change</mat-label>
                      <input matInput [(ngModel)]="statusChangeReason" [ngModelOptions]="{standalone:true}" placeholder="e.g. Discontinued by supplier, QA inspection..." />
                    </mat-form-field>
                    <button mat-flat-button color="primary" type="button" (click)="applyStatusChange()">Apply Status</button>
                  </div>
                </div>

                <h4>Status History Audit Trail</h4>
                @if (statusHistory().length === 0) {
                  <p class="master-data__hint">No status change history recorded for this item.</p>
                } @else {
                  <table class="master-data__table ui-s-6d567387">
                    <thead>
                      <tr>
                        <th>Date & Time</th>
                        <th>Old Status</th>
                        <th>New Status</th>
                        <th>Reason</th>
                        <th>User</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (h of statusHistory(); track h.id) {
                        <tr>
                          <td>{{ h.changedAt }}</td>
                          <td>{{ h.oldStatus }}</td>
                          <td><strong>{{ h.newStatus }}</strong></td>
                          <td>{{ h.reason || '—' }}</td>
                          <td>{{ h.changedByUser || 'System' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                }
              </div>
            }

            @if (activeStep() === 6 && editingId()) {
              <section class="ui-s-de1f41bc">
                <h3>Product variants</h3>
                <div class="ui-s-d436e303">
                  <mat-form-field appearance="outline"><mat-label>Variant SKU</mat-label><input matInput [value]="variantSku()" (input)="variantSku.set($any($event.target).value)" placeholder="Auto-suggested"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Size</mat-label><mat-select [value]="variantSize()" (selectionChange)="variantSize.set($event.value)"><mat-option value="30ml">30ml</mat-option><mat-option value="50ml">50ml</mat-option><mat-option value="75ml">75ml</mat-option><mat-option value="100ml">100ml</mat-option><mat-option value="200ml">200ml</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label> {{ 'items.wiz.concentration' | t }}</mat-label><mat-select [value]="variantConcentration()" (selectionChange)="variantConcentration.set($event.value)"><mat-option value="Parfum">Parfum</mat-option><mat-option value="Eau de Parfum">Eau de Parfum</mat-option><mat-option value="Eau de Toilette">Eau de Toilette</mat-option><mat-option value="Eau de Cologne">Eau de Cologne</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Packaging</mat-label><mat-select [value]="variantPackaging()" (selectionChange)="variantPackaging.set($event.value)"><mat-option value="Standard">Standard</mat-option><mat-option value="Tester">Tester</mat-option><mat-option value="Gift Box">Gift Box</mat-option><mat-option value="Travel Size">Travel Size</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Barcode / scan</mat-label><input matInput [value]="variantBarcode()" (input)="variantBarcode.set($any($event.target).value)" (keydown.enter)="$event.preventDefault()"></mat-form-field>
                  <button mat-flat-button color="primary" type="button" (click)="addVariant()">Add variant</button>
                </div>
                <table class="master-data__table"><thead><tr><th>SKU</th><th>Size</th><th> {{ 'items.wiz.concentration' | t }}</th><th>Packaging</th><th>Barcode</th><th>Status</th></tr></thead><tbody>
                  @for(v of variants();track v.id){<tr><td>{{v.variantSku}}</td><td>{{v.size}}</td><td>{{v.concentration}}</td><td>{{v.packagingType}}</td><td>{{v.barcode}}</td><td>{{v.status}}</td></tr>}
                </tbody></table>
              </section>
            }
            @if (activeStep() === 7 && editingId()) {
              <section class="ui-s-de1f41bc"><h3>Fragrance attributes</h3>
                <div class="form-grid ui-s-b6cf4042">
                  <mat-form-field appearance="outline"><mat-label>Family</mat-label><mat-select [(value)]="fragranceFamily"><mat-option value="Floral">Floral</mat-option><mat-option value="Woody">Woody</mat-option><mat-option value="Oriental">Oriental / Amber</mat-option><mat-option value="Fresh">Fresh</mat-option><mat-option value="Citrus">Citrus</mat-option><mat-option value="Gourmand">Gourmand</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Season</mat-label><mat-select [(value)]="fragranceSeason"><mat-option value="Spring">Spring</mat-option><mat-option value="Summer">Summer</mat-option><mat-option value="Fall">Fall</mat-option><mat-option value="Winter">Winter</mat-option><mat-option value="All Season">All season</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Occasion</mat-label><mat-select [(value)]="fragranceOccasion"><mat-option value="Daily">Daily</mat-option><mat-option value="Evening">Evening</mat-option><mat-option value="Formal">Formal</mat-option><mat-option value="Casual">Casual</mat-option><mat-option value="Special">Special occasion</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label> {{ 'items.wiz.description' | t }}</mat-label><input matInput [(ngModel)]="fragranceDescription" [ngModelOptions]="{standalone:true}"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Top notes (comma-separated)</mat-label><input matInput [(ngModel)]="fragranceTopNotes" [ngModelOptions]="{standalone:true}" placeholder="Bergamot, Rose"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Middle notes</mat-label><input matInput [(ngModel)]="fragranceMiddleNotes" [ngModelOptions]="{standalone:true}"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Base notes</mat-label><input matInput [(ngModel)]="fragranceBaseNotes" [ngModelOptions]="{standalone:true}"></mat-form-field>
                </div><button mat-flat-button color="primary" type="button" (click)="saveFragrance()">Save fragrance attributes</button>
              </section>
            }
            @if (activeStep() === 8 && editingId() && form.value.productType === 'Cosmetics') {
              <section class="ui-s-de1f41bc"><h3>Cosmetics attributes</h3><div class="form-grid ui-s-b6cf4042">
                <mat-form-field appearance="outline"><mat-label>Ingredients</mat-label><textarea matInput [(ngModel)]="cosmeticsIngredients" [ngModelOptions]="{standalone:true}"></textarea></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Skin type</mat-label><mat-select [(value)]="cosmeticsSkinType"><mat-option value="All">All</mat-option><mat-option value="Dry">Dry</mat-option><mat-option value="Oily">Oily</mat-option><mat-option value="Sensitive">Sensitive</mat-option><mat-option value="Combination">Combination</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label> {{ 'items.wiz.shade' | t }}</mat-label><input matInput [(ngModel)]="cosmeticsShade" [ngModelOptions]="{standalone:true}"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>PAO (months)</mat-label><input matInput type="number" [(ngModel)]="cosmeticsPaoMonths" [ngModelOptions]="{standalone:true}"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Regulatory documents</mat-label><input matInput [(ngModel)]="cosmeticsDocuments" [ngModelOptions]="{standalone:true}"></mat-form-field>
              </div><button mat-flat-button color="primary" type="button" (click)="saveCosmetics()">Save cosmetics attributes</button></section>
            }

            <!-- Footer Pager & Save Actions -->
            <footer class="master-data__pager ui-s-5142ab0c">
              <div>
                @if (!editingId() && activeStep() > -1) {
                  <button mat-button type="button" (click)="activeStep.set(activeStep() - 1)">← {{ 'items.wiz.back' | t }}</button>
                }
              </div>
              <div class="ui-s-38861b51">
                <button mat-button type="button" (click)="cancelForm()"> {{ 'items.wiz.cancel' | t }}</button>
                @if (!editingId() && activeStep() < 4) {
                  <button mat-flat-button color="primary" type="button" (click)="activeStep.set(activeStep() + 1)">{{ 'items.wiz.next' | t }} →</button>
                } @else {
                  <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid">
                    {{ editingId() ? ('items.wiz.saveChanges' | t) : (form.value.isDraft ? ('items.wiz.saveDraft' | t) : ('items.wiz.create' | t)) }}
                  </button>
                }
              </div>
            </footer>
          </form>
        </div>
      }
    </section>

    <app-confirm-dialog
      [open]="pendingDeactivateItem() !== null"
      [action]="'deactivate'"
      (confirmed)="confirmDeactivateItem()"
      (cancelled)="pendingDeactivateItem.set(null)"
    />
  `,
  styles: [`
    .scan-tab { display: flex; flex-direction: column; gap: var(--space-4); }
    .scan-tab__intro h3 { margin: 0 0 4px; font-size: 1.05rem; }
    .scan-tab__intro p { margin: 0; color: var(--color-muted); font-size: var(--font-size-sm); line-height: 1.6; }
    .scan-tab__inputs { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-4); align-items: start; }
    @media (max-width: 720px) { .scan-tab__inputs { grid-template-columns: 1fr; } }
    .scan-tab__list-head { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-border); }
    .scan-tab__list-head h4 { margin: 0; font-size: var(--font-size-sm); }
    .scan-tab__empty { margin: 0; color: var(--color-muted); font-size: var(--font-size-sm); }
    .scan-tab__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
    .scan-tab__row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); }
    .scan-tab__info { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); min-width: 0; }
    .scan-tab__info code { font-family: ui-monospace, monospace; letter-spacing: 0.04em; }
    .scan-tab__muted { color: var(--color-muted); font-size: var(--font-size-sm); }
    .scan-tab__badge { font-size: 12px; padding: 2px 8px; border-radius: 999px; background: var(--color-border); color: var(--color-muted); }
    .scan-tab__badge--ok { background: color-mix(in srgb, #2e7d32 14%, var(--color-surface)); color: #2e7d32; }
    .scan-tab__badge--new { background: color-mix(in srgb, var(--color-brand) 14%, var(--color-surface)); color: var(--color-brand); }
    .scan-tab__badge--err { background: color-mix(in srgb, var(--color-danger) 14%, var(--color-surface)); color: var(--color-danger); }
  `]
})
export class ItemsComponent implements OnInit {
  readonly pendingDeactivateItem = signal<ItemDto | null>(null);
  readonly importPreview = signal<ImportPreview | null>(null);
  importFileName = '';
  private importRows: Record<string, string>[] = [];
  private readonly importInput = viewChild<ElementRef<HTMLInputElement>>('importFile');
  private readonly importApi = inject(ImportExportService);
  private readonly language = inject(LanguageService);
  private readonly toast = inject(ToastService);
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  rows = signal<ItemDto[]>([]);
  loading = signal(false);
  isFormOpen = signal(false);
  editingId = signal<string | null>(null);
  activeStep = signal(0);
  previewItem = signal<ItemDto | null>(null);
  selectedIds = signal<Set<string>>(new Set());
  /** Codes scanned in this new-item session, newest first, each checked against the catalog. */
  readonly scannedEntries = signal<ScannedEntry[]>([]);

  categories = signal<ItemCategoryDto[]>([]);
  brands = signal<BrandDto[]>([]);
  manufacturers = signal<ManufacturerDto[]>([]);
  uoms = signal<UomDto[]>([]);
  productTypes = signal<ProductTypeDto[]>([]);
  trackingMethods = signal<TrackingMethodDto[]>([]);

  readonly sizeOptions: string[] = [
    '10ml', '15ml', '20ml', '30ml', '50ml', '75ml', '100ml', '125ml', '150ml', '200ml', '250ml', '500ml', '1000ml',
    '50g', '100g', '250g', '500g', 'Standard'
  ];

  readonly concentrationOptions = [
    { value: 'Parfum', labelAr: 'Parfum (عطر خام / مركز)', labelEn: 'Parfum' },
    { value: 'Eau de Parfum', labelAr: 'Eau de Parfum (EDP / ماء عطر)', labelEn: 'Eau de Parfum' },
    { value: 'Eau de Toilette', labelAr: 'Eau de Toilette (EDT / ماء تواليت)', labelEn: 'Eau de Toilette' },
    { value: 'Eau de Cologne', labelAr: 'Eau de Cologne (EDC / كولونيا)', labelEn: 'Eau de Cologne' },
    { value: 'Extrait de Parfum', labelAr: 'Extrait de Parfum (مستخلص عطر)', labelEn: 'Extrait de Parfum' },
    { value: 'Eau Fraîche', labelAr: 'Eau Fraîche (ماء منعش)', labelEn: 'Eau Fraîche' },
    { value: 'Attar / Oil', labelAr: 'Attar / Oil (دهن عطر / زيت مركز)', labelEn: 'Attar / Oil' },
    { value: 'Body Mist', labelAr: 'Body Mist (معطر للجسم)', labelEn: 'Body Mist' },
    { value: 'Hair Mist', labelAr: 'Hair Mist (معطر للشعر)', labelEn: 'Hair Mist' },
  ];

  isKnownCategory(id: string | null | undefined): boolean {
    return !id || this.categories().some(c => c.id === id);
  }

  isKnownBrand(id: string | null | undefined): boolean {
    return !id || this.brands().some(b => b.id === id);
  }

  isKnownManufacturer(id: string | null | undefined): boolean {
    return !id || this.manufacturers().some(m => m.id === id);
  }

  isKnownUom(id: string | null | undefined): boolean {
    return !id || this.uoms().some(u => u.id === id);
  }

  isKnownConcentration(val: string | null | undefined): boolean {
    return !val || this.concentrationOptions.some(c => c.value === val);
  }

  getCategoryName(id: string | null | undefined): string {
    if (!id) return '';
    const c = this.categories().find(x => x.id === id);
    return c ? (c.nameAr || c.name) : id;
  }

  getBrandName(id: string | null | undefined): string {
    if (!id) return '';
    const b = this.brands().find(x => x.id === id);
    return b ? (b.nameAr || b.name) : id;
  }

  getUomName(id: string | null | undefined): string {
    if (!id) return '';
    const u = this.uoms().find(x => x.id === id);
    return u ? (u.nameAr || u.name) : id;
  }

  // Filter signals
  filterSearch = signal('');
  filterStatus = signal('');
  filterProductType = signal('');

  // Status change state
  newStatusSelected = 'Active';
  statusChangeReason = '';
  statusHistory = signal<ItemStatusHistoryDto[]>([]);
  variants = signal<any[]>([]);
  variantSku = signal(''); variantSize = signal('100ml'); variantConcentration = signal('Eau de Parfum'); variantPackaging = signal('Standard'); variantBarcode = signal('');
  fragranceFamily = 'Woody'; fragranceSeason = 'All Season'; fragranceOccasion = 'Daily'; fragranceDescription = ''; fragranceTopNotes = ''; fragranceMiddleNotes = ''; fragranceBaseNotes = '';
  cosmeticsIngredients = ''; cosmeticsSkinType = 'All'; cosmeticsShade = ''; cosmeticsPaoMonths: number | null = null; cosmeticsDocuments = '';

  readonly wizardSteps = [
    'items.wiz.s1',
    'items.wiz.s2',
    'items.wiz.s3',
    'items.wiz.s4',
    'items.wiz.s5'
  ];

  form = this.fb.group({
    sku: ['', [Validators.required]],
    nameEn: ['', [Validators.required]],
    nameAr: [''],
    description: [''],
    categoryId: ['3fa85f64-5717-4562-b3fc-2c963f66afa6', [Validators.required]],
    brandId: [''],
    manufacturerId: [''],
    productType: ['Perfume', [Validators.required]],
    productTypeId: ['3fa85f64-5717-4562-b3fc-2c963f66afa6', [Validators.required]],
    baseUomId: ['3fa85f64-5717-4562-b3fc-2c963f66afa6', [Validators.required]],
    trackingMethod: ['BatchExpiry', [Validators.required]],
    trackingMethodId: ['3fa85f64-5717-4562-b3fc-2c963f66afa6', [Validators.required]],
    weightKg: [null as number | null],
    lengthCm: [null as number | null],
    widthCm: [null as number | null],
    heightCm: [null as number | null],
    temperatureMin: [15 as number | null],
    temperatureMax: [25 as number | null],
    humidityMin: [30 as number | null],
    humidityMax: [60 as number | null],
    storageType: ['AirConditioned'],
    minStock: [10 as number | null],
    maxStock: [500 as number | null],
    reorderPoint: [50 as number | null],
    safetyStock: [20 as number | null],
    barcode: [''],
    size: ['100ml'],
    concentration: ['Eau de Parfum'],
    isDraft: [false],
    // Fragrance conditional
    fragranceFamily: ['Woody'],
    topNotes: ['Bergamot, Pepper'],
    middleNotes: ['Lavender, Geranium'],
    baseNotes: ['Ambroxan, Cedar'],
    // Cosmetics conditional
    ingredients: [''],
    skinType: [''],
    shade: [''],
    paoMonths: [null as number | null]
  });


  loadVariants() { if (this.editingId()) this.api.getItemVariants(this.editingId()!).subscribe(v => this.variants.set(v)); }
  addVariant() {
    if (!this.editingId()) return;
    const sku = (this.variantSku() || `${this.form.value.sku}-${this.variantSize()}-${this.variantConcentration().replaceAll(' ', '')}`).toUpperCase();
    this.api.createItemVariant(this.editingId()!, {variantSku:sku,size:this.variantSize(),concentration:this.variantConcentration(),gender:null,packagingType:this.variantPackaging(),barcode:this.variantBarcode()||null}).subscribe(() => { this.variantSku.set(''); this.variantBarcode.set(''); this.loadVariants(); });
  }
  loadFragrance() { if(this.editingId()) this.api.getItemFragrance(this.editingId()!).subscribe(x=>{if(x){this.fragranceFamily=x.family||'Woody';this.fragranceDescription=x.description||'';this.fragranceSeason=x.season||'All Season';this.fragranceOccasion=x.occasion||'Daily';this.fragranceTopNotes=x.topNotes||'';this.fragranceMiddleNotes=x.middleNotes||'';this.fragranceBaseNotes=x.baseNotes||'';}}); }
  saveFragrance() { if(this.editingId()) this.api.setItemFragrance(this.editingId()!,{family:this.fragranceFamily,description:this.fragranceDescription,season:this.fragranceSeason,occasion:this.fragranceOccasion,topNotes:this.fragranceTopNotes,middleNotes:this.fragranceMiddleNotes,baseNotes:this.fragranceBaseNotes}).subscribe(); }
  loadCosmetics() { if(this.editingId()) this.api.getItemCosmetics(this.editingId()!).subscribe(x=>{if(x){this.cosmeticsIngredients=x.ingredients||'';this.cosmeticsSkinType=x.skinType||'All';this.cosmeticsShade=x.shade||'';this.cosmeticsPaoMonths=x.paoMonths??null;this.cosmeticsDocuments=x.regulatoryDocuments||'';}}); }
  saveCosmetics() { if(this.editingId()) this.api.setItemCosmetics(this.editingId()!,{ingredients:this.cosmeticsIngredients,skinType:this.cosmeticsSkinType,shade:this.cosmeticsShade,paoMonths:this.cosmeticsPaoMonths,regulatoryDocuments:this.cosmeticsDocuments}).subscribe(); }

  ngOnInit() {
    this.load();
    this.loadLookups();

    this.form.get('productType')?.valueChanges.subscribe(val => {
      const pts = this.productTypes();
      const match = pts.find(p => p.code === val || (val === 'Perfume' && p.code === 'PERFUME') || (val === 'FragranceOil' && p.code === 'OIL') || (val === 'Cosmetics' && p.code === 'COSMETIC') || (val === 'Packaging' && p.code === 'PACKAGING') || (val === 'GiftSet' && p.code === 'SET'));
      if (match) this.form.patchValue({ productTypeId: match.id }, { emitEvent: false });
    });

    this.form.get('trackingMethod')?.valueChanges.subscribe(val => {
      const tms = this.trackingMethods();
      const match = tms.find(t => t.code === val || (val === 'BatchExpiry' && t.code === 'BATCH_EXPIRY') || (val === 'Serial' && t.code === 'SERIAL') || (val === 'None' && t.code === 'NORMAL'));
      if (match) this.form.patchValue({ trackingMethodId: match.id }, { emitEvent: false });
    });
  }

  loadLookups() {
    this.api.listCategories({ pageSize: 200 }).subscribe({
      next: (res) => {
        this.categories.set(res.items);
        if (!this.editingId() && (!this.form.value.categoryId || this.form.value.categoryId === '3fa85f64-5717-4562-b3fc-2c963f66afa6') && res.items.length > 0) {
          this.form.patchValue({ categoryId: res.items[0].id });
        }
      }
    });
    this.api.listBrands({ pageSize: 200 }).subscribe({
      next: (res) => this.brands.set(res.items)
    });
    this.api.listManufacturers({ pageSize: 200 }).subscribe({
      next: (res) => this.manufacturers.set(res.items)
    });
    this.api.listUoms({ pageSize: 200 }).subscribe({
      next: (res) => {
        this.uoms.set(res.items);
        if (!this.editingId() && (!this.form.value.baseUomId || this.form.value.baseUomId === '3fa85f64-5717-4562-b3fc-2c963f66afa6') && res.items.length > 0) {
          this.form.patchValue({ baseUomId: res.items[0].id });
        }
      }
    });
    this.api.listProductTypes({ pageSize: 100 }).subscribe({
      next: (res) => {
        this.productTypes.set(res.items);
        if (!this.editingId()) {
          const pt = res.items.find(x => x.code === 'PERFUME') || res.items[0];
          if (pt) this.form.patchValue({ productTypeId: pt.id });
        }
      }
    });
    this.api.listTrackingMethods({ pageSize: 100 }).subscribe({
      next: (res) => {
        this.trackingMethods.set(res.items);
        if (!this.editingId()) {
          const tm = res.items.find(x => x.code === 'BATCH_EXPIRY') || res.items[0];
          if (tm) this.form.patchValue({ trackingMethodId: tm.id });
        }
      }
    });
  }

  load() {
    this.loading.set(true);
    this.api.listItems({
      search: this.filterSearch() || undefined,
      status: this.filterStatus() || undefined,
    }).subscribe({
      next: (res) => {
        this.rows.set(res.items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  onSearch(term: string) {
    this.filterSearch.set(term);
    this.load();
  }

  startCreate() {
    this.editingId.set(null);
    const defaultCat = this.categories()[0]?.id || '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    const defaultUom = this.uoms()[0]?.id || '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    const defaultPt = this.productTypes().find(x => x.code === 'PERFUME')?.id || this.productTypes()[0]?.id || '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    const defaultTm = this.trackingMethods().find(x => x.code === 'BATCH_EXPIRY')?.id || this.trackingMethods()[0]?.id || '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    this.form.reset({
      sku: '',
      nameEn: '',
      nameAr: '',
      description: '',
      categoryId: defaultCat,
      brandId: null,
      manufacturerId: null,
      productType: 'Perfume',
      productTypeId: defaultPt,
      baseUomId: defaultUom,
      trackingMethod: 'BatchExpiry',
      trackingMethodId: defaultTm,
      storageType: 'AirConditioned',
      size: '100ml',
      concentration: 'Eau de Parfum',
      isDraft: false,
      minStock: 10,
      maxStock: 500,
      reorderPoint: 50,
      safetyStock: 20,
    });
    this.scannedEntries.set([]);
    this.activeStep.set(-1);
    this.isFormOpen.set(true);
  }

  startEdit(item: ItemDto) {
    this.editingId.set(item.id);
    this.form.patchValue({
      ...item as any,
      productType: 'Perfume',
      trackingMethod: 'BatchExpiry'
    });
    this.activeStep.set(0);
    this.isFormOpen.set(true);
  }

  openPreview(item: ItemDto) {
    this.previewItem.set(item);
  }

  cancelForm() {
    this.isFormOpen.set(false);
    this.editingId.set(null);
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue() as any;
    const val: any = { ...raw };

    const pts = this.productTypes();
    if (pts.length > 0) {
      const match = pts.find(p => p.id === val.productTypeId && p.id !== '3fa85f64-5717-4562-b3fc-2c963f66afa6')
        || pts.find(p => p.code === val.productType || (val.productType === 'Perfume' && p.code === 'PERFUME') || (val.productType === 'FragranceOil' && p.code === 'OIL') || (val.productType === 'Cosmetics' && p.code === 'COSMETIC') || (val.productType === 'Packaging' && p.code === 'PACKAGING') || (val.productType === 'GiftSet' && p.code === 'SET'))
        || pts[0];
      if (match) val.productTypeId = match.id;
    }

    const tms = this.trackingMethods();
    if (tms.length > 0) {
      const match = tms.find(t => t.id === val.trackingMethodId && t.id !== '3fa85f64-5717-4562-b3fc-2c963f66afa6')
        || tms.find(t => t.code === val.trackingMethod || (val.trackingMethod === 'BatchExpiry' && t.code === 'BATCH_EXPIRY') || (val.trackingMethod === 'Serial' && t.code === 'SERIAL') || (val.trackingMethod === 'None' && t.code === 'NORMAL'))
        || tms[0];
      if (match) val.trackingMethodId = match.id;
    }

    if (!val.brandId || val.brandId === '' || val.brandId === '3fa85f64-5717-4562-b3fc-2c963f66afa6') val.brandId = null;
    if (!val.manufacturerId || val.manufacturerId === '' || val.manufacturerId === '3fa85f64-5717-4562-b3fc-2c963f66afa6') val.manufacturerId = null;
    if (val.categoryId === '3fa85f64-5717-4562-b3fc-2c963f66afa6' && this.categories().length > 0) val.categoryId = this.categories()[0].id;
    if (val.baseUomId === '3fa85f64-5717-4562-b3fc-2c963f66afa6' && this.uoms().length > 0) val.baseUomId = this.uoms()[0].id;
    if (!val.barcode) val.barcode = null;
    if (!val.description) val.description = null;
    if (!val.nameAr) val.nameAr = null;
    if (!val.size) val.size = null;
    if (!val.concentration) val.concentration = null;

    const action$ = this.editingId()
      ? this.api.updateItem(this.editingId()!, val)
      : this.api.createItem(val);

    action$.subscribe({
      next: () => {
        this.isFormOpen.set(false);
        this.editingId.set(null);
        this.load();
      },
      error: (err) => {
        const msg = err?.error?.error || err?.error?.detail || err?.message || 'Failed to save item';
        this.toast.error(msg);
      }
    });
  }

  deactivate(item: ItemDto) {
    this.pendingDeactivateItem.set(item);
  }

  confirmDeactivateItem(): void {
    const item = this.pendingDeactivateItem();
    this.pendingDeactivateItem.set(null);
    if (!item) return;
    this.api.deactivateItem(item.id).subscribe(() => this.load());
  }

  loadHistory() {
    if (!this.editingId()) return;
    this.api.getItemHistory(this.editingId()!).subscribe(h => this.statusHistory.set(h));
  }

  applyStatusChange() {
    if (!this.editingId()) return;
    this.api.changeItemStatus(this.editingId()!, this.newStatusSelected, this.statusChangeReason).subscribe(() => {
      this.loadHistory();
      this.load();
    });
  }

  // Bulk actions & Selection (P3-24)
  toggleSelect(id: string, checked: boolean) {
    const s = new Set(this.selectedIds());
    if (checked) s.add(id);
    else s.delete(id);
    this.selectedIds.set(s);
  }

  toggleSelectAll(checked: boolean) {
    if (checked) {
      this.selectedIds.set(new Set(this.rows().map(r => r.id)));
    } else {
      this.selectedIds.set(new Set());
    }
  }

  isAllSelected(): boolean {
    return this.rows().length > 0 && this.selectedIds().size === this.rows().length;
  }

  isPartiallySelected(): boolean {
    return this.selectedIds().size > 0 && this.selectedIds().size < this.rows().length;
  }

  clearSelection() {
    this.selectedIds.set(new Set());
  }

  bulkStatus(status: string) {
    const ids = Array.from(this.selectedIds());
    if (!ids.length) return;
    this.api.bulkUpdateItemStatus(ids, status, 'Bulk status update from grid').subscribe(() => {
      this.clearSelection();
      this.load();
    });
  }

  exportCsv() {
    const headers = 'SKU,NameEn,NameAr,Category,Brand,Status,Barcode,Size,Concentration\n';
    const lines = this.rows().map(r => 
      `"${r.sku}","${r.nameEn}","${r.nameAr || ''}","${r.categoryName || ''}","${r.brandName || ''}","${r.status}","${r.barcode || ''}","${r.size || ''}","${r.concentration || ''}"`
    ).join('\n');
    const blob = new Blob([headers + lines], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `perfumex-items-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  triggerImport() {
    this.importInput()?.nativeElement.click();
  }

  onImportFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    file.text().then((text) => {
      const rows = parseCsv(text);
      if (rows.length === 0) {
        this.toast.show(this.t('items.import.empty'));
        return;
      }
      this.importFileName = file.name;
      this.importRows = rows;
      this.importApi.previewImport({ entityType: 'Items', fileName: file.name, rows }).subscribe({
        next: (res: ImportPreview) => this.importPreview.set(res),
        error: () => this.toast.show(this.t('items.import.fail')),
      });
    }).catch(() => this.toast.show(this.t('items.import.fail')));
  }

  commitImport() {
    const preview = this.importPreview();
    if (!preview || preview.validRows === 0) return;
    this.importApi.commitImport({ entityType: 'Items', fileName: this.importFileName, policy: 'SkipFailed', rows: this.importRows }).subscribe({
      next: (res: { importedCount: number; failedCount: number }) => {
        this.toast.show(`${this.t('items.import.done')}: ${res.importedCount} / ${res.failedCount}`);
        this.cancelImport();
        this.load();
      },
      error: () => this.toast.show(this.t('items.import.fail')),
    });
  }

  cancelImport() {
    this.importPreview.set(null);
    this.importRows = [];
    this.importFileName = '';
  }

  /** A scanned code is listed on the scan tab and checked against the catalog. Nothing is filled until the user picks it. */
  onWizardScan(code: string) {
    if (this.editingId()) return;
    const clean = code.trim();
    if (!clean) return;
    this.scannedEntries.update((list) => [
      { code: clean, status: 'checking', item: null },
      ...list.filter((e) => e.code !== clean),
    ]);
    this.api.listItems({ search: clean, pageSize: 10 }).subscribe({
      next: (res) => {
        const match = res.items.find((i) => i.barcode === clean) ?? null;
        this.updateScanEntry(clean, match ? { status: 'found', item: match } : { status: 'missing', item: null });
      },
      error: () => this.updateScanEntry(clean, { status: 'error', item: null }),
    });
  }

  /** Fills the new-item form from a scanned product, or starts a new item under a code the catalog does not know yet. */
  useScannedEntry(entry: ScannedEntry) {
    if (entry.item) {
      this.api.getItem(entry.item.id).subscribe((item) => {
        this.fillFromItem(item);
        this.activeStep.set(0);
      });
      return;
    }
    this.form.patchValue({ barcode: entry.code });
    this.activeStep.set(0);
  }

  private updateScanEntry(code: string, patch: Partial<ScannedEntry>) {
    this.scannedEntries.update((list) => list.map((e) => (e.code === code ? { ...e, ...patch } : e)));
  }

  private fillFromItem(item: ItemDto) {
    // SKU and barcode must be unique, so they stay empty for the new item.
    this.form.patchValue({
      sku: '',
      barcode: '',
      nameEn: item.nameEn,
      nameAr: item.nameAr ?? '',
      description: item.description ?? '',
      categoryId: item.categoryId,
      brandId: item.brandId ?? '',
      manufacturerId: item.manufacturerId ?? '',
      productTypeId: item.productTypeId,
      baseUomId: item.baseUomId,
      trackingMethodId: item.trackingMethodId,
      size: item.size ?? '',
      concentration: item.concentration ?? '',
      weightKg: item.weightKg ?? null,
      lengthCm: item.lengthCm ?? null,
      widthCm: item.widthCm ?? null,
      heightCm: item.heightCm ?? null,
      temperatureMin: item.temperatureMin ?? null,
      temperatureMax: item.temperatureMax ?? null,
      humidityMin: item.humidityMin ?? null,
      humidityMax: item.humidityMax ?? null,
      storageType: item.storageType ?? 'AirConditioned',
      minStock: item.minStock ?? null,
      maxStock: item.maxStock ?? null,
      reorderPoint: item.reorderPoint ?? null,
      safetyStock: item.safetyStock ?? null,
    });
    this.toast.show(this.t('items.wiz.scanFilled'));
  }

  private t(key: string): string {
    return translateText(this.language.lang(), key);
  }
}
