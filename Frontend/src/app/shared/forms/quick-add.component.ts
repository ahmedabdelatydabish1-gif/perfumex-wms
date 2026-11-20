import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/http/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { nextFormId } from './form-control';
import { FormFieldComponent } from './form-field.component';
import { DefaultValuesService, MyDefaults } from './defaults.service';
import { guardEnterWhileChoosing } from './keyboard';
import { LookupItem } from './lookup.models';

export interface QuickAddField {
  key: string;
  labelKey: string;
  required?: boolean;
}

/** What the quick-add dialog needs to create one kind of record. */
export interface QuickAddConfig {
  /** Lookup name that selects use for this record kind. */
  lookup: string;
  /** API resource: GET {resource}/exists and POST {resource}/quick. */
  resource: string;
  /** Permission the user needs to create the record. The button is hidden without it. */
  permission: string;
  /** Translation key of the record's name, used in the title and the button. */
  entityKey: string;
  /** The fields the user types. */
  fields: QuickAddField[];
  /** Values the user never types, such as the branch, taken from the defaults. */
  extra?: (defaults: MyDefaults | null) => Record<string, unknown>;
}

/** Quick add for a warehouse: code and name typed, branch from the defaults, type General. */
export const CATEGORY_QUICK_ADD: QuickAddConfig = {
  lookup: "categories",
  resource: "categories",
  permission: "Category.Create",
  entityKey: "entity.category",
  fields: [
    { key: "code", labelKey: "form.code", required: true },
    { key: "name", labelKey: "form.name", required: true },
    { key: "nameAr", labelKey: "form.nameAr", required: false },
  ],
};

export const BRAND_QUICK_ADD: QuickAddConfig = {
  lookup: "brands",
  resource: "brands",
  permission: "Brand.Create",
  entityKey: "entity.brand",
  fields: [
    { key: "code", labelKey: "form.code", required: true },
    { key: "name", labelKey: "form.name", required: true },
    { key: "nameAr", labelKey: "form.nameAr", required: false },
  ],
};

export const MANUFACTURER_QUICK_ADD: QuickAddConfig = {
  lookup: 'manufacturers',
  resource: 'manufacturers',
  permission: 'Item.Create',
  entityKey: 'entity.manufacturer',
  fields: [
    { key: 'code', labelKey: 'form.code', required: true },
    { key: 'name', labelKey: 'form.name', required: true },
    { key: 'nameAr', labelKey: 'form.nameAr', required: false },
  ],
};

export const WAREHOUSE_QUICK_ADD: QuickAddConfig = {
  lookup: 'warehouses',
  resource: 'warehouses',
  permission: 'warehouses.create',
  entityKey: 'entity.warehouse',
  fields: [
    { key: 'code', labelKey: 'form.code', required: true },
    { key: 'name', labelKey: 'form.name', required: true },
  ],
  extra: (defaults) => ({ branchId: defaults?.branchId ?? null, type: 'General' }),
};

/**
 * "Add new ..." beside a select. Shown only with the create permission. The dialog checks for duplicates
 * before it saves, saves through the quick-create endpoint, and emits the new record so the caller can select
 * it. It is an overlay on the same page, so the form underneath keeps everything the user typed.
 */
@Component({
  selector: 'app-quick-add',
  imports: [FormFieldComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (canCreate()) {
      <button type="button" class="qa__open" [disabled]="disabled()" (click)="openDialog()">
        + {{ addLabel() }}
      </button>
    }
    @if (open()) {
      <div class="qa__overlay" (click)="close()">
        <div
          class="qa__dialog"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          (click)="$event.stopPropagation()"
          (keydown.escape)="close()"
        >
          <h2 class="qa__title" [attr.id]="titleId">{{ title() }}</h2>
          <form class="qa__form" novalidate (submit)="save($event)" (keydown)="guardEnter($event)">
            @for (field of config().fields; track field.key) {
              <app-form-field
                [label]="tr(field.labelKey)"
                [labelFor]="inputId(field.key)"
                [required]="!!field.required"
                [error]="fieldErrors()[field.key] ?? null"
                [errorId]="inputId(field.key) + '-error'"
              >
                <input
                  class="ctl"
                  type="text"
                  autocomplete="off"
                  [attr.id]="inputId(field.key)"
                  [attr.aria-invalid]="fieldErrors()[field.key] ? 'true' : null"
                  [attr.aria-required]="field.required ? 'true' : null"
                  [value]="fieldValue(field.key)"
                  (input)="setValue(field.key, $event)"
                  (blur)="checkDuplicates()"
                />
              </app-form-field>
            }
            @if (checking()) {
              <p class="qa__hint">{{ tr('quickAdd.checking') }}</p>
            }
            @if (duplicate()) {
              <p class="qa__error" role="alert">{{ duplicate() }}</p>
            }
            @if (serverError()) {
              <p class="qa__error" role="alert">{{ serverError() }}</p>
            }
            <div class="qa__actions">
              <button type="button" class="qa__btn" (click)="close()">{{ tr('quickAdd.cancel') }}</button>
              <button type="submit" class="qa__btn qa__btn--primary" [disabled]="saving() || !!duplicate()">
                {{ tr('quickAdd.save') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: inline-block;
      }
      .qa__open {
        min-height: 32px;
        padding: 0 var(--space-3);
        border: 1px dashed var(--color-brand);
        border-radius: var(--radius-sm);
        background: transparent;
        color: var(--color-brand);
        font: inherit;
        font-size: var(--font-size-sm);
        font-weight: var(--font-weight-strong);
        cursor: pointer;
      }
      .qa__open:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .qa__overlay {
        position: fixed;
        inset: 0;
        z-index: 1000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--space-4);
        background: rgb(0 0 0 / 35%);
      }
      .qa__dialog {
        width: min(480px, 100%);
        padding: var(--space-6);
        border-radius: var(--radius-lg);
        background: var(--color-surface);
        box-shadow: 0 16px 48px rgb(0 0 0 / 25%);
        text-align: start;
      }
      .qa__title {
        margin: 0 0 var(--space-4);
        font-size: var(--font-size-lg);
        color: var(--color-text);
      }
      .qa__form {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
      }
      .qa__hint {
        margin: 0;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .qa__error {
        margin: 0;
        font-size: var(--font-size-sm);
        color: var(--color-danger);
      }
      .qa__actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-2);
        margin-top: var(--space-2);
      }
      .qa__btn {
        min-height: 40px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        color: var(--color-text);
        font: inherit;
        cursor: pointer;
      }
      .qa__btn--primary {
        border-color: var(--color-brand);
        background: var(--color-brand);
        color: #fff;
      }
      .qa__btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `,
  ],
})
export class QuickAddComponent {
  readonly config = input.required<QuickAddConfig>();
  readonly disabled = input(false);
  /** The record the user just created. The caller selects it. */
  readonly created = output<LookupItem>();

  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly defaults = inject(DefaultValuesService);
  private readonly language = inject(LanguageService);
  readonly titleId = nextFormId('qa-title');
  readonly open = signal(false);
  readonly values = signal<Record<string, string>>({});
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly duplicate = signal<string | null>(null);
  readonly checking = signal(false);
  readonly saving = signal(false);
  readonly serverError = signal<string | null>(null);

  readonly canCreate = computed(() => this.auth.permissions().includes(this.config().permission));
  readonly addLabel = computed(() => this.tr('quickAdd.button', { entity: this.tr(this.config().entityKey) }));
  readonly title = computed(() => this.tr('quickAdd.title', { entity: this.tr(this.config().entityKey) }));
  readonly guardEnter = guardEnterWhileChoosing;

  fieldValue(key: string): string {
    return this.values()[key] ?? '';
  }

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  inputId(key: string): string {
    return `${this.titleId}-${key}`;
  }

  openDialog(): void {
    if (!this.canCreate()) return;
    this.values.set({});
    this.fieldErrors.set({});
    this.duplicate.set(null);
    this.serverError.set(null);
    this.open.set(true);
    this.defaults.load().subscribe({ error: () => undefined });
    const first = this.config().fields[0];
    if (first) {
      queueMicrotask(() => document.getElementById(this.inputId(first.key))?.focus());
    }
  }

  close(): void {
    this.open.set(false);
  }

  setValue(key: string, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.values.update((current) => ({ ...current, [key]: value }));
    this.duplicate.set(null);
  }

  /** Asks the server whether the code or name already exists. Blocks saving while it does. */
  checkDuplicates(): void {
    const current = this.values();
    const code = current['code']?.trim() ?? '';
    const name = current['name']?.trim() ?? '';
    if (!code && !name) return;
    let params = '';
    if (code) params += `code=${encodeURIComponent(code)}`;
    if (name) params += `${params ? '&' : ''}name=${encodeURIComponent(name)}`;
    this.checking.set(true);
    this.http
      .get<{ exists: boolean; field: string | null }>(
        `${environment.apiBaseUrl}/${this.config().resource}/exists?${params}`,
      )
      .subscribe({
        next: (result) => {
          this.checking.set(false);
          this.duplicate.set(result.exists ? this.tr('quickAdd.duplicate', { field: result.field ?? '' }) : null);
        },
        error: () => this.checking.set(false),
      });
  }

  save(event: Event): void {
    event.preventDefault();
    const current = this.values();
    const missing: Record<string, string> = {};
    for (const field of this.config().fields) {
      if (field.required && !(current[field.key]?.trim())) {
        missing[field.key] = this.tr('validation.required');
      }
    }
    this.fieldErrors.set(missing);
    if (Object.keys(missing).length > 0 || this.duplicate()) return;

    const body = {
      ...Object.fromEntries(this.config().fields.map((field) => [field.key, current[field.key]?.trim() ?? null])),
      ...(this.config().extra?.(this.defaults.current()) ?? {}),
    };
    this.saving.set(true);
    this.serverError.set(null);
    this.http.post<LookupItem>(`${environment.apiBaseUrl}/${this.config().resource}/quick`, body).subscribe({
      next: (item) => {
        this.saving.set(false);
        this.open.set(false);
        this.created.emit(item);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (error instanceof ApiError) {
          this.serverError.set(error.message);
          const byField: Record<string, string> = {};
          for (const issue of error.errors) {
            byField[issue.field.charAt(0).toLowerCase() + issue.field.slice(1)] = issue.message;
          }
          this.fieldErrors.set(byField);
        } else {
          this.serverError.set(this.tr('form.loadFailed'));
        }
      },
    });
  }
}
