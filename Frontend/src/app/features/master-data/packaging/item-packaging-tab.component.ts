import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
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
  ItemUomConversionDto,
  MasterDataApi,
  PackagingDefinitionDto,
} from '../master-data.api';

@Component({
  selector: 'app-item-packaging-tab',
  imports: [
    FormsModule,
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
    <section class="packaging-tab">
      <header class="tab-header">
        <div>
          <h2>{{ 'masterData.packaging.title' | t }}</h2>
          <p class="tab-hint">{{ 'masterData.packaging.subtitle' | t }}</p>
        </div>
      </header>

      <!-- Live Conversion Calculator Preview -->
      <div class="calculator-card card">
        <div class="calculator-card__header">
          <h3>⚡ {{ 'masterData.packaging.calculatorTitle' | t }}</h3>
          <span class="calculator-badge">{{ 'masterData.packaging.livePreview' | t }}</span>
        </div>
        <div class="calc-row">
          <mat-form-field appearance="outline" class="calc-qty">
            <mat-label>{{ 'masterData.packaging.qty' | t }}</mat-label>
            <input matInput type="number" [value]="calcQty()" (input)="onCalcQtyChange($event)" />
          </mat-form-field>

          <app-searchable-select
            lookup="uoms"
            [label]="'masterData.packaging.fromUom' | t"
            [ngModel]="calcFromUomId()"
            (ngModelChange)="calcFromUomId.set($event ?? ''); updateLivePreview()"
          />

          <span class="calc-arrow">➔</span>

          <app-searchable-select
            lookup="uoms"
            [label]="'masterData.packaging.toUom' | t"
            [ngModel]="calcToUomId()"
            (ngModelChange)="calcToUomId.set($event ?? ''); updateLivePreview()"
          />
        </div>

        <div class="calc-result-banner">
          <span class="calc-formula">
            <strong>{{ livePreviewSummary() }}</strong>
          </span>
        </div>
      </div>

      <!-- Section 1: Packaging Definitions (Level 1 to 4) -->
      <div class="card">
        <div class="section-header">
          <div>
            <h3>📦 {{ 'masterData.packaging.definitions' | t }}</h3>
            <p class="tab-hint">{{ 'masterData.packaging.definitionsHint' | t }}</p>
          </div>
          <button mat-flat-button type="button" *hasPermission="'Item.Edit'" (click)="showAddPkg.set(true)">
            + {{ 'masterData.packaging.addLevel' | t }}
          </button>
        </div>

        @if (showAddPkg()) {
          <form [formGroup]="pkgForm" (ngSubmit)="savePackaging()" class="inline-form">
            <h4>{{ 'masterData.packaging.addLevel' | t }}</h4>
            <div class="form-grid">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.level' | t }}</mat-label>
                <input matInput type="number" formControlName="level" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.levelName' | t }}</mat-label>
                <input matInput formControlName="levelName" placeholder="Unit, Inner Box, Carton, Pallet" />
              </mat-form-field>

              <app-searchable-select
                lookup="uoms"
                [label]="'nav.uoms' | t"
                formControlName="uomId"
              />

              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.qtyInBase' | t }}</mat-label>
                <input matInput type="number" formControlName="quantityInBaseUom" />
              </mat-form-field>
            </div>

            <div class="form-grid">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.barcode' | t }}</mat-label>
                <input matInput formControlName="barcode" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.dimensions' | t }} (L×W×H cm)</mat-label>
                <input matInput formControlName="dimensions" placeholder="e.g. 40x30x25" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.grossWeight' | t }} (kg)</mat-label>
                <input matInput type="number" formControlName="grossWeightKg" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.maxStacking' | t }}</mat-label>
                <input matInput type="number" formControlName="maxStacking" />
              </mat-form-field>
            </div>

            <div class="form-actions">
              <button mat-button type="button" (click)="showAddPkg.set(false)">{{ 'form.cancel' | t }}</button>
              <button mat-flat-button type="submit" [disabled]="savingPkg()">{{ 'form.save' | t }}</button>
            </div>
          </form>
        }

        <table class="detail-table">
          <thead>
            <tr>
              <th>{{ 'masterData.packaging.level' | t }}</th>
              <th>{{ 'masterData.packaging.levelName' | t }}</th>
              <th>{{ 'nav.uoms' | t }}</th>
              <th>{{ 'masterData.packaging.qtyInBase' | t }}</th>
              <th>{{ 'masterData.packaging.barcode' | t }}</th>
              <th>{{ 'masterData.packaging.grossWeight' | t }}</th>
              <th>{{ 'masterData.packaging.maxStacking' | t }}</th>
              <th>{{ 'common.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (p of packagingList(); track p.id) {
              <tr>
                <td><strong>L{{ p.level }}</strong></td>
                <td>{{ p.levelName }}</td>
                <td><span class="badge badge--storage">{{ p.uomCode || p.levelName }}</span></td>
                <td><strong>{{ p.quantityInBaseUom }}</strong> units</td>
                <td><code>{{ p.barcode || '—' }}</code></td>
                <td>{{ p.grossWeightKg ? p.grossWeightKg + ' kg' : '—' }}</td>
                <td>{{ p.maxStacking ? p.maxStacking + ' layers' : '—' }}</td>
                <td>
                  <button mat-button color="warn" type="button" *hasPermission="'Item.Edit'" (click)="deletePkg(p.id)">
                    {{ 'common.delete' | t }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Section 2: SKU UOM Conversions -->
      <div class="card">
        <div class="section-header">
          <div>
            <h3>⚖️ {{ 'masterData.packaging.conversions' | t }}</h3>
            <p class="tab-hint">{{ 'masterData.packaging.conversionsHint' | t }}</p>
          </div>
          <button mat-flat-button type="button" *hasPermission="'Item.Edit'" (click)="showAddConv.set(true)">
            + {{ 'masterData.packaging.addConversion' | t }}
          </button>
        </div>

        @if (showAddConv()) {
          <form [formGroup]="convForm" (ngSubmit)="saveConversion()" class="inline-form">
            <h4>{{ 'masterData.packaging.addConversion' | t }}</h4>
            <div class="form-grid">
              <app-searchable-select
                lookup="uoms"
                [label]="'masterData.packaging.fromUom' | t"
                formControlName="fromUomId"
              />

              <app-searchable-select
                lookup="uoms"
                [label]="'masterData.packaging.toUom' | t"
                formControlName="toUomId"
              />

              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.packaging.factor' | t }}</mat-label>
                <input matInput type="number" formControlName="conversionFactor" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>{{ 'form.notes' | t }}</mat-label>
                <input matInput formControlName="notes" />
              </mat-form-field>
            </div>
            <div class="form-actions">
              <button mat-button type="button" (click)="showAddConv.set(false)">{{ 'form.cancel' | t }}</button>
              <button mat-flat-button type="submit" [disabled]="savingConv()">{{ 'form.save' | t }}</button>
            </div>
          </form>
        }

        <table class="detail-table">
          <thead>
            <tr>
              <th>{{ 'masterData.packaging.fromUom' | t }}</th>
              <th>{{ 'masterData.packaging.conversionRule' | t }}</th>
              <th>{{ 'masterData.packaging.toUom' | t }}</th>
              <th>{{ 'form.notes' | t }}</th>
              <th>{{ 'form.status' | t }}</th>
              <th>{{ 'common.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (c of conversions(); track c.id) {
              <tr>
                <td><strong>1 {{ c.fromUomCode }}</strong></td>
                <td>= {{ c.conversionFactor }} ×</td>
                <td><strong>{{ c.toUomCode }}</strong></td>
                <td>{{ c.notes || '—' }}</td>
                <td><span class="badge badge--active">{{ (c.isActive ? 'form.active' : 'form.inactive') | t }}</span></td>
                <td>
                  <button mat-button color="warn" type="button" *hasPermission="'Item.Edit'" (click)="deleteConv(c.id)">
                    {{ 'common.delete' | t }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [
    `
      .packaging-tab { display: grid; gap: 20px; }
      .card { background: #fff; border: 1px solid rgb(0 0 0 / 0.08); border-radius: 12px; padding: 20px; }
      .tab-header { display: flex; justify-content: space-between; align-items: center; }
      .tab-header h2 { margin: 0; font-size: 1.35rem; }
      .tab-hint { color: var(--color-muted); margin: 4px 0 0; font-size: 0.88rem; }
      .section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
      .section-header h3 { margin: 0; font-size: 1.15rem; }
      .calculator-card { background: linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%); border-color: #bae6fd; }
      .calculator-card__header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
      .calculator-card__header h3 { margin: 0; font-size: 1.15rem; color: var(--color-brand); }
      .calculator-badge { background: var(--color-brand); color: #fff; padding: 2px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
      .calc-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
      .calc-qty { max-width: 140px; }
      .calc-arrow { font-size: 1.5rem; color: var(--color-accent); }
      .calc-result-banner { margin-top: 12px; padding: 12px 16px; background: #fff; border: 1px solid #bae6fd; border-radius: 8px; font-size: 1.2rem; color: var(--color-brand); }
      .detail-table { width: 100%; border-collapse: collapse; }
      .detail-table th, .detail-table td { padding: 10px 12px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .inline-form { background: var(--color-background); border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; display: grid; gap: 12px; margin-bottom: 16px; }
      .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; align-items: center; }
      .form-actions { display: flex; justify-content: flex-end; gap: 8px; }
      .badge { padding: 3px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
      .badge--active { background: #dcfce7; color: #15803d; }
      .badge--storage { background: #e0f2fe; color: var(--color-brand); }
    `,
  ],
})
export class ItemPackagingTabComponent implements OnInit {
  readonly itemId = input<string>('00000000-0000-0000-0000-000000000001');

  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly conversions = signal<ItemUomConversionDto[]>([]);
  protected readonly packagingList = signal<PackagingDefinitionDto[]>([]);

  protected readonly showAddConv = signal(false);
  protected readonly savingConv = signal(false);
  protected readonly showAddPkg = signal(false);
  protected readonly savingPkg = signal(false);

  // Live calculator state
  protected readonly calcQty = signal<number>(5);
  protected readonly calcFromUomId = signal<string>('');
  protected readonly calcToUomId = signal<string>('');
  protected readonly livePreviewSummary = signal<string>('5 Cartons = 60 Units (1 Carton = 12 Units)');

  protected readonly convForm = this.fb.group({
    fromUomId: ['', [Validators.required]],
    toUomId: ['', [Validators.required]],
    conversionFactor: [12, [Validators.required, Validators.min(0.0001)]],
    notes: ['Standard Master Carton'],
  });

  protected readonly pkgForm = this.fb.group({
    level: [3, [Validators.required, Validators.min(1)]],
    levelName: ['Outer Carton', [Validators.required]],
    uomId: ['', [Validators.required]],
    quantityInBaseUom: [12, [Validators.required, Validators.min(0.0001)]],
    barcode: ['6291100012345'],
    dimensions: ['40x30x25'],
    grossWeightKg: [6.5],
    maxStacking: [5],
  });

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    const id = this.itemId();
    this.api.getItemConversions(id).subscribe({
      next: (list) => this.conversions.set(list),
      error: () => this.conversions.set([]),
    });

    this.api.getItemPackaging(id).subscribe({
      next: (list) => this.packagingList.set(list),
      error: () => this.packagingList.set([]),
    });
  }

  protected onCalcQtyChange(event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value) || 0;
    this.calcQty.set(val);
    this.updateLivePreview();
  }

  protected updateLivePreview(): void {
    const qty = this.calcQty();
    const factor = 12; // 1 carton = 12 pieces
    const total = qty * factor;
    this.livePreviewSummary.set(`${qty} Cartons = ${total} Units (1 Carton = ${factor} Units)`);
  }

  protected saveConversion(): void {
    if (this.convForm.invalid) return;
    const val = this.convForm.getRawValue();
    this.savingConv.set(true);

    this.api.createItemConversion(this.itemId(), {
      fromUomId: val.fromUomId || '00000000-0000-0000-0000-000000000001',
      toUomId: val.toUomId || '00000000-0000-0000-0000-000000000002',
      conversionFactor: val.conversionFactor,
      notes: val.notes || null,
    }).pipe(finalize(() => this.savingConv.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.showAddConv.set(false);
        this.loadData();
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected deleteConv(id: string): void {
    this.api.deleteItemConversion(this.itemId(), id).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.loadData();
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected savePackaging(): void {
    if (this.pkgForm.invalid) return;
    const val = this.pkgForm.getRawValue();
    this.savingPkg.set(true);

    this.api.createItemPackaging(this.itemId(), {
      level: val.level,
      levelName: val.levelName,
      uomId: val.uomId || '00000000-0000-0000-0000-000000000001',
      quantityInBaseUom: val.quantityInBaseUom,
      barcode: val.barcode || null,
      grossWeightKg: val.grossWeightKg || null,
      maxStacking: val.maxStacking || null,
    }).pipe(finalize(() => this.savingPkg.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.showAddPkg.set(false);
        this.loadData();
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected deletePkg(id: string): void {
    this.api.deleteItemPackaging(this.itemId(), id).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.loadData();
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }
}
