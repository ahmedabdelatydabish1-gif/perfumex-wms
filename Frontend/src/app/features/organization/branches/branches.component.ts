import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import { ToastService } from '../../../shared/feedback/toast.service';
import { BranchDto, OrganizationApi } from '../organization.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const LOCAL_STYLES = `
.branch-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.branch-table th { padding: 11px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; white-space: nowrap; }
.branch-table td { padding: 13px 16px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.branch-table tbody tr:hover { background: #fcfcfd; }
.branch-badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 9999px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.branch-badge--active { background: #ecfdf5; color: #047857; }
.branch-badge--inactive { background: #f3f4f6; color: #6b7280; }
.branch-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
`;

@Component({
  selector: 'app-branches',
  standalone: true,
  imports: [ReactiveFormsModule, SearchableSelectComponent, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Distribution Nodes · الفروع والمراكز الإقليمية</div>
        <h1 class="pp-title">{{ 'org.branches.title' | t }}</h1>
        <p class="pp-subtitle">
          Manage operational branches, regional fulfillment hubs, designated station managers, and company-assigned logistics nodes.
        </p>
      </div>
      <div class="pp-actions">
        <button
          type="button"
          class="pp-btn pp-btn--primary"
          *hasPermission="'Branch.Create'"
          [disabled]="!companyFilter.value"
          (click)="startCreate()"
        >
          + {{ 'org.new' | t }}
        </button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Branches Loaded for Selected Company</div>
        <div class="pp-stat__value">{{ totalBranches() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Active in Loaded Branches</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ activeBranches() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Managers Assigned in Loaded Branches</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ managerCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Company Scope Selected</div>
        <div class="pp-stat__value">{{ companyFilter.value ? 'Configured' : 'Select Company' }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar" style="gap:16px; align-items:center">
        <div style="min-width:280px">
          <app-searchable-select
            [formControl]="companyFilter"
            lookup="companies"
            [label]="'org.branches.company' | t"
            [allowClear]="false"
          />
        </div>

        <input
          class="pp-input"
          style="max-width:320px"
          [placeholder]="'form.searchPlaceholder' | t"
          [disabled]="!companyFilter.value"
          (input)="searchInput$.next($any($event.target).value)"
          aria-label="Filter branches"
        />

        <div class="ops-muted" style="margin-inline-start:auto; font-size:12px">
          {{ companyFilter.value ? (rows().length + ' branch nodes registered') : 'Select a company to view branches' }}
        </div>
      </div>

      <div class="pp-table-wrap">
        @if (!companyFilter.value) {
          <div class="pp-empty">{{ 'org.branches.pickCompany' | t }}</div>
        } @else if (loading()) {
          <div class="pp-empty">{{ 'form.loading' | t }}</div>
        } @else if (rows().length === 0) {
          <div class="pp-empty">{{ 'form.noResults' | t }}</div>
        } @else {
          <table class="branch-table">
            <thead>
              <tr>
                <th>{{ 'org.code' | t }}</th>
                <th>{{ 'org.name' | t }}</th>
                <th>{{ 'org.address' | t }}</th>
                <th>Station Manager</th>
                <th>Contact Phone & Email</th>
                <th>{{ 'org.status' | t }}</th>
                <th style="text-align:end">{{ 'org.actions' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr [style.opacity]="row.isActive ? '1' : '0.6'">
                  <td>
                    <span class="ops-mono" style="font-weight:700">{{ row.code }}</span>
                  </td>
                  <td>
                    <div style="font-weight:600; color:#1c1917">{{ row.name }}</div>
                  </td>
                  <td>
                    <div style="max-width:240px; font-size:12.5px; color:#444">{{ row.address ?? '—' }}</div>
                  </td>
                  <td>
                    <div class="ops-mono" style="font-size:12px; color:#78716c">
                      {{ row.managerUserId ? ('User ID: ' + row.managerUserId.substring(0, 8)) : '— Unassigned —' }}
                    </div>
                  </td>
                  <td>
                    <div style="font-size:12px">{{ row.contactPhone || '—' }}</div>
                    @if (row.contactEmail) {
                      <div class="ops-muted" style="font-size:11.5px">{{ row.contactEmail }}</div>
                    }
                  </td>
                  <td>
                    <span [class]="row.isActive ? 'branch-badge branch-badge--active' : 'branch-badge branch-badge--inactive'">
                      {{ (row.isActive ? 'form.active' : 'form.inactive') | t }}
                    </span>
                  </td>
                  <td style="text-align:end">
                    <button
                      type="button"
                      class="pp-btn pp-btn--ghost pp-btn--sm"
                      *hasPermission="'Branch.Edit'"
                      (click)="edit(row)"
                    >
                      {{ 'org.edit' | t }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </section>

    <!-- Branch Modal -->
    @if (editing()) {
      <div class="pp-overlay" (click)="cancel()">
        <div class="pp-modal" style="max-width:700px" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">{{ (editingId() ? 'org.branches.edit' : 'org.branches.new') | t }}</h2>
              <div class="pp-sub">Regional Logistics Branch & Station Manager Configuration</div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="cancel()">×</button>
          </div>

          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="pp-modal__body">
              @if (formError()) {
                <div class="pp-guard" style="margin-bottom:12px">
                  <span class="pp-guard__mark">!</span>
                  <div>{{ formError() }}</div>
                </div>
              }

              <div class="branch-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.code' | t }} *</label>
                  <input class="pp-input" formControlName="code" required maxlength="50" placeholder="e.g. BR-RUH-01" />
                </div>
                <div class="pp-field">
                  <label>{{ 'org.name' | t }} *</label>
                  <input class="pp-input" formControlName="name" required maxlength="200" placeholder="Branch Display Name" />
                </div>
              </div>

              <div class="pp-field">
                <label>{{ 'org.address' | t }}</label>
                <input class="pp-input" formControlName="address" maxlength="1000" placeholder="Warehouse address, zone, postal code" />
              </div>

              <div class="pp-field">
                <app-searchable-select formControlName="managerUserId" lookup="users" [label]="'org.branches.manager' | t" />
              </div>

              <div class="branch-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.contactName' | t }}</label>
                  <input class="pp-input" formControlName="contactName" maxlength="200" placeholder="Branch Contact" />
                </div>
                <div class="pp-field">
                  <label>{{ 'org.contactEmail' | t }}</label>
                  <input class="pp-input" formControlName="contactEmail" type="email" maxlength="320" placeholder="branch@perfumex.com" />
                </div>
              </div>

              <div class="branch-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.contactPhone' | t }}</label>
                  <input class="pp-input" formControlName="contactPhone" maxlength="50" placeholder="+966 50 000 0000" />
                </div>
                <div class="pp-field" style="display:flex; align-items:center; margin-top:22px">
                  <label style="display:flex; align-items:center; gap:8px; cursor:pointer">
                    <input type="checkbox" formControlName="isActive" />
                    <span>{{ 'form.active' | t }} Operational Hub</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="pp-modal__foot">
              <button type="button" class="pp-btn" (click)="cancel()">{{ 'form.cancel' | t }}</button>
              <button type="submit" class="pp-btn pp-btn--primary" [disabled]="saving()">
                {{ saving() ? 'Saving...' : ('form.save' | t) }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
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

  protected readonly totalBranches = computed(() => this.rows().length);
  protected readonly activeBranches = computed(() => this.rows().filter((b) => b.isActive).length);
  protected readonly managerCount = computed(() => this.rows().filter((b) => !!b.managerUserId).length);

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
