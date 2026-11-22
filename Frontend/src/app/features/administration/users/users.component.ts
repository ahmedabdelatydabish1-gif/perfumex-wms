import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, debounceTime, distinctUntilChanged, finalize, map, of, Subject, switchMap } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { LookupService } from '../../../shared/forms';
import { MultiSelectComponent } from '../../../shared/forms';
import { SearchableSelectComponent } from '../../../shared/forms';
import { WizardComponent, WizardStep } from '../../../shared/forms';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, BranchScope, RoleDto, UserDetail, UserListItem, UserRequest } from '../administration.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';
import { ADMIN_AR_PAGE_STYLES } from '../../../shared/ui/admin-ar-page-styles';
import { arabicRoleLabel } from '../administration-labels';

const LOCAL_STYLES = `
.user-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.user-table th { padding: 11px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; white-space: nowrap; }
.user-table td { padding: 13px 16px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.user-table tbody tr:hover { background: #fcfcfd; }
.user-badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 9999px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.user-badge--active { background: #ecfdf5; color: #047857; }
.user-badge--inactive { background: #f3f4f6; color: #6b7280; }
.user-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.user-roles-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
.user-role-card { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 8px; background: #fafaf9; cursor: pointer; transition: all .15s ease; }
.user-role-card:hover { border-color: #c5a880; background: #fff; }
.user-role-card input[type="checkbox"] { margin-top: 3px; accent-color: #927238; }
`;

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    HasPermissionDirective,
    MultiSelectComponent,
    SearchableSelectComponent,
    WizardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES, ADMIN_AR_PAGE_STYLES],
  template: `
    <main class="admin-page admin-page--ar" lang="ar" dir="rtl">
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">إدارة الهوية والصلاحيات</div>
        <h1 class="pp-title">المستخدمون</h1>
        <p class="pp-subtitle">
          إدارة حسابات العاملين، والأدوار والصلاحيات، والشركات والفروع والمستودعات المسموح لهم بالوصول إليها.
        </p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--primary" *hasPermission="'User.Create'" (click)="startCreate()">
          + إضافة مستخدم
        </button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">المستخدمون المعروضون</div>
        <div class="pp-stat__value">{{ totalUsers() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">المستخدمون النشطون</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ activeUsers() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">الأدوار المتاحة</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ roles().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">إعداد الصلاحيات</div>
        <div class="pp-stat__value">صلاحيات حسب الدور</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <input
          class="pp-input"
          style="max-width:340px"
          placeholder="ابحث بالاسم أو اسم المستخدم أو البريد الإلكتروني"
          (input)="searchInput$.next($any($event.target).value)"
          aria-label="ابحث في المستخدمين"
        />
        <div class="ops-muted" style="margin-inline-start:auto; font-size:12px">
          {{ rows().length }} مستخدم معروض
        </div>
      </div>

      <div class="pp-table-wrap">
        @if (rows().length === 0) {
          <div class="pp-empty">مفيش مستخدمين مطابقين للبحث.</div>
        } @else {
          <table class="user-table">
            <thead>
              <tr>
                <th>اسم المستخدم</th>
                <th>الاسم الظاهر</th>
                <th>البريد الإلكتروني</th>
                <th>الحالة</th>
                <th style="text-align:start">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr [style.opacity]="row.isActive ? '1' : '0.6'">
                  <td>
                    <span class="ops-mono" style="font-weight:700"><bdi dir="ltr">{{ row.userName }}</bdi></span>
                  </td>
                  <td>
                    <div style="font-weight:600; color:#1c1917">{{ row.displayName }}</div>
                  </td>
                  <td>
                    <span class="ops-muted"><bdi dir="ltr">{{ row.email }}</bdi></span>
                  </td>
                  <td>
                    <span [class]="row.isActive ? 'user-badge user-badge--active' : 'user-badge user-badge--inactive'">
                      {{ row.isActive ? 'نشط' : 'غير نشط' }}
                    </span>
                  </td>
                  <td style="text-align:start">
                    <button
                      type="button"
                      class="pp-btn pp-btn--ghost pp-btn--sm"
                      *hasPermission="'User.Edit'"
                      (click)="edit(row.id)"
                    >
                      تعديل
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </section>

    <!-- User Wizard Modal -->
    @if (editing()) {
      <div class="pp-overlay" (click)="cancel()">
        <div class="pp-modal" style="max-width:800px" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">{{ editingId() ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد' }}</h2>
              <div class="pp-sub">أدخل بيانات المستخدم، وحدد دوره ونطاق وصوله، ثم راجع الإعدادات الافتراضية.</div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="cancel()">×</button>
          </div>

          <div class="pp-modal__body">
            @if (formError()) {
              <div class="pp-guard" style="margin-bottom:12px">
                <span class="pp-guard__mark">!</span>
                <div>{{ formError() }}</div>
              </div>
            }

            <app-wizard [steps]="steps()" [(current)]="current" [saving]="saving()" (save)="save()">
              @switch (current()) {
                @case (0) {
                  <div class="user-grid-2" [formGroup]="form" style="margin-top:14px">
                    <div class="pp-field">
                      <label>اسم المستخدم *</label>
                      <input class="pp-input" formControlName="userName" maxlength="100" [readonly]="!!editingId()" placeholder="اسم المستخدم" />
                    </div>
                    <div class="pp-field">
                      <label>الاسم الظاهر *</label>
                      <input class="pp-input" formControlName="displayName" maxlength="200" placeholder="الاسم بالكامل" />
                    </div>
                    <div class="pp-field">
                      <label>البريد الإلكتروني *</label>
                      <input class="pp-input" formControlName="email" type="email" maxlength="320" placeholder="name@example.com" dir="ltr" />
                    </div>
                    @if (!editingId()) {
                      <div class="pp-field">
                        <label>كلمة المرور الأولية *</label>
                        <input class="pp-input" formControlName="initialPassword" type="password" autocomplete="new-password" placeholder="أدخل كلمة مرور مؤقتة" />
                        <div class="ops-muted" style="font-size:11px; margin-top:2px">12 حرفًا على الأقل، مع حرف كبير وحرف صغير ورقم ورمز.</div>
                      </div>
                    }
                    <div class="pp-field" style="display:flex; align-items:center; margin-top:20px">
                      <label style="display:flex; align-items:center; gap:8px; cursor:pointer">
                        <input type="checkbox" formControlName="isActive" />
                        <span>الحساب نشط</span>
                      </label>
                    </div>
                  </div>
                }
                @case (1) {
                  <div [formGroup]="form" style="margin-top:14px">
                    <div style="font-size:12px; font-weight:700; color:#78716c; text-transform:uppercase; margin-bottom:8px">
                      الأدوار المتاحة للمستخدم
                    </div>
                    <div class="user-roles-grid">
                      @for (role of roles(); track role.id) {
                        <label class="user-role-card">
                          <input type="checkbox" [checked]="hasRole(role.id)" (change)="toggleRole(role.id, $any($event.target).checked)" />
                          <div>
                            <div style="font-weight:600; color:#1c1917">{{ roleName(role) }}</div>
                            <div class="ops-mono ops-muted" style="font-size:11px"><bdi dir="ltr">{{ role.code }}</bdi></div>
                          </div>
                        </label>
                      } @empty {
                        <div class="pp-empty">مفيش أدوار نشطة متاحة حاليًا.</div>
                      }
                    </div>
                  </div>
                }
                @case (2) {
                  <div class="user-grid-2" [formGroup]="form" style="margin-top:14px">
                    <div class="pp-field">
                      <app-multi-select formControlName="companyIds" lookup="companies" [label]="'الشركات المسموح بها'" />
                    </div>
                    <div class="pp-field">
                      <app-multi-select formControlName="branchIds" lookup="branches" [label]="'الفروع المسموح بها'" />
                    </div>
                    <div class="pp-field" style="grid-column: 1 / -1">
                      <app-multi-select formControlName="warehouseIds" lookup="warehouses" [label]="'المستودعات المسموح بها'" />
                    </div>
                  </div>
                }
                @case (3) {
                  <div class="user-grid-2" [formGroup]="form" style="margin-top:14px">
                    <div class="pp-field">
                      <app-searchable-select formControlName="defaultCompanyId" lookup="companies" [label]="'الشركة الافتراضية'" />
                    </div>
                    <div class="pp-field">
                      <app-searchable-select formControlName="defaultBranchId" lookup="branches" [parentId]="form.controls.defaultCompanyId.value" [label]="'الفرع الافتراضي'" />
                    </div>
                    <div class="pp-field">
                      <app-searchable-select formControlName="defaultWarehouseId" lookup="warehouses" [parentId]="form.controls.defaultBranchId.value" [label]="'المستودع الافتراضي'" />
                    </div>
                    <div class="pp-field">
                      <label>لغة واجهة المستخدم</label>
                      <select class="pp-input" formControlName="language">
                        <option value="en">الإنجليزية (من اليسار لليمين)</option>
                        <option value="ar">العربية (من اليمين لليسار)</option>
                      </select>
                    </div>
                  </div>
                }
              }
            </app-wizard>
          </div>

          <div class="pp-modal__foot">
            <button type="button" class="pp-btn" (click)="cancel()">إلغاء</button>
          </div>
        </div>
      </div>
    }
  
    </main>
  `,
})
export class UsersComponent {
  protected readonly totalUsers = computed(() => this.rows().length);
  protected readonly activeUsers = computed(() => this.rows().filter(u => u.isActive).length);

  private readonly api = inject(AdministrationApi);
  private readonly lookup = inject(LookupService);
  private readonly toasts = inject(ToastService);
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

  protected readonly steps = computed<WizardStep[]>(() => [
    { id: 'basic', label: 'البيانات الأساسية', errors: () => this.basicErrors() },
    { id: 'roles', label: 'الأدوار', errors: () => [] },
    { id: 'scope', label: 'نطاق الوصول', errors: () => this.scopeErrors() },
    { id: 'defaults', label: 'الإعدادات الافتراضية', errors: () => [] },
  ]);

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

  protected roleName(role: Pick<RoleDto, 'code' | 'name'>): string {
    return arabicRoleLabel(role.code, role.name);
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
    if (!this.editingId() && controls.userName.invalid) errors.push('اكتب اسم المستخدم.');
    if (controls.displayName.invalid) errors.push('اكتب الاسم الظاهر للمستخدم.');
    if (controls.email.invalid) errors.push('أدخل بريدًا إلكترونيًا صحيحًا.');
    if (!this.editingId() && controls.initialPassword.invalid) errors.push('أدخل كلمة مرور أولية مستوفية للشروط.');
    return errors;
  }

  private scopeErrors(): string[] {
    return this.form.controls.companyIds.value.length > 0 ? [] : ['اختر شركة واحدة على الأقل.'];
  }

  private load(search: string): void {
    this.api.listUsers(search).subscribe({
      next: (page) => this.rows.set(page.items),
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

}
