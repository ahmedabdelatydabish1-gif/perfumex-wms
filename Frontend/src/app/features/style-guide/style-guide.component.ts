import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, of } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ConfirmDialogComponent } from '../../shared/feedback/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/feedback/empty-state.component';
import { LoadingSkeletonComponent } from '../../shared/feedback/loading-skeleton.component';
import { ToastService } from '../../shared/feedback/toast.service';
import {
  AutocompleteComponent,
  BarcodeInputComponent,
  CameraScannerComponent,
  CheckboxComponent,
  CheckboxGroupComponent,
  DatePickerComponent,
  DateRangePickerComponent,
  FileUploadComponent,
  MultiSelectComponent,
  NumberInputComponent,
  RadioGroupComponent,
  ReadOnlyFieldComponent,
  SearchableSelectComponent,
  SelectComponent,
  TextAreaComponent,
  TimePickerComponent,
  ToggleSwitchComponent,
} from '../../shared/forms';
import { ActionBarComponent } from '../../shared/layout/action-bar.component';
import { FormSectionComponent } from '../../shared/layout/form-section.component';
import { DataGridComponent } from '../../shared/grid/data-grid.component';
import { GridColumn, GridPage, GridQuery } from '../../shared/grid/grid.models';
import { TemplatePickerComponent } from '../../shared/templates/template-picker.component';

interface SampleRow {
  code: string;
  name: string;
  stock: number;
}

const SAMPLE_ROWS: SampleRow[] = [
  { code: 'WH-01', name: 'Main warehouse', stock: 1200 },
  { code: 'WH-02', name: 'Returns', stock: 80 },
  { code: 'WH-03', name: 'Showroom', stock: 340 },
];

/**
 * Every Smart UI control on one page, in Arabic and English. Use it to check how a control looks and
 * behaves in both directions. The lookup names below are placeholders for the lookup API.
 */
@Component({
  selector: 'app-style-guide',
  imports: [
    FormsModule,
    TranslatePipe,
    AutocompleteComponent,
    BarcodeInputComponent,
    CameraScannerComponent,
    CheckboxComponent,
    CheckboxGroupComponent,
    ConfirmDialogComponent,
    DatePickerComponent,
    DateRangePickerComponent,
    EmptyStateComponent,
    FileUploadComponent,
    LoadingSkeletonComponent,
    MultiSelectComponent,
    NumberInputComponent,
    RadioGroupComponent,
    ReadOnlyFieldComponent,
    SearchableSelectComponent,
    SelectComponent,
    TextAreaComponent,
    TimePickerComponent,
    ToggleSwitchComponent,
    ActionBarComponent,
    FormSectionComponent,
    DataGridComponent,
    TemplatePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sg">
      <div class="sg__top">
        <p class="sg__intro">{{ 'style.intro' | t }}</p>
        <button type="button" class="sg__btn" (click)="toggleLanguage()">{{ 'style.switch' | t }}</button>
      </div>

      <app-form-section titleKey="style.section.inputs">
        <app-text-area [label]="'style.field.notes' | t" [maxLength]="200" [autoResize]="true" [(ngModel)]="notes" />
        <app-number-input [label]="'style.field.qty' | t" [min]="0" [precision]="2" uom="kg" [(ngModel)]="qty" />
        <app-read-only-field [label]="'style.field.stock' | t" value="1,200" />
      </app-form-section>

      <app-form-section titleKey="style.section.lookups">
        <app-select lookup="stockStatuses" [label]="'style.field.status' | t" [(ngModel)]="status" />
        <app-searchable-select lookup="warehouses" [label]="'style.field.warehouse' | t" [(ngModel)]="warehouse" />
        <app-autocomplete lookup="products" [label]="'style.field.product' | t" [(ngModel)]="product" />
        <app-multi-select lookup="warehouses" [label]="'style.field.warehouse' | t" [maxSelections]="3" [(ngModel)]="warehouses" />
        <app-checkbox-group lookup="trackingMethods" [label]="'style.field.tracking' | t" [(ngModel)]="trackingIds" />
        <app-radio-group lookup="qcResults" [label]="'style.field.qc' | t" [(ngModel)]="qcId" />
      </app-form-section>

      <app-form-section titleKey="style.section.dates">
        <app-date-picker [label]="'style.field.date' | t" [(ngModel)]="date" />
        <app-date-range-picker [label]="'style.field.range' | t" [(ngModel)]="range" />
        <app-time-picker [label]="'style.field.time' | t" [(ngModel)]="time" />
      </app-form-section>

      <app-form-section titleKey="style.section.choices">
        <app-toggle-switch [label]="'style.field.active' | t" [(ngModel)]="active" />
        <app-checkbox [label]="'style.field.acknowledge' | t" [(ngModel)]="acknowledged" />
      </app-form-section>

      <app-form-section titleKey="style.section.files">
        <app-file-upload [label]="'style.field.attach' | t" accept="image/*" [maxSizeMb]="5" [multiple]="true" />
        <app-barcode-input [label]="'style.field.barcode' | t" />
        <app-camera-scanner />
      </app-form-section>

      <app-form-section titleKey="style.section.feedback">
        <div class="sg__row">
          <button type="button" class="sg__btn" (click)="toast.success('style.toast.success')">{{ 'style.toast.success' | t }}</button>
          <button type="button" class="sg__btn" (click)="toast.error('style.toast.error')">{{ 'style.toast.error' | t }}</button>
          <button type="button" class="sg__btn" (click)="toast.info('style.toast.info')">{{ 'style.toast.info' | t }}</button>
          <button type="button" class="sg__btn" (click)="confirmOpen.set(true)">{{ 'style.open' | t }}</button>
        </div>
        <app-loading-skeleton [lines]="3" />
        <app-empty-state
          titleKey="style.empty.title"
          hintKey="style.empty.hint"
          actionKey="style.empty.action"
          (action)="toast.info('style.toast.info')"
        />
      </app-form-section>

      <app-form-section titleKey="style.section.layout">
        <app-action-bar>
          <button type="button" class="sg__btn">{{ 'style.cancel' | t }}</button>
          <button type="button" class="sg__btn sg__btn--primary">{{ 'style.save' | t }}</button>
        </app-action-bar>
      </app-form-section>

      <app-form-section titleKey="style.section.grid">
        <app-data-grid gridId="style-guide" [columns]="gridColumns" [loader]="loadSample" />
      </app-form-section>

      <app-form-section titleKey="style.section.template">
        <app-template-picker formType="style-guide" [currentPayload]="{ notes: notes }" (applied)="applyTemplate($event)" />
      </app-form-section>

      <app-confirm-dialog
        [open]="confirmOpen()"
        [action]="'cancel'"
        (confirmed)="confirmOpen.set(false)"
        (cancelled)="confirmOpen.set(false)"
      />
    </div>
  `,
  styles: [
    `
      .sg {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
        padding: var(--space-4);
      }
      .sg__top,
      .sg__row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-2);
      }
      .sg__intro {
        margin: 0;
        color: var(--color-muted);
      }
      .sg__btn {
        min-height: 44px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        font: inherit;
        cursor: pointer;
      }
      .sg__btn--primary {
        border-color: var(--color-brand);
        background: var(--color-brand);
        color: #fff;
      }
    `,
  ],
})
export class StyleGuideComponent {
  private readonly language = inject(LanguageService);
  readonly toast = inject(ToastService);
  readonly confirmOpen = signal(false);

  notes = '';
  qty: number | null = null;
  status: string | null = null;
  warehouse: string | null = null;
  warehouses: string[] = [];
  product: string | null = null;
  trackingIds: string[] = [];
  qcId: string | null = null;
  date: string | null = null;
  range: unknown = null;
  time: string | null = null;
  active = true;
  acknowledged = false;

  readonly gridColumns: GridColumn<SampleRow>[] = [
    { key: 'code', labelKey: 'form.code', sortable: true, filterable: true, value: (row) => row.code },
    { key: 'name', labelKey: 'form.name', sortable: true, filterable: true, value: (row) => row.name },
    { key: 'stock', labelKey: 'style.field.stock', sortable: true, align: 'end', value: (row) => String(row.stock) },
  ];

  readonly loadSample = (query: GridQuery): Observable<GridPage<SampleRow>> =>
    of({ items: SAMPLE_ROWS.slice(0, query.pageSize), total: SAMPLE_ROWS.length });

  toggleLanguage(): void {
    this.language.set(this.language.lang() === 'ar' ? 'en' : 'ar');
  }

  applyTemplate(payload: Record<string, unknown>): void {
    if (typeof payload['notes'] === 'string') {
      this.notes = payload['notes'];
    }
  }
}
