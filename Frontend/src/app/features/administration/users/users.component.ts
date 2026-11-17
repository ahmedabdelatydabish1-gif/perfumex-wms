import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Observable, debounceTime, distinctUntilChanged, finalize, map, of, Subject, switchMap } from 'rxjs';
import { LanguageService } from '../../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../../core/i18n/translate.pipe';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { LookupService } from '../../../shared/forms';
import { MultiSelectComponent } from '../../../shared/forms';
import { SearchableSelectComponent } from '../../../shared/forms';
import { WizardComponent, WizardStep } from '../../../shared/forms';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, BranchScope, RoleDto, UserDetail, UserListItem, UserRequest } from '../administration.api';

/** Users: a searchable list, and a four-step wizard (basic info, roles, scope, defaults) with a review step. */
@Component({
  selector: 'app-users',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    HasPermissionDirective,
    MultiSelectComponent,
    SearchableSelectComponent,
    WizardComponent,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="adm">
      <header class="adm__header">
        <h1>{{ 'users.title' | t }}</h1>
        <button mat-flat-button type="button" *hasPermission="'User.Create'" (click)="startCreate()">{{ 'users.new' | t }}</button>
      </header>

      <mat-form-field appearance="outline" class="adm__search">
        <mat-label>{{ 'form.searchPlaceholder' | t }}</mat-label>
        <input matInput (input)="searchInput$.next($any($event.target).value)" />
      </mat-form-field>

      @if (rows().length === 0) {
        <p class="adm__hint">{{ 'form.noResults' | t }}</p>
      } @else {
        <table class="adm__table">
          <thead>
            <tr>
              <th scope="col">{{ 'users.userName' | t }}</th>
              <th scope="col">{{ 'users.displayName' | t }}</th>
              <th scope="col">{{ 'users.email' | t }}</th>
              <th scope="col">{{ 'org.status' | t }}</th>
              <th scope="col"><span class="visually-hidden">{{ 'org.actions' | t }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr [class.adm__inactive]="!row.isActive">
                <td>{{ row.userName }}</td>
                <td>{{ row.displayName }}</td>
                <td>{{ row.email }}</td>
                <td>{{ (row.isActive ? 'form.active' : 'form.inactive') | t }}</td>
                <td><button mat-button type="button" *hasPermission="'User.Edit'" (click)="edit(row.id)">{{ 'org.edit' | t }}</button></td>
              </tr>
            }
          </tbody>
        </table>
      }

      @if (editing()) {
        <section class="adm__wizard" [attr.aria-label]="(editingId() ? 'users.edit' : 'users.new') | t">
          <h2>{{ (editingId() ? 'users.edit' : 'users.new') | t }}</h2>
          @if (formError()) { <p class="adm__error" role="alert">{{ formError() }}</p> }

          <app-wizard [steps]="steps()" [(current)]="current" [saving]="saving()" (save)="save()">
            @switch (current()) {
              @case (0) {
                <div class="adm__grid" [formGroup]="form">
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'users.userName' | t }}</mat-label>
                    <input matInput formControlName="userName" maxlength="100" [readonly]="!!editingId()" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'users.displayName' | t }}</mat-label>
                    <input matInput formControlName="displayName" maxlength="200" />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'users.email' | t }}</mat-label>
                    <input matInput formControlName="email" type="email" maxlength="320" />
                  </mat-form-field>
                  @if (!editingId()) {
                    <mat-form-field appearance="outline">
                      <mat-label>{{ 'users.password' | t }}</mat-label>
                      <input matInput formControlName="initialPassword" type="password" autocomplete="new-password" />
                      <mat-hint>{{ 'users.passwordHint' | t }}</mat-hint>
                    </mat-form-field>
                  }
                  <mat-checkbox formControlName="isActive">{{ 'form.active' | t }}</mat-checkbox>
                </div>
              }
              @case (1) {
                <fieldset class="adm__roles" [formGroup]="form">
                  <legend>{{ 'users.roles' | t }}</legend>
                  @for (role of roles(); track role.id) {
                    <label class="adm__role">
                      <input type="checkbox" [checked]="hasRole(role.id)" (change)="toggleRole(role.id, $any($event.target).checked)" />
                      <span>{{ role.name }}</span>
                      <small>{{ role.code }}</small>
                    </label>
                  } @empty {
                    <p class="adm__hint">{{ 'users.noRoles' | t }}</p>
                  }
                </fieldset>
              }
              @case (2) {
                <div class="adm__grid" [formGroup]="form">
                  <app-multi-select formControlName="companyIds" lookup="companies" [label]="'users.companies' | t" />
                  <app-multi-select formControlName="branchIds" lookup="branches" [label]="'users.branches' | t" />
                  <app-multi-select formControlName="warehouseIds" lookup="warehouses" [label]="'users.warehouses' | t" />
                </div>
              }
              @case (3) {
                <div class="adm__grid" [formGroup]="form">
                  <app-searchable-select formControlName="defaultCompanyId" lookup="companies" [label]="'users.defaultCompany' | t" />
                  <app-searchable-select formControlName="defaultBranchId" lookup="branches" [parentId]="form.controls.defaultCompanyId.value" [label]="'users.defaultBranch' | t" />
                  <app-searchable-select formControlName="defaultWarehouseId" lookup="warehouses" [parentId]="form.controls.defaultBranchId.value" [label]="'users.defaultWarehouse' | t" />
                  <label class="adm__field">
                    <span>{{ 'users.language' | t }}</span>
                    <select formControlName="language">
                      <option value="en">English</option>
                      <option value="ar">العربية</option>
                    </select>
                  </label>
                </div>
              }
            }
          </app-wizard>

          <div class="adm__actions">
            <button mat-button type="button" (click)="cancel()">{{ 'form.cancel' | t }}</button>
          </div>
        </section>
      }
    </section>
  `,
  styles: [
    `
      .adm { display: grid; gap: 16px; }
      .adm__header, .adm__actions { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
      .adm__search { max-width: 360px; }
      .adm__table { width: 100%; border-collapse: collapse; }
      .adm__table th, .adm__table td { padding: 10px 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .adm__inactive { opacity: 0.55; }
      .adm__wizard { display: grid; gap: 12px; padding: 16px; border: 1px solid rgb(0 0 0 / 0.1); border-radius: 12px; }
      .adm__grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
      .adm__roles { display: grid; gap: 8px; border: 0; padding: 0; }
      .adm__role { display: flex; gap: 8px; align-items: center; }
      .adm__role small, .adm__hint { opacity: 0.7; }
      .adm__field { display: grid; gap: 4px; }
      .adm__error { color: #b3261e; margin: 0; }
      .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    `,
  ],
})
export class UsersComponent {
  private readonly api = inject(AdministrationApi);
  private readonly lookup = inject(LookupService);
  private readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly rows = signal<UserListItem[]>([]);
  protected readonly roles = signal<RoleDto[]>([]);
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly current = signal(0);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly searchInput$ = new Subject<string>();

  protected readonly form = this.fb.group({
    userName: ['', [Validators.required, Validators.maxLength(100)]],
    displayName: ['', [Validators.required, Validators.maxLength(200)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(320)]],
    initialPassword: ['', [Validators.maxLength(256)]],
    isActive: [true],
    roleIds: [[] as string[]],
    companyIds: [[] as string[]],
    branchIds: [[] as string[]],
    warehouseIds: [[] as string[]],
    defaultCompanyId: [null as string | null],
    defaultBranchId: [null as string | null],
    defaultWarehouseId: [null as string | null],
    language: ['en' as 'en' | 'ar'],
  });

  /** Labels follow the UI language; the errors are read when the step is checked, so they see current values. */
  protected readonly steps = computed<WizardStep[]>(() => {
    this.language.lang();
    return [
      { id: 'basic', label: this.t('users.step.basic'), errors: () => this.basicErrors() },
      { id: 'roles', label: this.t('users.step.roles'), errors: () => [] },
      { id: 'scope', label: this.t('users.step.scope'), errors: () => this.scopeErrors() },
      { id: 'defaults', label: this.t('users.step.defaults'), errors: () => [] },
    ];
  });

  constructor() {
    this.api.listRoles().subscribe({
      next: (roles) => this.roles.set(roles.filter((role) => role.isActive)),
      error: () => this.toasts.error('form.loadFailed'),
    });
    this.load('');
    this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.load(value.trim()));
  }

  protected startCreate(): void {
    this.form.reset({ isActive: true, language: 'en' });
    this.form.controls.userName.enable();
    this.form.controls.initialPassword.setValidators([Validators.required, Validators.maxLength(256)]);
    this.form.controls.initialPassword.updateValueAndValidity();
    this.editingId.set(null);
    this.formError.set(null);
    this.current.set(0);
    this.editing.set(true);
  }

  protected edit(id: string): void {
    this.api.getUser(id).subscribe({
      next: (user) => this.fill(user),
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

  protected cancel(): void {
    this.editing.set(false);
    this.editingId.set(null);
  }

  protected hasRole(id: string): boolean {
    return this.form.controls.roleIds.value.includes(id);
  }

  protected toggleRole(id: string, checked: boolean): void {
    const current = this.form.controls.roleIds.value;
    this.form.controls.roleIds.setValue(checked ? [...new Set([...current, id])] : current.filter((value) => value !== id));
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.resolveBranches(value.branchIds)
      .pipe(
        switchMap((branches) => {
          const body: UserRequest = {
            email: value.email.trim(),
            displayName: value.displayName.trim(),
            isActive: value.isActive,
            roleIds: value.roleIds,
            companyIds: value.companyIds,
            branches,
            warehouseIds: value.warehouseIds,
            defaultCompanyId: value.defaultCompanyId,
            defaultBranchId: value.defaultBranchId,
            defaultWarehouseId: value.defaultWarehouseId,
            language: value.language,
          };
          const id = this.editingId();
          if (id) {
            return this.api.updateUser(id, body);
          }
          return this.api.createUser({ ...body, userName: value.userName.trim(), initialPassword: value.initialPassword });
        }),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.toasts.success('users.saved');
          this.cancel();
          this.load('');
        },
        error: (error: unknown) => {
          this.formError.set(applyServerErrors(this.form, error));
          this.toasts.error('users.saveFailed');
        },
      });
  }

  /** The branch picker holds branch ids; the API needs each branch with its company, which the lookup gives. */
  private resolveBranches(ids: readonly string[]): Observable<BranchScope[]> {
    if (ids.length === 0) return of([]);
    return this.lookup.resolve('branches', ids).pipe(
      map((items) => items.map((item) => ({ companyId: String(item.meta['companyId']), branchId: item.id }))),
    );
  }

  private fill(user: UserDetail): void {
    this.form.reset({
      userName: user.userName,
      displayName: user.displayName,
      email: user.email,
      isActive: user.isActive,
      roleIds: user.roleIds,
      companyIds: user.companyIds,
      branchIds: user.branches.map((branch) => branch.branchId),
      warehouseIds: user.warehouseIds,
      defaultCompanyId: user.defaults.companyId,
      defaultBranchId: user.defaults.branchId,
      defaultWarehouseId: user.defaults.warehouseId,
      language: user.defaults.language,
    });
    this.form.controls.userName.disable();
    this.form.controls.initialPassword.clearValidators();
    this.form.controls.initialPassword.updateValueAndValidity();
    this.editingId.set(user.id);
    this.formError.set(null);
    this.current.set(0);
    this.editing.set(true);
  }

  private basicErrors(): string[] {
    const controls = this.form.controls;
    const errors: string[] = [];
    if (!this.editingId() && controls.userName.invalid) errors.push(this.t('users.err.userName'));
    if (controls.displayName.invalid) errors.push(this.t('users.err.displayName'));
    if (controls.email.invalid) errors.push(this.t('users.err.email'));
    if (!this.editingId() && controls.initialPassword.invalid) errors.push(this.t('users.err.password'));
    return errors;
  }

  private scopeErrors(): string[] {
    return this.form.controls.companyIds.value.length > 0 ? [] : [this.t('users.err.companies')];
  }

  private load(search: string): void {
    this.api.listUsers(search).subscribe({
      next: (page) => this.rows.set(page.items),
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

  /** Text for the current UI language, read at the moment it is needed. */
  private t(key: string): string {
    return translateText(this.language.lang(), key);
  }
}
