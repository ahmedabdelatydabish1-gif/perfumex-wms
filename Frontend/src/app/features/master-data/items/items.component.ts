import { ChangeDetectionStrategy, Component, inject, OnInit, signal, computed } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MasterDataApi, ItemDto, ItemStatusHistoryDto } from '../master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ItemPackagingTabComponent } from '../packaging/item-packaging-tab.component';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-items',
  imports: [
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
            📤 Import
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
          <mat-label>Product Type</mat-label>
          <mat-select (selectionChange)="filterProductType.set($event.value); load()">
            <mat-option value="">All Types</mat-option>
            <mat-option value="Perfume">Perfume</mat-option>
            <mat-option value="FragranceOil">Fragrance Oil</mat-option>
            <mat-option value="Cosmetics">Cosmetics</mat-option>
            <mat-option value="Packaging">Packaging</mat-option>
            <mat-option value="GiftSet">Gift Set</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      <!-- Bulk Actions Bar (P3-24) -->
      @if (selectedIds().size > 0) {
        <div class="master-data__bulk-bar" style="background:#f1f5f9; padding:8px 16px; border-radius:6px; margin-bottom:12px; display:flex; gap:12px; align-items:center;">
          <span><strong>{{ selectedIds().size }}</strong> items selected</span>
          <button mat-stroked-button (click)="bulkStatus('Active')">Set Active</button>
          <button mat-stroked-button color="warn" (click)="bulkStatus('Inactive')">Set Inactive</button>
          <button mat-button (click)="clearSelection()">Deselect all</button>
        </div>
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
                  <th style="width:40px;">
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
                        <div style="font-size:11px; color:#64748b;">🏷️ {{ item.barcode }}</div>
                      }
                    </td>
                    <td>
                      <div>{{ item.nameEn }}</div>
                      @if (item.nameAr) {
                        <div style="font-size:12px; color:#64748b;" dir="rtl">{{ item.nameAr }}</div>
                      }
                    </td>
                    <td>
                      <div>{{ item.categoryName || '—' }}</div>
                      <div style="font-size:12px; color:#475569;">{{ item.brandName || '—' }}</div>
                    </td>
                    <td>
                      <div>{{ item.productTypeName || 'Standard' }}</div>
                      <div style="font-size:11px; color:#64748b;">{{ item.trackingMethodName || 'Base' }}</div>
                    </td>
                    <td>
                      {{ item.size || '—' }}
                      @if (item.concentration) {
                        <span style="font-size:11px; color:#64748b;">({{ item.concentration }})</span>
                      }
                    </td>
                    <td>
                      <span class="badge" [style.background]="item.status === 'Active' ? '#dcfce7' : '#fee2e2'" [style.color]="item.status === 'Active' ? '#166534' : '#991b1b'" style="padding:2px 8px; border-radius:12px; font-size:12px; font-weight:600;">
                        {{ item.status }}
                      </span>
                    </td>
                    <td>
                      <div style="display:flex; gap:4px;">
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
        <div class="preview-modal" style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:20px; margin:16px 0; box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);">
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:12px; margin-bottom:12px;">
            <h3 style="margin:0;">Item Summary Preview</h3>
            <button mat-button (click)="previewItem.set(null)">✕ Close</button>
          </div>
          <div class="item-summary-card" style="background:#f8fafc; border-left:4px solid var(--color-accent); padding:16px; border-radius:4px;">
            <div style="font-size:18px; font-weight:bold; color:#0f172a; margin-bottom:6px;">
              {{ item.nameEn }}
              @if (item.nameAr) { <span style="font-size:15px; color:#64748b; margin-left:8px;">({{ item.nameAr }})</span> }
            </div>
            <div style="font-size:14px; color:#334155; line-height:1.6;">
              <strong>SKU:</strong> {{ item.sku }} · 
              <strong>Category:</strong> {{ item.categoryName || 'Finished Products' }} · 
              <strong>Brand:</strong> {{ item.brandName || '—' }} · 
              <strong>Variant:</strong> {{ item.size || 'Standard' }} {{ item.concentration ? '(' + item.concentration + ')' : '' }} · 
              <strong>Tracking:</strong> {{ item.trackingMethodName || 'Batch + Expiry' }} · 
              <strong>Base UOM:</strong> {{ item.baseUomCode || 'Piece' }} · 
              <strong>Status:</strong> {{ item.status }}
            </div>
            @if (item.barcode) {
              <div style="margin-top:8px; font-size:13px; color:#475569;">
                <strong>Barcode:</strong> <code>{{ item.barcode }}</code>
              </div>
            }
          </div>
        </div>
      }

      <!-- Form: Wizard (Create) or Tabs (Edit) (P3-25, P3-26, P3-27) -->
      @if (isFormOpen()) {
        <div class="master-data__form" style="background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:24px; margin-top:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <h2 style="margin:0;">{{ editingId() ? 'Edit Item: ' + form.value.sku : 'Create Item Wizard' }}</h2>
            <button mat-button type="button" (click)="cancelForm()">✕ Close</button>
          </div>

          <!-- Stepper Navigation for Wizard (P3-25) -->
          @if (!editingId()) {
            <nav class="master-data__steps" style="display:flex; gap:8px; margin-bottom:24px; border-bottom:1px solid #e2e8f0; padding-bottom:12px;">
              @for (step of wizardSteps; track step; let i = $index) {
                <button mat-button type="button" [class.active-step]="activeStep() === i" (click)="activeStep.set(i)" [style.font-weight]="activeStep() === i ? 'bold' : 'normal'" [style.color]="activeStep() === i ? 'var(--color-brand)' : 'var(--color-muted)'">
                  Step {{ i + 1 }}: {{ step }}
                </button>
              }
            </nav>
          } @else {
            <!-- Tabbed navigation for Edit (P3-27) -->
            <nav class="master-data__steps" style="display:flex; gap:8px; margin-bottom:24px; border-bottom:1px solid #e2e8f0; padding-bottom:12px;">
              <button mat-button type="button" (click)="activeStep.set(0)" [style.font-weight]="activeStep() === 0 ? 'bold' : 'normal'">Basic Info</button>
              <button mat-button type="button" (click)="activeStep.set(1)" [style.font-weight]="activeStep() === 1 ? 'bold' : 'normal'">Product Details</button>
              <button mat-button type="button" (click)="activeStep.set(2)" [style.font-weight]="activeStep() === 2 ? 'bold' : 'normal'">Inventory & Packaging</button>
              <button mat-button type="button" (click)="activeStep.set(3)" [style.font-weight]="activeStep() === 3 ? 'bold' : 'normal'">Storage Settings</button>
              <button mat-button type="button" (click)="activeStep.set(4)" [style.font-weight]="activeStep() === 4 ? 'bold' : 'normal'">Review & Preview</button>
              <button mat-button type="button" (click)="activeStep.set(5); loadHistory()" [style.font-weight]="activeStep() === 5 ? 'bold' : 'normal'">Status & History</button>
              <button mat-button type="button" (click)="activeStep.set(6); loadVariants()">Variants</button>
              <button mat-button type="button" (click)="activeStep.set(7); loadFragrance()">Fragrance</button>
              <button mat-button type="button" (click)="activeStep.set(8); loadCosmetics()">Cosmetics</button>
            </nav>
          }

          <form [formGroup]="form" (ngSubmit)="save()">
            <!-- Step 1: Basic Information -->
            @if (activeStep() === 0) {
              <div class="form-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
                <mat-form-field appearance="outline">
                  <mat-label>SKU (Unique)</mat-label>
                  <input matInput formControlName="sku" [readonly]="!!editingId()" placeholder="e.g. DIOR-SAUV-100" style="text-transform:uppercase;" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Name (English)</mat-label>
                  <input matInput formControlName="nameEn" placeholder="e.g. Sauvage Eau de Parfum" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Name (Arabic)</mat-label>
                  <input matInput formControlName="nameAr" placeholder="سوفاج ماء عطر" dir="rtl" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Category ID</mat-label>
                  <input matInput formControlName="categoryId" placeholder="Category GUID" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Brand ID / Brand</mat-label>
                  <input matInput formControlName="brandId" placeholder="Brand GUID" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Manufacturer ID</mat-label>
                  <input matInput formControlName="manufacturerId" placeholder="Manufacturer GUID" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Product Type</mat-label>
                  <mat-select formControlName="productType">
                    <mat-option value="Perfume">Perfume (Fragrance)</mat-option>
                    <mat-option value="FragranceOil">Fragrance Oil / Raw Material</mat-option>
                    <mat-option value="Cosmetics">Cosmetics</mat-option>
                    <mat-option value="Packaging">Bottle / Packaging</mat-option>
                    <mat-option value="GiftSet">Gift Set / Bundle</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>
            }

            <!-- Step 2: Product Details & Conditional Attributes (P3-26) -->
            @if (activeStep() === 1) {
              <div class="form-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
                <mat-form-field appearance="outline">
                  <mat-label>Size / Volume</mat-label>
                  <input matInput formControlName="size" placeholder="e.g. 50ml, 100ml, 250g" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Concentration</mat-label>
                  <input matInput formControlName="concentration" placeholder="e.g. Parfum, EDP, EDT, EDC" />
                </mat-form-field>

                <mat-form-field appearance="outline" style="grid-column:1 / -1;">
                  <mat-label>Description</mat-label>
                  <textarea matInput formControlName="description" rows="2" placeholder="Product description, scent notes, details..."></textarea>
                </mat-form-field>

                <!-- Conditional Perfume Fields (P3-26) -->
                @if (form.value.productType === 'Perfume' || form.value.productType === 'FragranceOil') {
                  <div style="grid-column:1 / -1; background:#f0fdf4; border:1px solid #bbf7d0; padding:16px; border-radius:6px; margin-top:8px;">
                    <h4 style="margin-top:0; color:#166534;">🌸 Fragrance Attributes (Specialized)</h4>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px;">
                      <mat-form-field appearance="outline">
                        <mat-label>Fragrance Family</mat-label>
                        <input matInput formControlName="fragranceFamily" placeholder="Woody, Oriental, Fresh, Floral" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Top Notes</mat-label>
                        <input matInput formControlName="topNotes" placeholder="Calabrian Bergamot, Pepper" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Middle (Heart) Notes</mat-label>
                        <input matInput formControlName="middleNotes" placeholder="Sichuan Pepper, Lavender, Pink Pepper" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Base Notes</mat-label>
                        <input matInput formControlName="baseNotes" placeholder="Ambroxan, Cedar, Labdanum" />
                      </mat-form-field>
                    </div>
                  </div>
                }

                <!-- Conditional Cosmetics Fields (P3-26) -->
                @if (form.value.productType === 'Cosmetics') {
                  <div style="grid-column:1 / -1; background:#fdf2f8; border:1px solid #fbcfe8; padding:16px; border-radius:6px; margin-top:8px;">
                    <h4 style="margin-top:0; color:#9d174d;">💄 Cosmetics Attributes</h4>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px;">
                      <mat-form-field appearance="outline">
                        <mat-label>Ingredients (INCI)</mat-label>
                        <input matInput formControlName="ingredients" placeholder="Water, Glycerin, Niacinamide..." />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Skin Type</mat-label>
                        <input matInput formControlName="skinType" placeholder="All, Oily, Sensitive" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>Shade</mat-label>
                        <input matInput formControlName="shade" placeholder="e.g. 020 Light Beige" />
                      </mat-form-field>
                      <mat-form-field appearance="outline">
                        <mat-label>PAO (Period After Opening months)</mat-label>
                        <input matInput type="number" formControlName="paoMonths" placeholder="12" />
                      </mat-form-field>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- Step 3: Inventory Settings (P3-25 & P3-26) -->
            @if (activeStep() === 2) {
              <div class="form-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
                <mat-form-field appearance="outline">
                  <mat-label>Base UOM ID / Code</mat-label>
                  <input matInput formControlName="baseUomId" placeholder="Base UOM GUID" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Tracking Method</mat-label>
                  <mat-select formControlName="trackingMethod">
                    <mat-option value="BatchExpiry">Batch + Expiry Date</mat-option>
                    <mat-option value="Serial">Serialized Tracking</mat-option>
                    <mat-option value="None">None / Standard Stock</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Barcode / GTIN / EAN</mat-label>
                  <input matInput formControlName="barcode" placeholder="e.g. 3348901428514" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Weight (kg)</mat-label>
                  <input matInput type="number" step="0.01" formControlName="weightKg" placeholder="0.35" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Dimensions (L × W × H cm)</mat-label>
                  <div style="display:flex; gap:6px;">
                    <input matInput type="number" formControlName="lengthCm" placeholder="L" />
                    <input matInput type="number" formControlName="widthCm" placeholder="W" />
                    <input matInput type="number" formControlName="heightCm" placeholder="H" />
                  </div>
                </mat-form-field>

                <!-- Packaging tab if editing -->
                @if (editingId()) {
                  <div style="grid-column:1 / -1; margin-top:16px;">
                    <app-item-packaging-tab [itemId]="editingId()!"></app-item-packaging-tab>
                  </div>
                }
              </div>
            }

            <!-- Step 4: Storage Settings (P3-25) -->
            @if (activeStep() === 3) {
              <div class="form-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
                <mat-form-field appearance="outline">
                  <mat-label>Storage Type</mat-label>
                  <mat-select formControlName="storageType">
                    <mat-option value="AirConditioned">Air Conditioned (15-25°C)</mat-option>
                    <mat-option value="FlammableSafe">Flammable / Alcohol Bunker</mat-option>
                    <mat-option value="CoolRoom">Cool Room (2-8°C)</mat-option>
                    <mat-option value="Ambient">Standard Ambient</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Min Temperature (°C)</mat-label>
                  <input matInput type="number" formControlName="temperatureMin" placeholder="15" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Max Temperature (°C)</mat-label>
                  <input matInput type="number" formControlName="temperatureMax" placeholder="25" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Min Humidity (%)</mat-label>
                  <input matInput type="number" formControlName="humidityMin" placeholder="30" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Max Humidity (%)</mat-label>
                  <input matInput type="number" formControlName="humidityMax" placeholder="60" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Min Stock</mat-label>
                  <input matInput type="number" formControlName="minStock" placeholder="10" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Max Stock</mat-label>
                  <input matInput type="number" formControlName="maxStock" placeholder="500" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Reorder Point</mat-label>
                  <input matInput type="number" formControlName="reorderPoint" placeholder="50" />
                </mat-form-field>
              </div>
            }

            <!-- Step 5: Review & Save with Item Preview Card (P3-25 & P3-28) -->
            @if (activeStep() === 4) {
              <div>
                <div class="item-summary-card" style="background:#f8fafc; border-left:4px solid var(--color-accent); padding:20px; border-radius:6px; margin-bottom:20px;">
                  <h4 style="margin-top:0; color:var(--color-brand);">Item Summary Preview</h4>
                  <div style="font-size:16px; margin-bottom:8px;">
                    <strong>{{ form.value.nameEn || 'Untitled Item' }}</strong>
                    @if (form.value.nameAr) { <span style="color:#64748b;">({{ form.value.nameAr }})</span> }
                  </div>
                  <div style="font-size:14px; color:#334155; line-height:1.7;">
                    <strong>Category:</strong> Finished Products · 
                    <strong>Brand:</strong> {{ form.value.brandId || 'Standard' }} · 
                    <strong>Product:</strong> {{ form.value.nameEn || '—' }} · 
                    <strong>Variant:</strong> {{ form.value.size || '100ml' }} · 
                    <strong>Tracking:</strong> {{ form.value.trackingMethod || 'Batch+Expiry' }} · 
                    <strong>Base UOM:</strong> {{ form.value.baseUomId || 'Piece' }}
                  </div>
                </div>

                @if (form.invalid) {
                  <div style="background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; padding:12px; border-radius:6px; margin-bottom:16px;">
                    ⚠️ Please fill all required fields before saving: SKU, Name (English), Category, Product Type, Base UOM, and Tracking Method.
                  </div>
                }

                <div style="margin-bottom:16px;">
                  <mat-checkbox formControlName="isDraft">Save as Draft (Item will not be published to active stock until published)</mat-checkbox>
                </div>
              </div>
            }

            <!-- Step 6 (Edit Mode only): Status Change with Reason & History (P3-27) -->
            @if (activeStep() === 5 && editingId()) {
              <div>
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:16px; margin-bottom:20px;">
                  <h4 style="margin-top:0;">Change Item Status</h4>
                  <div style="display:flex; gap:12px; align-items:center;">
                    <mat-form-field appearance="outline">
                      <mat-label>New Status</mat-label>
                      <mat-select [(value)]="newStatusSelected">
                        <mat-option value="Active">Active</mat-option>
                        <mat-option value="Inactive">Inactive</mat-option>
                      </mat-select>
                    </mat-form-field>
                    <mat-form-field appearance="outline" style="flex:1;">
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
                  <table class="master-data__table" style="width:100%;">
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
              <section style="padding:12px 0">
                <h3>Product variants</h3>
                <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
                  <mat-form-field appearance="outline"><mat-label>Variant SKU</mat-label><input matInput [value]="variantSku()" (input)="variantSku.set($any($event.target).value)" placeholder="Auto-suggested"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Size</mat-label><mat-select [value]="variantSize()" (selectionChange)="variantSize.set($event.value)"><mat-option value="30ml">30ml</mat-option><mat-option value="50ml">50ml</mat-option><mat-option value="75ml">75ml</mat-option><mat-option value="100ml">100ml</mat-option><mat-option value="200ml">200ml</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Concentration</mat-label><mat-select [value]="variantConcentration()" (selectionChange)="variantConcentration.set($event.value)"><mat-option value="Parfum">Parfum</mat-option><mat-option value="Eau de Parfum">Eau de Parfum</mat-option><mat-option value="Eau de Toilette">Eau de Toilette</mat-option><mat-option value="Eau de Cologne">Eau de Cologne</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Packaging</mat-label><mat-select [value]="variantPackaging()" (selectionChange)="variantPackaging.set($event.value)"><mat-option value="Standard">Standard</mat-option><mat-option value="Tester">Tester</mat-option><mat-option value="Gift Box">Gift Box</mat-option><mat-option value="Travel Size">Travel Size</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Barcode / scan</mat-label><input matInput [value]="variantBarcode()" (input)="variantBarcode.set($any($event.target).value)" (keydown.enter)="$event.preventDefault()"></mat-form-field>
                  <button mat-flat-button color="primary" type="button" (click)="addVariant()">Add variant</button>
                </div>
                <table class="master-data__table"><thead><tr><th>SKU</th><th>Size</th><th>Concentration</th><th>Packaging</th><th>Barcode</th><th>Status</th></tr></thead><tbody>
                  @for(v of variants();track v.id){<tr><td>{{v.variantSku}}</td><td>{{v.size}}</td><td>{{v.concentration}}</td><td>{{v.packagingType}}</td><td>{{v.barcode}}</td><td>{{v.status}}</td></tr>}
                </tbody></table>
              </section>
            }
            @if (activeStep() === 7 && editingId()) {
              <section style="padding:12px 0"><h3>Fragrance attributes</h3>
                <div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">
                  <mat-form-field appearance="outline"><mat-label>Family</mat-label><mat-select [(value)]="fragranceFamily"><mat-option value="Floral">Floral</mat-option><mat-option value="Woody">Woody</mat-option><mat-option value="Oriental">Oriental / Amber</mat-option><mat-option value="Fresh">Fresh</mat-option><mat-option value="Citrus">Citrus</mat-option><mat-option value="Gourmand">Gourmand</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Season</mat-label><mat-select [(value)]="fragranceSeason"><mat-option value="Spring">Spring</mat-option><mat-option value="Summer">Summer</mat-option><mat-option value="Fall">Fall</mat-option><mat-option value="Winter">Winter</mat-option><mat-option value="All Season">All season</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Occasion</mat-label><mat-select [(value)]="fragranceOccasion"><mat-option value="Daily">Daily</mat-option><mat-option value="Evening">Evening</mat-option><mat-option value="Formal">Formal</mat-option><mat-option value="Casual">Casual</mat-option><mat-option value="Special">Special occasion</mat-option></mat-select></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Description</mat-label><input matInput [(ngModel)]="fragranceDescription" [ngModelOptions]="{standalone:true}"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Top notes (comma-separated)</mat-label><input matInput [(ngModel)]="fragranceTopNotes" [ngModelOptions]="{standalone:true}" placeholder="Bergamot, Rose"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Middle notes</mat-label><input matInput [(ngModel)]="fragranceMiddleNotes" [ngModelOptions]="{standalone:true}"></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Base notes</mat-label><input matInput [(ngModel)]="fragranceBaseNotes" [ngModelOptions]="{standalone:true}"></mat-form-field>
                </div><button mat-flat-button color="primary" type="button" (click)="saveFragrance()">Save fragrance attributes</button>
              </section>
            }
            @if (activeStep() === 8 && editingId() && form.value.productType === 'Cosmetics') {
              <section style="padding:12px 0"><h3>Cosmetics attributes</h3><div class="form-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">
                <mat-form-field appearance="outline"><mat-label>Ingredients</mat-label><textarea matInput [(ngModel)]="cosmeticsIngredients" [ngModelOptions]="{standalone:true}"></textarea></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Skin type</mat-label><mat-select [(value)]="cosmeticsSkinType"><mat-option value="All">All</mat-option><mat-option value="Dry">Dry</mat-option><mat-option value="Oily">Oily</mat-option><mat-option value="Sensitive">Sensitive</mat-option><mat-option value="Combination">Combination</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Shade</mat-label><input matInput [(ngModel)]="cosmeticsShade" [ngModelOptions]="{standalone:true}"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>PAO (months)</mat-label><input matInput type="number" [(ngModel)]="cosmeticsPaoMonths" [ngModelOptions]="{standalone:true}"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Regulatory documents</mat-label><input matInput [(ngModel)]="cosmeticsDocuments" [ngModelOptions]="{standalone:true}"></mat-form-field>
              </div><button mat-flat-button color="primary" type="button" (click)="saveCosmetics()">Save cosmetics attributes</button></section>
            }

            <!-- Footer Pager & Save Actions -->
            <footer class="master-data__pager" style="margin-top:24px; display:flex; justify-content:space-between; align-items:center; border-top:1px solid #e2e8f0; padding-top:16px;">
              <div>
                @if (!editingId() && activeStep() > 0) {
                  <button mat-button type="button" (click)="activeStep.set(activeStep() - 1)">← Back</button>
                }
              </div>
              <div style="display:flex; gap:8px;">
                <button mat-button type="button" (click)="cancelForm()">Cancel</button>
                @if (!editingId() && activeStep() < 4) {
                  <button mat-flat-button color="primary" type="button" (click)="activeStep.set(activeStep() + 1)">Next Step →</button>
                } @else {
                  <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid">
                    {{ editingId() ? 'Save Changes' : (form.value.isDraft ? 'Save Draft' : 'Create Item') }}
                  </button>
                }
              </div>
            </footer>
          </form>
        </div>
      }
    </section>
  `
})
export class ItemsComponent implements OnInit {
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
    'Basic Information',
    'Product Details',
    'Inventory Settings',
    'Storage Settings',
    'Review & Save'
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
    this.form.reset({
      sku: '',
      nameEn: '',
      nameAr: '',
      description: '',
      categoryId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      productType: 'Perfume',
      productTypeId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      baseUomId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      trackingMethod: 'BatchExpiry',
      trackingMethodId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      storageType: 'AirConditioned',
      isDraft: false,
    });
    this.activeStep.set(0);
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
    const val = this.form.getRawValue() as any;
    const action$ = this.editingId()
      ? this.api.updateItem(this.editingId()!, val)
      : this.api.createItem(val);

    action$.subscribe({
      next: () => {
        this.isFormOpen.set(false);
        this.editingId.set(null);
        this.load();
      }
    });
  }

  deactivate(item: ItemDto) {
    if (confirm(`Deactivate ${item.sku}? Inventory history will be preserved.`)) {
      this.api.deactivateItem(item.id).subscribe(() => this.load());
    }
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
    this.toast.show('Import functionality: Select CSV or Excel catalog file according to PERFUMEX standard schema.');
  }
}
