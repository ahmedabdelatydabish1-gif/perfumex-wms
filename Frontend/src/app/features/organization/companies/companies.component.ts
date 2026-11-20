import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import { CompanyDto, OrganizationApi } from '../organization.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

const LOCAL_STYLES = `
.comp-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.comp-table th { padding: 11px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; white-space: nowrap; }
.comp-table td { padding: 13px 16px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.comp-table tbody tr:hover { background: #fcfcfd; }
.comp-badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 9999px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.comp-badge--active { background: #ecfdf5; color: #047857; }
.comp-badge--inactive { background: #f3f4f6; color: #6b7280; }
.comp-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
`;

@Component({
  selector: 'app-companies',
  standalone: true,
  imports: [ReactiveFormsModule, SearchableSelectComponent, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Enterprise Hierarchy · الهيكل المؤسسي والشركات</div>
        <h1 class="pp-title">{{ 'org.companies.title' | t }}</h1>
        <p class="pp-subtitle">
          Manage legal entities, international tax registrations, base accounting currencies, and multi-branch company holdings.
        </p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--primary" *hasPermission="'Company.Create'" (click)="startCreate()">
          + {{ 'org.new' | t }}
        </button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Companies on This Page</div>
        <div class="pp-stat__value">{{ totalCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Active on This Page</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ activeCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Currencies Represented on Page</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ currencyCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Current Page Scope</div>
        <div class="pp-stat__value">{{ page() }} / {{ pageCount() }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <input
          class="pp-input"
          style="max-width:340px"
          [placeholder]="'form.searchPlaceholder' | t"
          (input)="searchInput$.next($any($event.target).value)"
          aria-label="Filter companies"
        />
        <div class="ops-muted" style="font-size:12px">
          Showing page {{ page() }} of {{ pageCount() }} ({{ rows().length }} items)
        </div>
      </div>

      <div class="pp-table-wrap">
        @if (loading()) {
          <div class="pp-empty">{{ 'form.loading' | t }}</div>
        } @else if (rows().length === 0) {
          <div class="pp-empty">{{ 'form.noResults' | t }}</div>
        } @else {
          <table class="comp-table">
            <thead>
              <tr>
                <th>{{ 'org.code' | t }}</th>
                <th>{{ 'org.name' | t }}</th>
                <th>Legal Name & Tax Reg</th>
                <th>{{ 'org.country' | t }}</th>
                <th>{{ 'org.currency' | t }}</th>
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
                    @if (row.contactEmail) {
                      <div class="ops-muted" style="font-size:12px">{{ row.contactEmail }}</div>
                    }
                  </td>
                  <td>
                    <div style="font-size:12.5px; color:#444">{{ row.legalName || '—' }}</div>
                    @if (row.taxRegistrationNumber || row.vatNumber) {
                      <div class="ops-mono ops-muted" style="font-size:11.5px">
                        Tax: {{ row.taxRegistrationNumber || 'N/A' }} · VAT: {{ row.vatNumber || 'N/A' }}
                      </div>
                    }
                  </td>
                  <td>{{ row.countryCode ?? '—' }}</td>
                  <td>
                    <span class="ops-mono" style="font-weight:600">{{ row.baseCurrencyCode ?? '—' }}</span>
                  </td>
                  <td>
                    <span [class]="row.isActive ? 'comp-badge comp-badge--active' : 'comp-badge comp-badge--inactive'">
                      {{ (row.isActive ? 'form.active' : 'form.inactive') | t }}
                    </span>
                  </td>
                  <td style="text-align:end">
                    <button
                      type="button"
                      class="pp-btn pp-btn--ghost pp-btn--sm"
                      *hasPermission="'Company.Edit'"
                      (click)="edit(row)"
                    >
                      {{ 'org.edit' | t }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <div class="pp-foot" style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px">
            <button
              type="button"
              class="pp-btn pp-btn--ghost pp-btn--sm"
              [disabled]="page() <= 1"
              (click)="goTo(page() - 1)"
            >
              {{ 'org.previous' | t }}
            </button>
            <span class="ops-mono ops-muted">{{ page() }} / {{ pageCount() }}</span>
            <button
              type="button"
              class="pp-btn pp-btn--ghost pp-btn--sm"
              [disabled]="page() >= pageCount()"
              (click)="goTo(page() + 1)"
            >
              {{ 'org.next' | t }}
            </button>
          </div>
        }
      </div>
    </section>

    <!-- Company Create / Edit Modal -->
    @if (editing()) {
      <div class="pp-overlay" (click)="cancel()">
        <div class="pp-modal" style="max-width:740px" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">{{ (editingId() ? 'org.companies.edit' : 'org.companies.new') | t }}</h2>
              <div class="pp-sub">Enterprise Legal Entity Definition & Banking Defaults</div>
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

              <div class="comp-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.code' | t }} *</label>
                  <input class="pp-input" formControlName="code" required maxlength="50" placeholder="e.g. PERF-CORP-01" />
                </div>
                <div class="pp-field">
                  <label>{{ 'org.name' | t }} *</label>
                  <input class="pp-input" formControlName="name" required maxlength="200" placeholder="Commercial Name" />
                </div>
              </div>

              <div class="pp-field">
                <label>{{ 'org.legalName' | t }}</label>
                <input class="pp-input" formControlName="legalName" maxlength="300" placeholder="Official Registered Legal Title" />
              </div>

              <div class="comp-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.taxNumber' | t }}</label>
                  <input class="pp-input" formControlName="taxRegistrationNumber" maxlength="100" placeholder="Tax Registration Number" />
                </div>
                <div class="pp-field">
                  <label>{{ 'org.vatNumber' | t }}</label>
                  <input class="pp-input" formControlName="vatNumber" maxlength="100" placeholder="VAT Certificate ID" />
                </div>
              </div>

              <div class="pp-field">
                <label>{{ 'org.address' | t }}</label>
                <input class="pp-input" formControlName="address" maxlength="1000" placeholder="Headquarters Street Address & P.O. Box" />
              </div>

              <div class="comp-grid-2">
                <div class="pp-field">
                  <app-searchable-select formControlName="countryId" lookup="countries" [label]="'org.country' | t" />
                </div>
                <div class="pp-field">
                  <app-searchable-select formControlName="baseCurrencyId" lookup="currencies" [label]="'org.currency' | t" />
                </div>
              </div>

              <div class="comp-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.contactName' | t }}</label>
                  <input class="pp-input" formControlName="contactName" maxlength="200" placeholder="Primary Contact Person" />
                </div>
                <div class="pp-field">
                  <label>{{ 'org.contactEmail' | t }}</label>
                  <input class="pp-input" formControlName="contactEmail" type="email" maxlength="320" placeholder="corporate@perfumex.com" />
                </div>
              </div>

              <div class="comp-grid-2">
                <div class="pp-field">
                  <label>{{ 'org.contactPhone' | t }}</label>
                  <input class="pp-input" formControlName="contactPhone" maxlength="50" placeholder="+966 11 000 0000" />
                </div>
                <div class="pp-field" style="display:flex; align-items:center; margin-top:22px">
                  <label style="display:flex; align-items:center; gap:8px; cursor:pointer">
                    <input type="checkbox" formControlName="isActive" />
                    <span>{{ 'form.active' | t }} Entity</span>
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

  protected readonly totalCount = computed(() => this.rows().length);
  protected readonly activeCount = computed(() => this.rows().filter((r) => r.isActive).length);
  protected readonly currencyCount = computed(() => new Set(this.rows().map((r) => r.baseCurrencyCode).filter(Boolean)).size || 1);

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
