import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, PermissionDto, RoleCreateRequest, RoleDetail, RoleDto, RoleUpdateRequest } from '../administration.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';
import { ADMIN_AR_PAGE_STYLES } from '../../../shared/ui/admin-ar-page-styles';
import { arabicModuleLabel, arabicOperationLabel, arabicRoleLabel } from '../administration-labels';

const SYSTEM_ADMIN_CORE = new Set(['Role.View', 'Role.Create', 'Role.Edit', 'User.View', 'User.Create', 'User.Edit']);

const LOCAL_STYLES = `
.roles-layout { display: grid; grid-template-columns: 290px minmax(0, 1fr); gap: 20px; align-items: start; }
.roles-sidebar { background: #fff; border: 1px solid #e7e5e4; border-radius: 14px; padding: 12px; display: grid; gap: 6px; max-height: 74vh; overflow: auto; }
.role-nav-btn { width: 100%; text-align: start; padding: 12px 14px; border-radius: 10px; border: 1px solid transparent; background: transparent; cursor: pointer; transition: all .15s ease; display: flex; flex-direction: column; gap: 5px; }
.role-nav-btn:hover { background: #fafaf9; border-color: #e7e5e4; }
.role-nav-btn.is-active { background: #fbf7ee; border-color: #c5a880; box-shadow: 0 1px 3px rgba(146, 114, 56, .08); }
.role-nav-meta, .role-badges, .role-actions, .role-form-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.role-badge { display: inline-flex; align-items: center; border-radius: 999px; padding: 3px 8px; font-size: 10px; font-weight: 700; background: #f5f5f4; color: #57534e; }
.role-badge--active { background: #dcfce7; color: #166534; }
.role-badge--inactive { background: #fef2f2; color: #991b1b; }
.role-badge--seeded { background: #fef3c7; color: #92400e; }
.role-panel-stack { display: grid; gap: 16px; min-width: 0; }
.role-details { display: grid; gap: 14px; }
.role-fields-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.role-field { display: grid; gap: 6px; color: #57534e; font-size: 12px; font-weight: 700; }
.role-field input, .role-field textarea { width: 100%; box-sizing: border-box; border: 1px solid #d6d3d1; border-radius: 9px; background: #fff; padding: 10px 12px; color: #1c1917; font: inherit; font-weight: 400; }
.role-field textarea { min-height: 76px; resize: vertical; }
.role-active-field { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; color: #44403c; }
.role-active-field input { accent-color: #927238; width: 16px; height: 16px; }
.role-note { margin: 0; padding: 10px 12px; border-radius: 10px; background: #fffbeb; border: 1px solid #fde68a; color: #854d0e; font-size: 12px; line-height: 1.7; }
.role-matrix-wrap { overflow: auto; border: 1px solid #e7e5e4; border-radius: 12px; }
.role-matrix-table { width: 100%; min-width: 620px; border-collapse: collapse; font-size: 12.5px; }
.role-matrix-table th { padding: 10px 12px; font-size: 11px; font-weight: 700; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; text-align: center; white-space: nowrap; }
.role-matrix-table th.col-module { text-align: start; min-width: 160px; position: sticky; right: 0; z-index: 1; }
.role-matrix-table td { padding: 9px 12px; border-bottom: 1px solid #f5f5f4; text-align: center; }
.role-matrix-table td.col-module { text-align: start; font-weight: 600; color: #1c1917; background: #fff; position: sticky; right: 0; }
.role-matrix-table tbody tr:hover { background: #fcfcfd; }
.role-matrix-table input[type="checkbox"] { width: 16px; height: 16px; accent-color: #927238; cursor: pointer; }
.role-matrix-table input[type="checkbox"]:disabled { opacity: .55; cursor: not-allowed; }
.role-modal-backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px; background: rgba(15, 23, 42, .5); }
.role-modal { width: min(540px, 100%); max-height: 92vh; overflow: auto; padding: 22px; background: #fff; border: 1px solid #e7e5e4; border-radius: 18px; box-shadow: 0 24px 80px rgba(15, 23, 42, .24); }
.role-modal h2 { margin: 0 0 6px; font-size: 19px; color: #1c1917; }
.role-modal p { margin: 0 0 16px; color: #78716c; font-size: 13px; line-height: 1.7; }
.role-error { color: #b91c1c; font-size: 12px; margin: 0; }
@media (max-width: 900px) { .roles-layout { grid-template-columns: 1fr; } .roles-sidebar { max-height: 360px; } }
@media (max-width: 620px) { .role-fields-grid { grid-template-columns: 1fr; } }
`;

@Component({
  selector: 'app-roles-matrix',
  standalone: true,
  imports: [ReactiveFormsModule, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES, ADMIN_AR_PAGE_STYLES],
  template: `
    <main class="admin-page admin-page--ar" lang="ar" dir="rtl">
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow">إدارة الوصول للنظام</div>
          <h1 class="pp-title">الأدوار والصلاحيات</h1>
          <p class="pp-subtitle">أنشئ الأدوار، واضبط صلاحياتها، ثم عيّنها للمستخدمين من صفحة إدارة المستخدمين.</p>
        </div>
        <div class="role-actions">
          <button type="button" class="pp-btn pp-btn--primary" *hasPermission="'Role.Create'" (click)="openCreateRole()">＋ إضافة دور</button>
        </div>
      </header>

      <section class="pp-stats">
        <div class="pp-stat"><div class="pp-stat__label">الأدوار المتاحة</div><div class="pp-stat__value">{{ roles().length }}</div></div>
        <div class="pp-stat"><div class="pp-stat__label">الأدوار النشطة</div><div class="pp-stat__value pp-stat__value--ok">{{ activeRoleCount() }}</div></div>
        <div class="pp-stat"><div class="pp-stat__label">الأدوار الافتراضية</div><div class="pp-stat__value pp-stat__value--accent">{{ seededCount() }}</div></div>
        <div class="pp-stat"><div class="pp-stat__label">الصلاحيات المسجلة</div><div class="pp-stat__value">{{ permissions().length }}</div></div>
      </section>

      @if (showCreateRole()) {
        <div class="role-modal-backdrop" (click)="closeCreateRole()">
          <section class="role-modal" role="dialog" aria-modal="true" aria-labelledby="create-role-title" (click)="$event.stopPropagation()">
            <h2 id="create-role-title">إنشاء دور جديد</h2>
            <p>أدخل رمزًا ثابتًا للدور واسمًا واضحًا. يمكن ضبط الصلاحيات بعد الإنشاء.</p>
            <form [formGroup]="createForm" (ngSubmit)="createRole()" class="role-details">
              <label class="role-field">رمز الدور
                <input class="pp-input" formControlName="code" maxlength="50" dir="ltr" autocomplete="off" placeholder="مثال: SALES_MANAGER" />
              </label>
              <label class="role-field">اسم الدور
                <input class="pp-input" formControlName="name" maxlength="200" placeholder="مثال: مدير المبيعات" />
              </label>
              <label class="role-field">الوصف
                <textarea class="pp-input" formControlName="description" maxlength="500" placeholder="اختياري"></textarea>
              </label>
              @if (createError()) { <p class="role-error" role="alert">{{ createError() }}</p> }
              <div class="role-form-actions">
                <button type="submit" class="pp-btn pp-btn--primary" *hasPermission="'Role.Create'" [disabled]="creatingRole()">
                  {{ creatingRole() ? 'جارٍ الإنشاء...' : 'إنشاء الدور' }}
                </button>
                <button type="button" class="pp-btn" (click)="closeCreateRole()" [disabled]="creatingRole()">إلغاء</button>
              </div>
            </form>
          </section>
        </div>
      }

      <div class="roles-layout">
        <aside class="roles-sidebar" aria-label="قائمة الأدوار">
          <div style="font-size:11px; font-weight:700; color:#78716c; padding:4px 8px">الأدوار</div>
          @if (rolesLoading()) {
            <div class="pp-empty">جارٍ تحميل الأدوار...</div>
          } @else if (roles().length === 0) {
            <div class="pp-empty">لا توجد أدوار متاحة.</div>
          } @else {
            @for (role of roles(); track role.id) {
              <button type="button" class="role-nav-btn" [class.is-active]="selected()?.id === role.id" [attr.aria-pressed]="selected()?.id === role.id" (click)="select(role)">
                <div class="role-nav-meta" style="justify-content:space-between; width:100%">
                  <strong style="color:#1c1917">{{ roleName(role) }}</strong>
                  <span class="role-badges">
                    @if (role.isSeeded) { <span class="role-badge role-badge--seeded">افتراضي</span> }
                    <span [class]="role.isActive ? 'role-badge role-badge--active' : 'role-badge role-badge--inactive'">{{ role.isActive ? 'نشط' : 'معطّل' }}</span>
                  </span>
                </div>
                <span class="ops-mono ops-muted" style="font-size:11px"><bdi dir="ltr">{{ role.code }}</bdi></span>
              </button>
            }
          }
        </aside>

        <section class="role-panel-stack">
          <section class="pp-panel">
            @if (roleLoading()) {
              <div class="pp-empty">جارٍ تحميل بيانات الدور...</div>
            } @else {
              @if (selected(); as role) {
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:16px">
                  <div>
                    <h2 style="font-size:18px; font-weight:700; color:#1c1917; margin:0 0 4px">{{ roleName(role) }}</h2>
                    <div class="ops-mono ops-muted" style="font-size:12px">رمز الدور: <bdi dir="ltr">{{ role.code }}</bdi></div>
                  </div>
                  <div class="role-badges">
                    @if (role.isSeeded) { <span class="role-badge role-badge--seeded">دور افتراضي قابل للإدارة</span> }
                    @if (role.isSystemRole) { <span class="role-badge">دور نظام</span> }
                  </div>
                </div>
  
                @if (role.isSeeded) {
                  <p class="role-note">يمكن للأدمن تعديل الدور الافتراضي. للحفاظ على الوصول، لا يمكن تعطيل SYSTEM_ADMIN أو إزالة صلاحيات إدارة الأدوار والمستخدمين الأساسية منه.</p>
                }
  
                <form class="role-details" [formGroup]="detailsForm" (ngSubmit)="saveDetails()">
                  <div class="role-fields-grid">
                    <label class="role-field">اسم الدور
                      <input class="pp-input" formControlName="name" maxlength="200" />
                    </label>
                    <label class="role-field">وصف الدور
                      <textarea class="pp-input" formControlName="description" maxlength="500"></textarea>
                    </label>
                  </div>
                  <div class="role-form-actions">
                    <label class="role-active-field">
                      <input type="checkbox" formControlName="isActive" />
                      الدور نشط
                    </label>
                    @if (role.code === 'SYSTEM_ADMIN') { <span class="ops-muted" style="font-size:11px">لا يمكن تعطيل دور إدارة النظام.</span> }
                    <button type="submit" class="pp-btn pp-btn--primary" *hasPermission="'Role.Edit'" [disabled]="detailsSaving() || detailsForm.invalid">
                      {{ detailsSaving() ? 'جارٍ حفظ بيانات الدور...' : 'حفظ بيانات الدور' }}
                    </button>
                  </div>
                  @if (role.isActive && !detailsForm.controls.isActive.value) {
                    <p class="role-note">تعطيل هذا الدور سيوقف صلاحيات المستخدمين المسند إليهم بعد الحفظ.</p>
                  }
                  @if (detailsError()) { <p class="role-error" role="alert">{{ detailsError() }}</p> }
                </form>
  
                <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin:22px 0 12px">
                  <div>
                    <h3 style="font-size:15px; margin:0 0 3px; color:#1c1917">مصفوفة الصلاحيات</h3>
                    <span class="ops-muted" style="font-size:11px">حدد العمليات المسموح بها لهذا الدور.</span>
                  </div>
                  <button type="button" class="pp-btn pp-btn--primary" *hasPermission="'Role.Edit'" [disabled]="saving()" (click)="savePermissions()">
                    {{ saving() ? 'جارٍ حفظ الصلاحيات...' : 'حفظ الصلاحيات' }}
                  </button>
                </div>
  
                @if (role.code === 'SYSTEM_ADMIN') {
                  <p class="role-note" style="margin-bottom:12px">علامات صلاحيات الإدارة الأساسية مثبتة لحماية قدرة الأدمن على إدارة المستخدمين والأدوار.</p>
                }
                @if (permissionsLoading()) {
                  <div class="pp-empty">جارٍ تحميل الصلاحيات...</div>
              } @else {
                <div class="role-matrix-wrap">
                  <table class="role-matrix-table">
                    <thead><tr><th class="col-module" scope="col">الوحدة</th>@for (operation of operations(); track operation) { <th scope="col">{{ operationName(operation) }}</th> }</tr></thead>
                    <tbody>
                      @for (module of modules(); track module) {
                        <tr>
                          <td class="col-module">{{ moduleName(module) }}</td>
                          @for (operation of operations(); track operation) {
                            <td>
                              @if (cell(module, operation); as permission) {
                                <input type="checkbox" *hasPermission="'Role.Edit'" [checked]="granted().has(permission.id)" [disabled]="saving() || isProtectedSystemPermission(role, permission.code)" [attr.aria-label]="moduleName(module) + ' - ' + operationName(operation)" (change)="toggle(permission.id, $any($event.target).checked)" />
                              } @else { <span class="ops-muted" style="font-size:11px">—</span> }
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
              @if (permissionsError()) { <p class="role-error" role="alert" style="margin-top:10px">{{ permissionsError() }}</p> }
              } @else {
                <div class="pp-empty">اختار دورًا من القائمة لعرض بياناته وصلاحياته.</div>
              }
            }
          </section>
        </section>
      </div>
    </main>
  `,
})
export class RolesMatrixComponent {
  private readonly api = inject(AdministrationApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly roles = signal<RoleDto[]>([]);
  protected readonly permissions = signal<PermissionDto[]>([]);
  protected readonly selected = signal<RoleDetail | null>(null);
  protected readonly granted = signal<Set<string>>(new Set());
  protected readonly rolesLoading = signal(true);
  protected readonly permissionsLoading = signal(true);
  protected readonly roleLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly detailsSaving = signal(false);
  protected readonly creatingRole = signal(false);
  protected readonly showCreateRole = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly detailsError = signal<string | null>(null);
  protected readonly permissionsError = signal<string | null>(null);
  protected readonly createForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9_-]{1,49}$/)]],
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(500)]],
  });
  protected readonly detailsForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(500)]],
    isActive: [true],
  });

  protected readonly seededCount = computed(() => this.roles().filter(role => role.isSeeded).length);
  protected readonly activeRoleCount = computed(() => this.roles().filter(role => role.isActive).length);
  protected readonly modules = computed(() => [...new Set(this.permissions().map(permission => permission.module))]);
  protected readonly operations = computed(() => [...new Set(this.permissions().map(permission => permission.operation))]);

  constructor() {
    this.loadRoles();
    this.api.listPermissions().pipe(finalize(() => this.permissionsLoading.set(false))).subscribe({
      next: items => {
        this.permissions.set(items);
        this.ensureSystemAdminCoreGrants(items);
      },
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

  protected openCreateRole(): void {
    this.createError.set(null);
    this.createForm.reset({ code: '', name: '', description: '' });
    this.showCreateRole.set(true);
  }

  protected closeCreateRole(): void {
    if (!this.creatingRole()) this.showCreateRole.set(false);
  }

  protected createRole(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    const value = this.createForm.getRawValue();
    const code = value.code?.trim().toUpperCase() ?? '';
    const name = value.name?.trim() ?? '';
    if (!code || !name) return;

    const request: RoleCreateRequest = { code, name, description: value.description?.trim() || null };
    this.createError.set(null);
    this.creatingRole.set(true);
    this.api.createRole(request).pipe(finalize(() => this.creatingRole.set(false))).subscribe({
      next: role => {
        this.roles.update(current => [...current, role].sort((a, b) => a.code.localeCompare(b.code)));
        this.showCreateRole.set(false);
        this.toasts.success('roles.saved');
        this.select(role);
      },
      error: error => this.createError.set(error?.status === 409 ? 'رمز الدور مستخدم بالفعل. اختر رمزًا آخر.' : 'تعذر إنشاء الدور. تحقق من صلاحيتك وحاول مرة أخرى.'),
    });
  }

  protected select(role: RoleDto): void {
    this.selected.set(null);
    this.roleLoading.set(true);
    this.detailsError.set(null);
    this.permissionsError.set(null);
    this.api.getRole(role.id).pipe(finalize(() => this.roleLoading.set(false))).subscribe({
      next: detail => {
        this.selected.set(detail);
        const grants = new Set(detail.permissions.map(permission => permission.id));
        if (detail.code === 'SYSTEM_ADMIN') {
          for (const code of SYSTEM_ADMIN_CORE) {
            const permission = this.permissions().find(item => item.code === code);
            if (permission) grants.add(permission.id);
          }
        }
        this.granted.set(grants);
        this.ensureSystemAdminCoreGrants();
        this.detailsForm.reset({ name: detail.name, description: detail.description ?? '', isActive: detail.isActive });
        if (detail.code === 'SYSTEM_ADMIN') this.detailsForm.controls.isActive.disable({ emitEvent: false });
        else this.detailsForm.controls.isActive.enable({ emitEvent: false });
      },
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

  protected cell(module: string, operation: string): PermissionDto | undefined {
    return this.permissions().find(permission => permission.module === module && permission.operation === operation);
  }

  protected roleName(role: Pick<RoleDto, 'code' | 'name' | 'isSeeded'>): string {
    if (role.isSeeded && !/[\u0600-\u06FF]/.test(role.name)) return arabicRoleLabel(role.code, role.name);
    return role.name || 'دور بدون اسم';
  }

  protected moduleName(module: string): string { return arabicModuleLabel(module); }
  protected operationName(operation: string): string { return arabicOperationLabel(operation); }

  protected isProtectedSystemPermission(role: RoleDto, permissionCode: string): boolean {
    return role.code === 'SYSTEM_ADMIN' && SYSTEM_ADMIN_CORE.has(permissionCode);
  }

  protected toggle(permissionId: string, checked: boolean): void {
    const next = new Set(this.granted());
    if (checked) next.add(permissionId);
    else next.delete(permissionId);
    this.granted.set(next);
  }

  protected saveDetails(): void {
    const role = this.selected();
    if (!role || this.detailsForm.invalid) {
      this.detailsForm.markAllAsTouched();
      return;
    }
    const value = this.detailsForm.getRawValue();
    const name = value.name?.trim() ?? '';
    if (!name) return;
    const isActive = role.code === 'SYSTEM_ADMIN' ? true : Boolean(value.isActive);
    const request: RoleUpdateRequest = { name, description: value.description?.trim() || null, isActive };
    this.detailsError.set(null);
    this.detailsSaving.set(true);
    this.api.updateRole(role.id, request).pipe(finalize(() => this.detailsSaving.set(false))).subscribe({
      next: () => {
        const updated = { ...role, ...request };
        this.selected.set({ ...updated, permissions: role.permissions });
        this.roles.update(items => items.map(item => item.id === role.id ? updated : item));
        this.toasts.success('roles.saved');
      },
      error: error => this.detailsError.set(error?.status === 409 ? 'لا يمكن تعطيل دور إدارة النظام.' : 'تعذر حفظ بيانات الدور. تحقق من الصلاحيات ثم أعد المحاولة.'),
    });
  }

  protected savePermissions(): void {
    const role = this.selected();
    if (!role) return;
    const permissionIds = new Set(this.granted());
    if (role.code === 'SYSTEM_ADMIN') {
      for (const code of SYSTEM_ADMIN_CORE) {
        const permission = this.permissions().find(item => item.code === code);
        if (permission) permissionIds.add(permission.id);
      }
    }
    this.permissionsError.set(null);
    this.saving.set(true);
    this.api.replaceRolePermissions(role.id, [...permissionIds]).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.granted.set(permissionIds);
        this.toasts.success('roles.saved');
        this.select(role);
      },
      error: error => this.permissionsError.set(error?.status === 409 ? 'لا يمكن إزالة صلاحيات إدارة النظام الأساسية.' : 'تعذر حفظ الصلاحيات. قد لا تملك صلاحية تفويض بعض العمليات.'),
    });
  }

  private ensureSystemAdminCoreGrants(catalog = this.permissions()): void {
    if (this.selected()?.code !== 'SYSTEM_ADMIN') return;
    const next = new Set(this.granted());
    for (const code of SYSTEM_ADMIN_CORE) {
      const permission = catalog.find(item => item.code === code);
      if (permission) next.add(permission.id);
    }
    this.granted.set(next);
  }

  private loadRoles(): void {
    this.rolesLoading.set(true);
    this.api.listRoles().pipe(finalize(() => this.rolesLoading.set(false))).subscribe({
      next: roles => {
        this.roles.set(roles);
        if (!this.selected() && roles.length > 0) this.select(roles[0]);
      },
      error: () => this.toasts.error('form.loadFailed'),
    });
  }
}
