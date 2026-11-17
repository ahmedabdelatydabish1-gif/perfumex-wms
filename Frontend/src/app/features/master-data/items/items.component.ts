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
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';

@Component({
  selector: 'app-items',
  imports: [ConfirmDialogComponent, 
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
        <div class="master-data__bulk-bar ui-s-831963a1">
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
              <strong>Category:</strong> {{ item.categoryName || 'Finished Products' }} · 
              <strong>Brand:</strong> {{ item.brandName || '—' }} · 
              <strong>Variant:</strong> {{ item.size || 'Standard' }} {{ item.concentration ? '(' + item.concentration + ')' : '' }} · 
              <strong>Tracking:</strong> {{ item.trackingMethodName || 'Batch + Expiry' }} · 
              <strong>Base UOM:</strong> {{ item.baseUomCode || 'Piece' }} · 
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
            <h2 class="ui-s-1386d503">{{ editingId() ? 'Edit Item: ' + form.value.sku : 'Create Item Wizard' }}</h2>
            <button mat-button type="button" (click)="cancelForm()">✕ Close</button>
          </div>

          <!-- Stepper Navigation for Wizard (P3-25) -->
          @if (!editingId()) {
            <nav class="master-data__steps ui-s-5e1b1d3a">
              @for (step of wizardSteps; track step; let i = $index) {
                <button mat-button type="button" [class.active-step]="activeStep() === i" (click)="activeStep.set(i)" [style.font-weight]="activeStep() === i ? 'bold' : 'normal'" [style.color]="activeStep() === i ? 'var(--color-brand)' : 'var(--color-muted)'">
                  Step {{ i + 1 }}: {{ step }}
                </button>
              }
            </nav>
          } @else {
            <!-- Tabbed navigation for Edit (P3-27) -->
            <nav class="master-data__steps ui-s-5e1b1d3a">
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
              <div class="form-grid ui-s-c5ffe379">
                <mat-form-field appearance="outline">
                  <mat-label>SKU (Unique)</mat-label>
                  <input class="ui-s-5f7abeb8" matInput formControlName="sku" [readonly]="!!editingId()" placeholder="e.g. DIOR-SAUV-100" />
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
              <div class="form-grid ui-s-c5ffe379">
                <mat-form-field appearance="outline">
                  <mat-label>Size / Volume</mat-label>
                  <input matInput formControlName="size" placeholder="e.g. 50ml, 100ml, 250g" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>Concentration</mat-label>
                  <input matInput formControlName="concentration" placeholder="e.g. Parfum, EDP, EDT, EDC" />
                </mat-form-field>

                <mat-form-field class="ui-s-b4526548" appearance="outline">
                  <mat-label>Description</mat-label>
                  <textarea matInput formControlName="description" rows="2" placeholder="Product description, scent notes, details..."></textarea>
                </mat-form-field>

                <!-- Conditional Perfume Fields (P3-26) -->
                @if (form.value.productType === 'Perfume' || form.value.productType === 'FragranceOil') {
                  <div class="ui-s-f46f3636">
                    <h4 class="ui-s-596a0b4e">🌸 Fragrance Attributes (Specialized)</h4>
                    <div class="ui-s-e467e11a">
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
                  <div class="ui-s-5e4e1d85">
                    <h4 class="ui-s-b791af6a">💄 Cosmetics Attributes</h4>
                    <div class="ui-s-e467e11a">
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
              <div class="form-grid ui-s-c5ffe379">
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
                  <div class="ui-s-0d55f66a">
                    <input matInput type="number" formControlName="lengthCm" placeholder="L" />
                    <input matInput type="number" formControlName="widthCm" placeholder="W" />
                    <input matInput type="number" formControlName="heightCm" placeholder="H" />
                  </div>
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
                <div class="item-summary-card ui-s-08546229">
                  <h4 class="ui-s-c33d33c0">Item Summary Preview</h4>
                  <div class="ui-s-001c2204">
                    <strong>{{ form.value.nameEn || 'Untitled Item' }}</strong>
                    @if (form.value.nameAr) { <span class="ui-s-d2abea56">({{ form.value.nameAr }})</span> }
                  </div>
                  <div class="ui-s-f256a7ed">
                    <strong>Category:</strong> Finished Products · 
                    <strong>Brand:</strong> {{ form.value.brandId || 'Standard' }} · 
                    <strong>Product:</strong> {{ form.value.nameEn || '—' }} · 
                    <strong>Variant:</strong> {{ form.value.size || '100ml' }} · 
                    <strong>Tracking:</strong> {{ form.value.trackingMethod || 'Batch+Expiry' }} · 
                    <strong>Base UOM:</strong> {{ form.value.baseUomId || 'Piece' }}
                  </div>
                </div>

                @if (form.invalid) {
                  <div class="ui-s-1d5ed02c">
                    ⚠️ Please fill all required fields before saving: SKU, Name (English), Category, Product Type, Base UOM, and Tracking Method.
                  </div>
                }

                <div class="ui-s-8e86974b">
                  <mat-checkbox formControlName="isDraft">Save as Draft (Item will not be published to active stock until published)</mat-checkbox>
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
              <section class="ui-s-de1f41bc"><h3>Fragrance attributes</h3>
                <div class="form-grid ui-s-b6cf4042">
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
              <section class="ui-s-de1f41bc"><h3>Cosmetics attributes</h3><div class="form-grid ui-s-b6cf4042">
                <mat-form-field appearance="outline"><mat-label>Ingredients</mat-label><textarea matInput [(ngModel)]="cosmeticsIngredients" [ngModelOptions]="{standalone:true}"></textarea></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Skin type</mat-label><mat-select [(value)]="cosmeticsSkinType"><mat-option value="All">All</mat-option><mat-option value="Dry">Dry</mat-option><mat-option value="Oily">Oily</mat-option><mat-option value="Sensitive">Sensitive</mat-option><mat-option value="Combination">Combination</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Shade</mat-label><input matInput [(ngModel)]="cosmeticsShade" [ngModelOptions]="{standalone:true}"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>PAO (months)</mat-label><input matInput type="number" [(ngModel)]="cosmeticsPaoMonths" [ngModelOptions]="{standalone:true}"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Regulatory documents</mat-label><input matInput [(ngModel)]="cosmeticsDocuments" [ngModelOptions]="{standalone:true}"></mat-form-field>
              </div><button mat-flat-button color="primary" type="button" (click)="saveCosmetics()">Save cosmetics attributes</button></section>
            }

            <!-- Footer Pager & Save Actions -->
            <footer class="master-data__pager ui-s-5142ab0c">
              <div>
                @if (!editingId() && activeStep() > 0) {
                  <button mat-button type="button" (click)="activeStep.set(activeStep() - 1)">← Back</button>
                }
              </div>
              <div class="ui-s-38861b51">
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

    <app-confirm-dialog
      [open]="pendingDeactivateItem() !== null"
      [action]="'deactivate'"
      (confirmed)="confirmDeactivateItem()"
      (cancelled)="pendingDeactivateItem.set(null)"
    />
  `
})
export class ItemsComponent implements OnInit {
  readonly pendingDeactivateItem = signal<ItemDto | null>(null);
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
    this.toast.show('Import functionality: Select CSV or Excel catalog file according to PERFUMEX standard schema.');
  }
}
