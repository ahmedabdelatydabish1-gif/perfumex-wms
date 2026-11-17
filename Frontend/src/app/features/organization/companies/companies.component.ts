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
import { CompanyDto, OrganizationApi } from '../organization.api';

/** Companies: a grid with search and paging, and a form to create or edit one. Country and currency come from the lookup API. */
@Component({
  selector: 'app-companies',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, SearchableSelectComponent, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="org">
      <header class="org__header">
        <h1>{{ 'org.companies.title' | t }}</h1>
        <button mat-flat-button type="button" *hasPermission="'Company.Create'" (click)="startCreate()">{{ 'org.new' | t }}</button>
      </header>

      <mat-form-field appearance="outline" class="org__search">
        <mat-label>{{ 'form.searchPlaceholder' | t }}</mat-label>
        <input matInput (input)="searchInput$.next($any($event.target).value)" />
      </mat-form-field>

      @if (loading()) {
        <p class="org__hint">{{ 'form.loading' | t }}</p>
      } @else if (rows().length === 0) {
        <p class="org__hint">{{ 'form.noResults' | t }}</p>
      } @else {
        <table class="org__table">
          <thead>
            <tr>
              <th scope="col">{{ 'org.code' | t }}</th>
              <th scope="col">{{ 'org.name' | t }}</th>
              <th scope="col">{{ 'org.country' | t }}</th>
              <th scope="col">{{ 'org.currency' | t }}</th>
              <th scope="col">{{ 'org.status' | t }}</th>
              <th scope="col"><span class="visually-hidden">{{ 'org.actions' | t }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr [class.org__inactive]="!row.isActive">
                <td>{{ row.code }}</td>
                <td>{{ row.name }}</td>
                <td>{{ row.countryCode ?? '—' }}</td>
                <td>{{ row.baseCurrencyCode ?? '—' }}</td>
                <td>{{ (row.isActive ? 'form.active' : 'form.inactive') | t }}</td>
                <td>
                  <button mat-button type="button" *hasPermission="'Company.Edit'" (click)="edit(row)">{{ 'org.edit' | t }}</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
        <div class="org__pager">
          <button mat-button type="button" [disabled]="page() <= 1" (click)="goTo(page() - 1)">{{ 'org.previous' | t }}</button>
          <span>{{ page() }} / {{ pageCount() }}</span>
          <button mat-button type="button" [disabled]="page() >= pageCount()" (click)="goTo(page() + 1)">{{ 'org.next' | t }}</button>
        </div>
      }

      @if (editing()) {
        <form class="org__form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <h2>{{ (editingId() ? 'org.companies.edit' : 'org.companies.new') | t }}</h2>
          @if (formError()) { <p class="org__error" role="alert">{{ formError() }}</p> }

          <div class="org__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.code' | t }}</mat-label>
              <input matInput formControlName="code" required maxlength="50" />
              @if (form.controls.code.hasError('required') && form.controls.code.touched) { <mat-error>{{ 'validation.required' | t }}</mat-error> }
              @if (form.controls.code.hasError('server')) { <mat-error>{{ form.controls.code.getError('server') }}</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.name' | t }}</mat-label>
              <input matInput formControlName="name" required maxlength="200" />
              @if (form.controls.name.hasError('required') && form.controls.name.touched) { <mat-error>{{ 'validation.required' | t }}</mat-error> }
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'org.legalName' | t }}</mat-label>
            <input matInput formControlName="legalName" maxlength="300" />
          </mat-form-field>

          <div class="org__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.taxNumber' | t }}</mat-label>
              <input matInput formControlName="taxRegistrationNumber" maxlength="100" />
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.vatNumber' | t }}</mat-label>
              <input matInput formControlName="vatNumber" maxlength="100" />
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'org.address' | t }}</mat-label>
            <input matInput formControlName="address" maxlength="1000" />
          </mat-form-field>

          <div class="org__two">
            <app-searchable-select formControlName="countryId" lookup="countries" [label]="'org.country' | t" />
            <app-searchable-select formControlName="baseCurrencyId" lookup="currencies" [label]="'org.currency' | t" />
          </div>

          <div class="org__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.contactName' | t }}</mat-label>
              <input matInput formControlName="contactName" maxlength="200" />
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.contactEmail' | t }}</mat-label>
              <input matInput formControlName="contactEmail" type="email" maxlength="320" />
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'org.contactPhone' | t }}</mat-label>
            <input matInput formControlName="contactPhone" maxlength="50" />
          </mat-form-field>

          <mat-checkbox formControlName="isActive">{{ 'form.active' | t }}</mat-checkbox>

          <div class="org__actions">
            <button mat-button type="button" (click)="cancel()">{{ 'form.cancel' | t }}</button>
            <button mat-flat-button type="submit" [disabled]="saving()">{{ 'form.save' | t }}</button>
          </div>
        </form>
      }
    </section>
  `,
  styles: [
    `
      .org { display: grid; gap: 16px; }
      .org__header, .org__actions, .org__pager { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
      .org__search { max-width: 360px; }
      .org__table { width: 100%; border-collapse: collapse; }
      .org__table th, .org__table td { padding: 10px 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .org__inactive { opacity: 0.55; }
      .org__form { display: grid; gap: 8px; max-width: 760px; padding: 16px; border: 1px solid rgb(0 0 0 / 0.1); border-radius: 12px; }
      .org__two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
      .org__hint { opacity: 0.7; }
      .org__error { color: #b3261e; margin: 0; }
      .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    `,
  ],
})
export class CompaniesComponent {
  private readonly api = inject(OrganizationApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly rows = signal<CompanyDto[]>([]);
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
    legalName: [''],
    taxRegistrationNumber: [''],
    vatNumber: [''],
    address: [''],
    countryId: [null as string | null],
    baseCurrencyId: [null as string | null],
    contactName: [''],
    contactEmail: [''],
    contactPhone: [''],
    isActive: [true],
  });

  constructor() {
    this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => {
        this.search.set(value.trim());
        this.page.set(1);
        this.load();
      });
    this.load();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected startCreate(): void {
    this.form.reset({ isActive: true });
    this.editingId.set(null);
    this.formError.set(null);
    this.editing.set(true);
  }

  protected edit(row: CompanyDto): void {
    this.form.reset({
      code: row.code,
      name: row.name,
      legalName: row.legalName ?? '',
      taxRegistrationNumber: row.taxRegistrationNumber ?? '',
      vatNumber: row.vatNumber ?? '',
      address: row.address ?? '',
      countryId: row.countryId,
      baseCurrencyId: row.baseCurrencyId,
      contactName: row.contactName ?? '',
      contactEmail: row.contactEmail ?? '',
      contactPhone: row.contactPhone ?? '',
      isActive: row.isActive,
    });
    this.editingId.set(row.id);
    this.formError.set(null);
    this.editing.set(true);
  }

  protected cancel(): void {
    this.editing.set(false);
    this.editingId.set(null);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const body = {
      code: value.code.trim(),
      name: value.name.trim(),
      legalName: value.legalName || null,
      taxRegistrationNumber: value.taxRegistrationNumber || null,
      vatNumber: value.vatNumber || null,
      address: value.address || null,
      countryId: value.countryId,
      baseCurrencyId: value.baseCurrencyId,
      contactName: value.contactName || null,
      contactEmail: value.contactEmail || null,
      contactPhone: value.contactPhone || null,
      isActive: value.isActive,
    };
    const id = this.editingId();
    const request = id ? this.api.updateCompany(id, body) : this.api.createCompany(body);

    this.saving.set(true);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toasts.success('org.saved');
        this.cancel();
        this.load();
      },
      error: (error: unknown) => {
        this.formError.set(applyServerErrors(this.form, error));
        this.toasts.error('org.saveFailed');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api
      .listCompanies({ search: this.search(), page: this.page(), pageSize: 20 })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.rows.set(result.items);
          this.pageCount.set(Math.max(1, Math.ceil(result.total / result.pageSize)));
        },
        error: () => this.toasts.error('form.loadFailed'),
      });
  }
}
