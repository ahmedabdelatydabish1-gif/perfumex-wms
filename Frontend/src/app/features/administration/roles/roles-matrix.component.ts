import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { finalize } from 'rxjs';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, PermissionDto, RoleDetail, RoleDto } from '../administration.api';

/** Roles and their permissions as a matrix: modules down, operations across. Seeded roles are read-only. */
@Component({
  selector: 'app-roles-matrix',
  imports: [MatButtonModule, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="roles">
      <h1>{{ 'roles.title' | t }}</h1>
      <div class="roles__split">
        <ul class="roles__list" [attr.aria-label]="'roles.title' | t">
          @for (role of roles(); track role.id) {
            <li>
              <button type="button" class="roles__item" [class.is-selected]="selected()?.id === role.id" [attr.aria-pressed]="selected()?.id === role.id" (click)="select(role)">
                {{ role.name }} <small>{{ role.code }}</small>
              </button>
            </li>
          }
        </ul>

        <div class="roles__matrix-wrap">
          @if (selected(); as role) {
            <h2>{{ role.name }}</h2>
            @if (role.isSeeded) { <p class="roles__hint">{{ 'roles.readOnly' | t }}</p> }
            <div class="roles__scroll">
              <table class="roles__matrix">
                <thead>
                  <tr>
                    <th scope="col">{{ 'roles.module' | t }}</th>
                    @for (operation of operations(); track operation) {
                      <th scope="col">{{ operation }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (module of modules(); track module) {
                    <tr>
                      <th scope="row">{{ module }}</th>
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
                          }
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="roles__actions">
              <button mat-flat-button type="button" *hasPermission="'Role.Edit'" [disabled]="role.isSeeded || saving()" (click)="save()">{{ 'form.save' | t }}</button>
            </div>
          }
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .roles { display: grid; gap: 16px; }
      .roles__split { display: grid; grid-template-columns: minmax(180px, 240px) 1fr; gap: 16px; }
      .roles__list { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
      .roles__item { width: 100%; text-align: start; padding: 10px; border-radius: 8px; border: 1px solid transparent; background: none; cursor: pointer; }
      .roles__item.is-selected { border-color: currentColor; font-weight: 600; }
      .roles__item small, .roles__hint { opacity: 0.7; }
      .roles__scroll { overflow-x: auto; }
      .roles__matrix { border-collapse: collapse; min-width: 100%; }
      .roles__matrix th, .roles__matrix td { padding: 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: center; }
      .roles__matrix th[scope='row'] { text-align: start; }
      .roles__actions { display: flex; justify-content: flex-end; margin-top: 12px; }
      @media (max-width: 720px) { .roles__split { grid-template-columns: 1fr; } }
    `,
  ],
})
export class RolesMatrixComponent {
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
