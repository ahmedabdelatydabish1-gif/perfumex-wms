import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import { QuickAddComponent, MANUFACTURER_QUICK_ADD } from '../../../shared/forms/quick-add.component';
import { ManufacturerDto, MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-manufacturers',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    SearchableSelectComponent,
    QuickAddComponent,
    HasPermissionDirective,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'nav.manufacturers' | t }}</h1>
          <p class="master-data__hint">{{ 'masterData.manufacturers.subtitle' | t }}</p>
        </div>
        <div class="master-data__actions">
          <app-quick-add [config]="quickAddConfig" (created)="onQuickCreated()" />
          <button mat-flat-button type="button" *hasPermission="'Item.Create'" (click)="startCreate()">
            {{ 'org.new' | t }}
          </button>
        </div>
      </header>

      <mat-form-field appearance="outline" class="master-data__search">
        <mat-label>{{ 'form.searchPlaceholder' | t }}</mat-label>
        <input matInput (input)="searchInput$.next($any($event.target).value)" />
      </mat-form-field>

      @if (loading()) {
        <p class="master-data__hint">{{ 'form.loading' | t }}</p>
      } @else if (rows().length === 0) {
        <p class="master-data__hint">{{ 'form.noResults' | t }}</p>
      } @else {
        <table class="master-data__table">
          <thead>
            <tr>
              <th>{{ 'form.code' | t }}</th>
              <th>{{ 'form.name' | t }}</th>
              <th>{{ 'form.nameAr' | t }}</th>
              <th>{{ 'form.country' | t }}</th>
              <th>{{ 'form.contact' | t }}</th>
              <th>{{ 'form.status' | t }}</th>
              <th class="visually-hidden">{{ 'common.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr [class.master-data__inactive]="!row.isActive">
                <td><strong>{{ row.code }}</strong></td>
                <td>{{ row.name }}</td>
                <td>{{ row.nameAr || '—' }}</td>
                <td>{{ row.countryCode || '—' }}</td>
                <td>{{ row.contactEmail || row.contactPhone || '—' }}</td>
                <td>{{ (row.isActive ? 'form.active' : 'form.inactive') | t }}</td>
                <td>
                  <button mat-button type="button" *hasPermission="'Item.Edit'" (click)="startEdit(row)">
                    {{ 'common.edit' | t }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>

        <footer class="master-data__pager">
          <button mat-button type="button" [disabled]="page() <= 1" (click)="setPage(page() - 1)">{{ 'org.prev' | t }}</button>
          <span>{{ page() }} / {{ pageCount() }}</span>
          <button mat-button type="button" [disabled]="page() >= pageCount()" (click)="setPage(page() + 1)">{{ 'org.next' | t }}</button>
        </footer>
      }

      @if (editing()) {
        <form [formGroup]="form" (ngSubmit)="save()" class="master-data__form">
          <h2>{{ (editingId() ? 'masterData.manufacturers.edit' : 'masterData.manufacturers.new') | t }}</h2>

          @if (formError()) {
            <p class="master-data__error" role="alert">{{ formError() }}</p>
          }

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.code' | t }}</mat-label>
              <input matInput formControlName="code" [readonly]="!!editingId()" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.name' | t }}</mat-label>
              <input matInput formControlName="name" />
            </mat-form-field>
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.nameAr' | t }}</mat-label>
              <input matInput formControlName="nameAr" />
            </mat-form-field>

            <app-searchable-select
              lookup="countries"
              [label]="'form.country' | t"
              formControlName="countryCode"
            />
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.website' | t }}</mat-label>
              <input matInput formControlName="website" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.contactEmail' | t }}</mat-label>
              <input matInput type="email" formControlName="contactEmail" />
            </mat-form-field>
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.contactPhone' | t }}</mat-label>
              <input matInput formControlName="contactPhone" />
            </mat-form-field>

            <mat-checkbox formControlName="isActive">{{ 'form.active' | t }}</mat-checkbox>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'form.description' | t }}</mat-label>
            <textarea matInput formControlName="description" rows="2"></textarea>
          </mat-form-field>

          <div class="master-data__actions">
            <button mat-button type="button" (click)="cancel()">{{ 'form.cancel' | t }}</button>
            <button mat-flat-button type="submit" [disabled]="saving()">{{ 'form.save' | t }}</button>
          </div>
        </form>
      }
    </section>
  `,
  styles: [
    `
      .master-data { display: grid; gap: 16px; }
      .master-data__header, .master-data__actions, .master-data__pager { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
      .master-data__search { max-width: 360px; }
      .master-data__table { width: 100%; border-collapse: collapse; }
      .master-data__table th, .master-data__table td { padding: 10px 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .master-data__inactive { opacity: 0.55; }
      .master-data__form { display: grid; gap: 8px; max-width: 760px; padding: 16px; border: 1px solid rgb(0 0 0 / 0.1); border-radius: 12px; }
      .master-data__two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
      .master-data__hint { opacity: 0.7; }
      .master-data__error { color: #b3261e; margin: 0; }
      .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    `,
  ],
})
export class ManufacturersComponent {
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly quickAddConfig = MANUFACTURER_QUICK_ADD;

  protected readonly rows = signal<ManufacturerDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly pageCount = signal(1);
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly searchInput$ = new Subject<string>();

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    nameAr: [''],
    countryCode: [''],
    website: [''],
    contactEmail: [''],
    contactPhone: [''],
    description: [''],
    isActive: [true],
  });

  constructor() {
    this.searchInput$
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((term) => {
        this.search.set(term);
        this.page.set(1);
        this.reload();
      });

    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.api
      .listManufacturers({ search: this.search(), page: this.page(), pageSize: 20 })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => {
          this.rows.set(page.items);
          this.pageCount.set(Math.max(1, Math.ceil(page.total / page.pageSize)));
        },
        error: () => this.toasts.show('form.loadFailed'),
      });
  }

  protected setPage(page: number): void {
    this.page.set(page);
    this.reload();
  }

  protected onQuickCreated(): void {
    this.toasts.show('form.saved');
    this.reload();
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      code: '',
      name: '',
      nameAr: '',
      countryCode: '',
      website: '',
      contactEmail: '',
      contactPhone: '',
      description: '',
      isActive: true,
    });
    this.form.controls.code.enable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected startEdit(row: ManufacturerDto): void {
    this.editingId.set(row.id);
    this.form.reset({
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      countryCode: row.countryCode ?? '',
      website: row.website ?? '',
      contactEmail: row.contactEmail ?? '',
      contactPhone: row.contactPhone ?? '',
      description: row.description ?? '',
      isActive: row.isActive,
    });
    this.form.controls.code.disable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected cancel(): void {
    this.editing.set(false);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    this.saving.set(true);
    this.formError.set(null);

    const req$ = this.editingId()
      ? this.api.updateManufacturer(this.editingId()!, {
          name: val.name,
          nameAr: val.nameAr || null,
          countryCode: val.countryCode || null,
          website: val.website || null,
          contactEmail: val.contactEmail || null,
          contactPhone: val.contactPhone || null,
          description: val.description || null,
          isActive: val.isActive,
        })
      : this.api.createManufacturer({
          code: val.code,
          name: val.name,
          nameAr: val.nameAr || null,
          countryCode: val.countryCode || null,
          website: val.website || null,
          contactEmail: val.contactEmail || null,
          contactPhone: val.contactPhone || null,
          description: val.description || null,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.editing.set(false);
        this.reload();
      },
      error: (err: unknown) => {
        applyServerErrors(this.form, err, this.formError);
      },
    });
  }
}
