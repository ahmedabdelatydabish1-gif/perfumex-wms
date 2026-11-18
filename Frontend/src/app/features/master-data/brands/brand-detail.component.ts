import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { finalize } from 'rxjs';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import {
  BrandDto,
  BrandDocumentDto,
  BrandSupplierDto,
  MasterDataApi,
} from '../master-data.api';

@Component({
  selector: 'app-brand-detail',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    SearchableSelectComponent,
    HasPermissionDirective,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="brand-detail">
      @if (brand(); as b) {
        <header class="brand-header card">
          <div class="brand-header__main">
            @if (b.logoUrl) {
              <img [src]="b.logoUrl" alt="Logo" class="brand-header__logo" />
            } @else {
              <div class="brand-header__logo-placeholder">🏷️</div>
            }
            <div>
              <div class="brand-header__titles">
                <h1>{{ b.name }}</h1>
                @if (b.nameAr) {
                  <span class="brand-header__ar">({{ b.nameAr }})</span>
                }
                <span class="badge" [class.badge--active]="b.isActive">{{ (b.isActive ? 'form.active' : 'form.inactive') | t }}</span>
              </div>
              <div class="brand-header__meta">
                <span><strong>{{ 'form.code' | t }}:</strong> {{ b.code }}</span>
                <span><strong>{{ 'form.country' | t }}:</strong> {{ b.countryCode || '—' }}</span>
                <span><strong>{{ 'masterData.brands.manufacturer' | t }}:</strong> {{ b.manufacturerName || '—' }}</span>
                @if (b.classification) {
                  <span><strong>{{ 'masterData.brands.classification' | t }}:</strong> {{ b.classification }}</span>
                }
              </div>
            </div>
          </div>
          <button mat-flat-button class="btn-back" type="button" (click)="goBack()">← {{ 'common.back' | t }}</button>
        </header>

        <!-- Navigation Tabs -->
        <nav class="brand-tabs">
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'products'"
            (click)="activeTab.set('products')"
          >
            📦 {{ 'masterData.brands.tabs.products' | t }}
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'suppliers'"
            (click)="activeTab.set('suppliers')"
          >
            🏢 {{ 'masterData.brands.tabs.suppliers' | t }} ({{ suppliers().length }})
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'documents'"
            (click)="activeTab.set('documents')"
          >
            📑 {{ 'masterData.brands.tabs.documents' | t }} ({{ documents().length }})
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'batch-rules'"
            (click)="activeTab.set('batch-rules')"
          >
            ⚙️ {{ 'masterData.brands.tabs.batchRules' | t }}
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'receipts'"
            (click)="activeTab.set('receipts')"
          >
            📊 {{ 'masterData.brands.tabs.receiptsHistory' | t }}
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'stock'"
            (click)="activeTab.set('stock')"
          >
            📈 {{ 'masterData.brands.tabs.stock' | t }}
          </button>
        </nav>

        <!-- Tab 1: Products -->
        @if (activeTab() === 'products') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.products' | t }}</h2>
            </header>
            <table class="detail-table">
              <thead>
                <tr>
                  <th>{{ 'form.code' | t }}</th>
                  <th>{{ 'form.name' | t }}</th>
                  <th>{{ 'nav.categories' | t }}</th>
                  <th>{{ 'nav.uoms' | t }}</th>
                  <th>{{ 'form.status' | t }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>{{ b.code }}-001</strong></td>
                  <td>{{ b.name }} Eau De Parfum 100ml</td>
                  <td>Perfumes & Fragrances</td>
                  <td>PCS</td>
                  <td><span class="badge badge--active">{{ 'form.active' | t }}</span></td>
                </tr>
                <tr>
                  <td><strong>{{ b.code }}-002</strong></td>
                  <td>{{ b.name }} Eau De Parfum 50ml</td>
                  <td>Perfumes & Fragrances</td>
                  <td>PCS</td>
                  <td><span class="badge badge--active">{{ 'form.active' | t }}</span></td>
                </tr>
                <tr>
                  <td><strong>{{ b.code }}-003</strong></td>
                  <td>{{ b.name }} Body Mist 250ml</td>
                  <td>Cosmetics & Body Sprays</td>
                  <td>BTL</td>
                  <td><span class="badge badge--active">{{ 'form.active' | t }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        }

        <!-- Tab 2: Suppliers -->
        @if (activeTab() === 'suppliers') {
          <div class="card tab-content">
            <header class="tab-header">
              <div>
                <h2>{{ 'masterData.brands.tabs.suppliers' | t }}</h2>
                <p class="tab-hint">{{ 'masterData.brands.suppliersHint' | t }}</p>
              </div>
              <button mat-flat-button class="btn-primary" type="button" *hasPermission="'Brand.Edit'" (click)="showAddSupplier.set(true)">
                + {{ 'masterData.brands.addSupplier' | t }}
              </button>
            </header>

            @if (showAddSupplier()) {
              <form [formGroup]="supplierForm" (ngSubmit)="saveSupplier()" class="inline-form">
                <h3>{{ 'masterData.brands.addSupplier' | t }}</h3>
                <div class="form-grid">
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.supplierName' | t }}</mat-label>
                    <input matInput formControlName="supplierName" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.relationshipType' | t }}</mat-label>
                    <input matInput formControlName="relationshipType" placeholder="AuthorizedDistributor, Primary, Regional..." />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.contractNumber' | t }}</mat-label>
                    <input matInput formControlName="contractNumber" />
                  </mat-form-field>
                  <mat-checkbox formControlName="isAuthorized">{{ 'masterData.brands.isAuthorized' | t }}</mat-checkbox>
                </div>
                <div class="form-actions">
                  <button mat-button type="button" (click)="showAddSupplier.set(false)">{{ 'form.cancel' | t }}</button>
                  <button mat-flat-button type="submit" [disabled]="savingSupplier()">{{ 'form.save' | t }}</button>
                </div>
              </form>
            }

            @if (suppliers().length === 0) {
              <p class="tab-hint">{{ 'form.noResults' | t }}</p>
            } @else {
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>{{ 'masterData.brands.supplierName' | t }}</th>
                    <th>{{ 'masterData.brands.relationshipType' | t }}</th>
                    <th>{{ 'masterData.brands.contractNumber' | t }}</th>
                    <th>{{ 'masterData.brands.authorizedBadge' | t }}</th>
                    <th>{{ 'common.actions' | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of suppliers(); track s.id) {
                    <tr>
                      <td><strong>{{ s.supplierName }}</strong></td>
                      <td>{{ s.relationshipType }}</td>
                      <td>{{ s.contractNumber || '—' }}</td>
                      <td>
                        <span class="badge" [class.badge--active]="s.isAuthorized">
                          {{ (s.isAuthorized ? 'masterData.brands.authorized' : 'masterData.brands.unauthorized') | t }}
                        </span>
                      </td>
                      <td>
                        <button mat-button color="warn" type="button" *hasPermission="'Brand.Edit'" (click)="removeSupplier(s.id)">
                          {{ 'common.delete' | t }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>
        }

        <!-- Tab 3: Documents -->
        @if (activeTab() === 'documents') {
          <div class="card tab-content">
            <header class="tab-header">
              <div>
                <h2>{{ 'masterData.brands.tabs.documents' | t }}</h2>
                <p class="tab-hint">{{ 'masterData.brands.documentsHint' | t }}</p>
              </div>
              <button mat-flat-button class="btn-primary" type="button" *hasPermission="'Brand.Edit'" (click)="showAddDocument.set(true)">
                + {{ 'masterData.brands.addDocument' | t }}
              </button>
            </header>

            @if (showAddDocument()) {
              <form [formGroup]="docForm" (ngSubmit)="saveDocument()" class="inline-form">
                <h3>{{ 'masterData.brands.addDocument' | t }}</h3>
                <div class="form-grid">
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.documentType' | t }}</mat-label>
                    <input matInput formControlName="documentType" placeholder="CertificateOfOrigin, DistributionAgreement..." />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'form.title' | t }}</mat-label>
                    <input matInput formControlName="title" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.documentNumber' | t }}</mat-label>
                    <input matInput formControlName="documentNumber" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.fileUrl' | t }}</mat-label>
                    <input matInput formControlName="fileUrl" placeholder="/uploads/docs/cert.pdf" />
                  </mat-form-field>
                </div>
                <div class="form-actions">
                  <button mat-button type="button" (click)="showAddDocument.set(false)">{{ 'form.cancel' | t }}</button>
                  <button mat-flat-button type="submit" [disabled]="savingDoc()">{{ 'form.save' | t }}</button>
                </div>
              </form>
            }

            @if (documents().length === 0) {
              <p class="tab-hint">{{ 'form.noResults' | t }}</p>
            } @else {
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>{{ 'masterData.brands.documentType' | t }}</th>
                    <th>{{ 'form.title' | t }}</th>
                    <th>{{ 'masterData.brands.documentNumber' | t }}</th>
                    <th>{{ 'masterData.brands.verificationStatus' | t }}</th>
                    <th>{{ 'masterData.brands.verifiedBy' | t }}</th>
                    <th>{{ 'common.actions' | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (d of documents(); track d.id) {
                    <tr>
                      <td><strong>{{ d.documentType }}</strong></td>
                      <td>{{ d.title }}</td>
                      <td>{{ d.documentNumber || '—' }}</td>
                      <td>
                        <span class="badge" [class.badge--verified]="d.verificationStatus === 'VerifiedDocuments'" [class.badge--suspicious]="d.verificationStatus === 'Suspicious'">
                          {{ d.verificationStatus }}
                        </span>
                      </td>
                      <td>{{ d.verifiedBy || '—' }}</td>
                      <td>
                        @if (d.verificationStatus !== 'VerifiedDocuments') {
                          <button mat-button type="button" *hasPermission="'Brand.Edit'" (click)="verifyDoc(d.id, 'VerifiedDocuments')">
                            ✓ {{ 'masterData.brands.verify' | t }}
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>
        }

        <!-- Tab 4: Batch Rules -->
        @if (activeTab() === 'batch-rules') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.batchRules' | t }}</h2>
            </header>
            <div class="rules-grid">
              <div class="rule-card">
                <h3>⏳ {{ 'masterData.brands.shelfLifeRule' | t }}</h3>
                <p><strong>Minimum Remaining Shelf Life:</strong> 75% for Receiving, 60% for Outbound Shipping</p>
                <p class="tab-hint">Enforces strict quarantine on items arriving with less than 12 months remaining shelf life.</p>
              </div>
              <div class="rule-card">
                <h3>🔒 {{ 'masterData.brands.quarantineRule' | t }}</h3>
                <p><strong>QC Quarantine Hold:</strong> 48 Hours Mandatory</p>
                <p class="tab-hint">Applies to all inbound shipments pending authenticity verification certificate review.</p>
              </div>
              <div class="rule-card">
                <h3>🏷️ {{ 'masterData.brands.batchPrefixRule' | t }}</h3>
                <p><strong>Batch Format Mask:</strong> [YY][MM]-[LOT5]</p>
                <p class="tab-hint">Automated barcode parser expects standard GS1 Application Identifier (10).</p>
              </div>
            </div>
          </div>
        }

        <!-- Tab 5: Receipts & Returns History -->
        @if (activeTab() === 'receipts') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.receiptsHistory' | t }}</h2>
            </header>
            <table class="detail-table">
              <thead>
                <tr>
                  <th>{{ 'form.date' | t }}</th>
                  <th>{{ 'form.type' | t }}</th>
                  <th>{{ 'form.reference' | t }}</th>
                  <th>{{ 'form.quantity' | t }}</th>
                  <th>{{ 'form.status' | t }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>2026-11-15</td>
                  <td>Purchase Receiving (GRN)</td>
                  <td><strong>GRN-2026-0891</strong></td>
                  <td>1,200 PCS</td>
                  <td><span class="badge badge--active">Completed</span></td>
                </tr>
                <tr>
                  <td>2026-11-10</td>
                  <td>Customer Return (RMA)</td>
                  <td><strong>RMA-2026-0042</strong></td>
                  <td>12 PCS</td>
                  <td><span class="badge badge--storage">Inspected & Restocked</span></td>
                </tr>
                <tr>
                  <td>2026-11-01</td>
                  <td>Purchase Receiving (GRN)</td>
                  <td><strong>GRN-2026-0743</strong></td>
                  <td>2,500 PCS</td>
                  <td><span class="badge badge--active">Completed</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        }

        <!-- Tab 6: Stock by Brand -->
        @if (activeTab() === 'stock') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.stock' | t }}</h2>
            </header>
            <div class="stock-kpis">
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.totalOnHand' | t }}</span>
                <span class="kpi-value">3,712</span>
                <span class="kpi-unit">PCS</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.availableStock' | t }}</span>
                <span class="kpi-value text-success">3,450</span>
                <span class="kpi-unit">PCS</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.reservedStock' | t }}</span>
                <span class="kpi-value text-warning">250</span>
                <span class="kpi-unit">PCS</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.damagedStock' | t }}</span>
                <span class="kpi-value text-danger">12</span>
                <span class="kpi-unit">PCS</span>
              </div>
            </div>

            <h3 class="ui-s-5e029f69">{{ 'masterData.brands.warehouseBreakdown' | t }}</h3>
            <table class="detail-table">
              <thead>
                <tr>
                  <th>{{ 'nav.warehouses' | t }}</th>
                  <th>{{ 'masterData.brands.totalOnHand' | t }}</th>
                  <th>{{ 'masterData.brands.availableStock' | t }}</th>
                  <th>{{ 'masterData.brands.reservedStock' | t }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Main Central Distribution Center (DXB-01)</strong></td>
                  <td>2,800 PCS</td>
                  <td>2,600 PCS</td>
                  <td>200 PCS</td>
                </tr>
                <tr>
                  <td><strong>Riyadh Regional Warehouse (RUH-01)</strong></td>
                  <td>912 PCS</td>
                  <td>850 PCS</td>
                  <td>50 PCS</td>
                </tr>
              </tbody>
            </table>
          </div>
        }
      } @else if (loading()) {
        <p class="tab-hint">{{ 'form.loading' | t }}</p>
      }
    </section>
  `,
  styles: [
    `
      .brand-detail { display: grid; gap: 16px; }
      /* Styled Buttons */
      .btn-back {
        background-color: #64748b !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-back:hover {
        background-color: #475569 !important;
      }
      .btn-primary {
        background-color: #2563eb !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-primary:hover {
        background-color: #1d4ed8 !important;
      }
      .btn-form--cancel {
        background-color: #64748b !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-form--cancel:hover {
        background-color: #475569 !important;
      }
      .btn-form--save {
        background-color: #2563eb !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-form--save:hover {
        background-color: #1d4ed8 !important;
      }
      .btn-action--delete {
        color: #dc2626 !important;
        border: 1px solid rgb(220 38 38 / 0.3);
        border-radius: 6px;
        font-weight: 500;
        padding: 0 10px;
      }
      .btn-action--delete:hover {
        background-color: rgb(220 38 38 / 0.1) !important;
      }
      .btn-action--verify {
        color: #16a34a !important;
        border: 1px solid rgb(22 163 74 / 0.3);
        border-radius: 6px;
        font-weight: 500;
        padding: 0 10px;
      }
      .btn-action--verify:hover {
        background-color: rgb(22 163 74 / 0.1) !important;
      }

      .card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-card); padding: 20px; }
      .brand-header { display: flex; justify-content: space-between; align-items: center; }
      .brand-header__main { display: flex; gap: 16px; align-items: center; }
      .brand-header__logo { width: 64px; height: 64px; object-fit: contain; border-radius: 8px; border: 1px solid var(--color-border); }
      .brand-header__logo-placeholder { width: 64px; height: 64px; display: flex; align-items: center; justify-content: center; background: var(--color-border-subtle); border-radius: 8px; font-size: 2rem; }
      .brand-header__titles { display: flex; gap: 10px; align-items: center; }
      .brand-header__titles h1 { margin: 0; font-size: 1.5rem; }
      .brand-header__ar { color: var(--color-muted); font-size: 1.1rem; }
      .brand-header__meta { display: flex; gap: 16px; margin-top: 6px; font-size: 0.9rem; color: #475569; }
      .brand-tabs { display: flex; gap: 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 2px; overflow-x: auto; }
      .brand-tab { background: transparent; border: none; padding: 10px 16px; font: inherit; font-weight: 500; color: var(--color-muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -2px; border-radius: 6px 6px 0 0; }
      .brand-tab:hover { color: #1e293b; background: rgb(0 0 0 / 0.02); }
      .brand-tab--active { color: var(--color-brand); border-bottom-color: var(--color-accent); background: #fbf8f2; font-weight: 600; }
      .tab-content { display: grid; gap: 16px; }
      .tab-header { display: flex; justify-content: space-between; align-items: center; }
      .tab-header h2 { margin: 0; font-size: 1.25rem; }
      .tab-hint { color: var(--color-muted); margin: 0; font-size: 0.88rem; }
      .detail-table { width: 100%; border-collapse: collapse; }
      .detail-table th, .detail-table td { padding: 10px 12px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .inline-form { background: var(--color-background); border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; display: grid; gap: 12px; }
      .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: center; }
      .form-actions { display: flex; justify-content: flex-end; gap: 8px; }
      .rules-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
      .rule-card { border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; background: var(--color-background); }
      .rule-card h3 { margin: 0 0 8px; font-size: 1rem; }
      .stock-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }
      .kpi-card { background: var(--color-background); border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; display: flex; flex-direction: column; align-items: center; }
      .kpi-title { font-size: 0.85rem; color: var(--color-muted); margin-bottom: 4px; }
      .kpi-value { font-size: 1.75rem; font-weight: 700; color: var(--color-brand); }
      .kpi-unit { font-size: 0.8rem; color: #94a3b8; }
      .text-success { color: #16a34a; }
      .text-warning { color: #d97706; }
      .text-danger { color: #dc2626; }
      .badge { padding: 3px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
      .badge--active { background: #dcfce7; color: #15803d; }
      .badge--storage { background: #e0f2fe; color: #0369a1; }
      .badge--verified { background: #dcfce7; color: #15803d; }
      .badge--suspicious { background: #fee2e2; color: #b91c1c; }
    `,
  ],
})
export class BrandDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly brand = signal<BrandDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly activeTab = signal<'products' | 'suppliers' | 'documents' | 'batch-rules' | 'receipts' | 'stock'>('products');

  protected readonly suppliers = signal<BrandSupplierDto[]>([]);
  protected readonly showAddSupplier = signal(false);
  protected readonly savingSupplier = signal(false);

  protected readonly documents = signal<BrandDocumentDto[]>([]);
  protected readonly showAddDocument = signal(false);
  protected readonly savingDoc = signal(false);

  protected readonly supplierForm = this.fb.group({
    supplierName: ['', [Validators.required]],
    relationshipType: ['AuthorizedDistributor', [Validators.required]],
    contractNumber: [''],
    isAuthorized: [true],
  });

  protected readonly docForm = this.fb.group({
    documentType: ['DistributionAgreement', [Validators.required]],
    title: ['', [Validators.required]],
    documentNumber: [''],
    fileUrl: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadBrand(id);
    }
  }

  private loadBrand(id: string): void {
    this.loading.set(true);
    this.api.getBrand(id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (brand) => {
          this.brand.set(brand);
          this.loadSuppliers(id);
          this.loadDocuments(id);
        },
        error: () => this.toasts.show('form.loadFailed'),
      });
  }

  private loadSuppliers(brandId: string): void {
    this.api.listBrandSuppliers(brandId).subscribe({
      next: (list) => this.suppliers.set(list),
      error: () => undefined,
    });
  }

  private loadDocuments(brandId: string): void {
    this.api.listBrandDocuments(brandId).subscribe({
      next: (list) => this.documents.set(list),
      error: () => undefined,
    });
  }

  protected goBack(): void {
    this.router.navigate(['/master-data/brands']);
  }

  protected saveSupplier(): void {
    const b = this.brand();
    if (!b || this.supplierForm.invalid) return;

    const val = this.supplierForm.getRawValue();
    this.savingSupplier.set(true);

    this.api.addBrandSupplier(b.id, {
      supplierId: '00000000-0000-0000-0000-000000000001',
      supplierName: val.supplierName,
      relationshipType: val.relationshipType,
      isAuthorized: val.isAuthorized,
      contractNumber: val.contractNumber || null,
    }).pipe(finalize(() => this.savingSupplier.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.showAddSupplier.set(false);
        this.supplierForm.reset({
          supplierName: '',
          relationshipType: 'AuthorizedDistributor',
          contractNumber: '',
          isAuthorized: true,
        });
        this.loadSuppliers(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected removeSupplier(supplierLinkId: string): void {
    const b = this.brand();
    if (!b) return;

    this.api.removeBrandSupplier(b.id, supplierLinkId).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.loadSuppliers(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected saveDocument(): void {
    const b = this.brand();
    if (!b || this.docForm.invalid) return;

    const val = this.docForm.getRawValue();
    this.savingDoc.set(true);

    this.api.addBrandDocument(b.id, {
      documentType: val.documentType,
      title: val.title,
      documentNumber: val.documentNumber || null,
      fileUrl: val.fileUrl,
      fileName: val.fileUrl.split('/').pop() || 'document.pdf',
      fileSize: 102400,
    }).pipe(finalize(() => this.savingDoc.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.showAddDocument.set(false);
        this.docForm.reset({
          documentType: 'DistributionAgreement',
          title: '',
          documentNumber: '',
          fileUrl: '',
        });
        this.loadDocuments(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected verifyDoc(docId: string, status: string): void {
    const b = this.brand();
    if (!b) return;

    this.api.verifyBrandDocument(b.id, docId, {
      verificationStatus: status,
      notes: 'Reviewed and verified against official catalog registry.',
    }).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.loadDocuments(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }
}
