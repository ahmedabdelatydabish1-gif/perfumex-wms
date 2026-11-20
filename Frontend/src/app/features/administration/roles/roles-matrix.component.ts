import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, PermissionDto, RoleDetail, RoleDto } from '../administration.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const LOCAL_STYLES = `
.roles-layout { display: grid; grid-template-columns: 280px 1fr; gap: 20px; align-items: start; }
.roles-sidebar { background: #fff; border: 1px solid #e7e5e4; border-radius: 12px; padding: 12px; display: grid; gap: 6px; }
.role-nav-btn { width: 100%; text-align: start; padding: 12px 14px; border-radius: 8px; border: 1px solid transparent; background: transparent; cursor: pointer; transition: all .15s ease; display: flex; flex-direction: column; gap: 2px; }
.role-nav-btn:hover { background: #fafaf9; border-color: #e7e5e4; }
.role-nav-btn.is-active { background: #fbf7ee; border-color: #c5a880; box-shadow: 0 1px 3px rgba(146, 114, 56, 0.08); }
.role-matrix-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.role-matrix-table th { padding: 10px 12px; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; text-align: center; }
.role-matrix-table th.col-module { text-align: start; min-width: 160px; }
.role-matrix-table td { padding: 9px 12px; border-bottom: 1px solid #f5f5f4; text-align: center; }
.role-matrix-table tbody tr:hover { background: #fcfcfd; }
.role-matrix-table input[type="checkbox"] { width: 16px; height: 16px; accent-color: #927238; cursor: pointer; }
.role-matrix-table input[type="checkbox"]:disabled { opacity: 0.5; cursor: not-allowed; }
@media (max-width: 900px) {
  .roles-layout { grid-template-columns: 1fr; }
}
`;

@Component({
  selector: 'app-roles-matrix',
  standalone: true,
  imports: [HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Security Governance · الأدوار والصلاحيات</div>
        <h1 class="pp-title">{{ 'roles.title' | t }}</h1>
        <p class="pp-subtitle">
          Fine-grained Role-Based Access Control (RBAC) matrix governing permissions across inventory, inbound, outbound, perfume ops, and system administration.
        </p>
      </div>
      @if (selected(); as role) {
        <div class="pp-actions">
          <button
            type="button"
            class="pp-btn pp-btn--primary"
            *hasPermission="'Role.Edit'"
            [disabled]="role.isSeeded || saving()"
            (click)="save()"
          >
            {{ saving() ? 'Saving...' : ('form.save' | t) }}
          </button>
        </div>
      }
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Configured System Roles</div>
        <div class="pp-stat__value">{{ roles().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Protected System Seeded</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ seededCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Total Permission Nodes</div>
        <div class="pp-stat__value">{{ permissions().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Active Role Selected</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ selected()?.name || 'None' }}</div>
      </div>
    </section>

    <div class="roles-layout">
      <!-- Roles Selection Sidebar -->
      <aside class="roles-sidebar" [attr.aria-label]="'roles.title' | t">
        <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:#78716c; padding:4px 8px">
          Select Security Role
        </div>
        @for (role of roles(); track role.id) {
          <button
            type="button"
            class="role-nav-btn"
            [class.is-active]="selected()?.id === role.id"
            [attr.aria-pressed]="selected()?.id === role.id"
            (click)="select(role)"
          >
            <div style="display:flex; justify-content:space-between; align-items:center; width:100%">
              <strong style="color:#1c1917">{{ role.name }}</strong>
              @if (role.isSeeded) {
                <span class="ops-badge" style="font-size:10px; background:#f4efe6; color:#785e2f">Seeded</span>
              }
            </div>
            <div class="ops-mono ops-muted" style="font-size:11px">{{ role.code }}</div>
          </button>
        }
      </aside>

      <!-- Matrix Panel -->
      <section class="pp-panel">
        @if (selected(); as role) {
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:8px">
            <div>
              <h2 style="font-size:17px; font-weight:700; color:#1c1917; margin:0">{{ role.name }}</h2>
              <div class="ops-mono ops-muted" style="font-size:12px; margin-top:2px">
                Code: {{ role.code }} · {{ role.description || 'Enterprise role definition' }}
              </div>
            </div>
            @if (role.isSeeded) {
              <div class="pp-guard" style="margin:0; padding:6px 12px">
                <span class="pp-guard__mark">!</span>
                <span style="font-size:12px">{{ 'roles.readOnly' | t }}</span>
              </div>
            }
          </div>

          <div class="pp-table-wrap">
            <table class="role-matrix-table">
              <thead>
                <tr>
                  <th class="col-module" scope="col">{{ 'roles.module' | t }}</th>
                  @for (operation of operations(); track operation) {
                    <th scope="col">{{ operation }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (module of modules(); track module) {
                  <tr>
                    <td class="col-module" style="text-align:start; font-weight:600; color:#1c1917">
                      {{ module }}
                    </td>
                    @for (operation of operations(); track operation) {
                      <td>
                        @if (cell(module, operation); as permission) {
                          <input
                            type="checkbox"
                            [checked]="granted().has(permission.id)"
                            [disabled]="role.isSeeded || !canEdit()"
                            [attr.aria-label]="permission.code"
                            (change)="toggle(permission.id, $any($event.target).checked)"
                          />
                        } @else {
                          <span class="ops-muted" style="font-size:11px">—</span>
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div style="display:flex; justify-content:flex-end; margin-top:16px">
            <button
              type="button"
              class="pp-btn pp-btn--primary"
              *hasPermission="'Role.Edit'"
              [disabled]="role.isSeeded || saving()"
              (click)="save()"
            >
              {{ saving() ? 'Saving...' : ('form.save' | t) }}
            </button>
          </div>
        } @else {
          <div class="pp-empty">Select a role from the left sidebar to inspect and configure permissions.</div>
        }
      </section>
    </div>
  `,
})
export class RolesMatrixComponent {
  protected readonly seededCount = computed(() => this.roles().filter(r => r.isSeeded).length);

  private readonly api = inject(AdministrationApi);
  private readonly toasts = inject(ToastService);

  protected readonly roles = signal<RoleDto[]>([]);
  protected readonly permissions = signal<PermissionDto[]>([]);
  protected readonly selected = signal<RoleDetail | null>(null);
  protected readonly granted = signal<Set<string>>(new Set());
  protected readonly saving = signal(false);
  protected readonly canEdit = signal(true);

  /** Module codes in catalog order. */
  protected readonly modules = computed(() => [...new Set(this.permissions().map((permission) => permission.module))]);
  /** Operations in catalog order, taken from the data rather than a fixed list. */
  protected readonly operations = computed(() => [...new Set(this.permissions().map((permission) => permission.operation))]);

  constructor() {
    this.api.listRoles().subscribe({ next: (roles) => this.roles.set(roles), error: () => this.toasts.error('form.loadFailed') });
    this.api.listPermissions().subscribe({ next: (items) => this.permissions.set(items), error: () => this.toasts.error('form.loadFailed') });
  }

  protected select(role: RoleDto): void {
    this.api.getRole(role.id).subscribe({
      next: (detail) => {
        this.selected.set(detail);
        this.granted.set(new Set(detail.permissions.map((permission) => permission.id)));
      },
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

  protected cell(module: string, operation: string): PermissionDto | undefined {
    return this.permissions().find((permission) => permission.module === module && permission.operation === operation);
  }

  protected toggle(permissionId: string, checked: boolean): void {
    const next = new Set(this.granted());
    if (checked) next.add(permissionId);
    else next.delete(permissionId);
    this.granted.set(next);
  }

  protected save(): void {
    const role = this.selected();
    if (!role) return;
    this.saving.set(true);
    this.api
      .replaceRolePermissions(role.id, [...this.granted()])
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.toasts.success('roles.saved'),
        error: () => this.toasts.error('roles.saveFailed'),
      });
  }
}
