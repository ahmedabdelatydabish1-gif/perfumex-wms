import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import { ToastService } from '../../../shared/feedback/toast.service';
import { BranchDto, OrganizationApi } from '../organization.api';

/** Branches of one company (chosen above the grid). The company is fixed once a branch exists; the manager comes from the users lookup. */
@Component({
  selector: 'app-branches',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, SearchableSelectComponent, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="org">
      <header class="org__header">
        <h1>{{ 'org.branches.title' | t }}</h1>
        <button mat-flat-button type="button" *hasPermission="'Branch.Create'" [disabled]="!companyFilter.value" (click)="startCreate()">{{ 'org.new' | t }}</button>
      </header>

      <div class="org__toolbar">
        <app-searchable-select [formControl]="companyFilter" lookup="companies" [label]="'org.branches.company' | t" [allowClear]="false" />
        <mat-form-field appearance="outline" class="org__search">
          <mat-label>{{ 'form.searchPlaceholder' | t }}</mat-label>
          <input matInput (input)="searchInput$.next($any($event.target).value)" [disabled]="!companyFilter.value" />
        </mat-form-field>
      </div>

      @if (!companyFilter.value) {
        <p class="org__hint">{{ 'org.branches.pickCompany' | t }}</p>
      } @else if (loading()) {
        <p class="org__hint">{{ 'form.loading' | t }}</p>
      } @else if (rows().length === 0) {
        <p class="org__hint">{{ 'form.noResults' | t }}</p>
      } @else {
        <table class="org__table">
          <thead>
            <tr>
              <th scope="col">{{ 'org.code' | t }}</th>
              <th scope="col">{{ 'org.name' | t }}</th>
              <th scope="col">{{ 'org.address' | t }}</th>
              <th scope="col">{{ 'org.status' | t }}</th>
              <th scope="col"><span class="visually-hidden">{{ 'org.actions' | t }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr [class.org__inactive]="!row.isActive">
                <td>{{ row.code }}</td>
                <td>{{ row.name }}</td>
                <td>{{ row.address ?? '—' }}</td>
                <td>{{ (row.isActive ? 'form.active' : 'form.inactive') | t }}</td>
                <td><button mat-button type="button" *hasPermission="'Branch.Edit'" (click)="edit(row)">{{ 'org.edit' | t }}</button></td>
              </tr>
            }
          </tbody>
        </table>
      }

      @if (editing()) {
        <form class="org__form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <h2>{{ (editingId() ? 'org.branches.edit' : 'org.branches.new') | t }}</h2>
          @if (formError()) { <p class="org__error" role="alert">{{ formError() }}</p> }

          <div class="org__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.code' | t }}</mat-label>
              <input matInput formControlName="code" required maxlength="50" />
              @if (form.controls.code.hasError('server')) { <mat-error>{{ form.controls.code.getError('server') }}</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'org.name' | t }}</mat-label>
              <input matInput formControlName="name" required maxlength="200" />
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'org.address' | t }}</mat-label>
            <input matInput formControlName="address" maxlength="1000" />
          </mat-form-field>

          <app-searchable-select formControlName="managerUserId" lookup="users" [label]="'org.branches.manager' | t" />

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
      .org__header, .org__actions, .org__toolbar { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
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
export class BranchesComponent {
  private readonly api = inject(OrganizationApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly companyFilter = new FormControl<string | null>(null);
  protected readonly rows = signal<BranchDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly search = signal('');
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly searchInput$ = new Subject<string>();

  protected readonly form = this.fb.group({
    companyId: [null as string | null, [Validators.required]],
    code: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    address: [''],
    managerUserId: [null as string | null],
    contactName: [''],
    contactEmail: [''],
    contactPhone: [''],
    isActive: [true],
  });

  constructor() {
    this.companyFilter.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.load());
    this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => {
        this.search.set(value.trim());
        this.load();
      });
  }

  protected startCreate(): void {
    this.form.reset({ companyId: this.companyFilter.value, isActive: true });
    this.form.controls.companyId.enable();
    this.editingId.set(null);
    this.formError.set(null);
    this.editing.set(true);
  }

  protected edit(row: BranchDto): void {
    this.form.reset({
      companyId: row.companyId,
      code: row.code,
      name: row.name,
      address: row.address ?? '',
      managerUserId: row.managerUserId,
      contactName: row.contactName ?? '',
      contactEmail: row.contactEmail ?? '',
      contactPhone: row.contactPhone ?? '',
      isActive: row.isActive,
    });
    // A branch stays with its company after creation.
    this.form.controls.companyId.disable();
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
      companyId: value.companyId,
      code: value.code.trim(),
      name: value.name.trim(),
      address: value.address || null,
      managerUserId: value.managerUserId,
      contactName: value.contactName || null,
      contactEmail: value.contactEmail || null,
      contactPhone: value.contactPhone || null,
      isActive: value.isActive,
    };
    const id = this.editingId();
    const request = id ? this.api.updateBranch(id, body) : this.api.createBranch(body);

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
    const companyId = this.companyFilter.value;
    if (!companyId) {
      this.rows.set([]);
      return;
    }
    this.loading.set(true);
    this.api
      .listBranches({ companyId, search: this.search(), pageSize: 100 })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => this.rows.set(result.items),
        error: () => this.toasts.error('form.loadFailed'),
      });
  }
}
