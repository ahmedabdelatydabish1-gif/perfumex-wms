import {
  ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ConfirmDialogComponent } from '../feedback/confirm-dialog.component';
import { EmptyStateComponent } from '../feedback/empty-state.component';
import { LoadingSkeletonComponent } from '../feedback/loading-skeleton.component';
import { ToastService } from '../feedback/toast.service';
import { FormFieldComponent } from '../forms/form-field.component';
import { InputTemplate, InputTemplateService, TemplateVisibility } from './input-template.service';

/**
 * Applies a saved input template to a form, then the user edits the fields for that record.
 * Also saves the current form as a new template. Only the owner can delete a template, after confirming.
 */
@Component({
  selector: 'app-template-picker',
  imports: [
    TranslatePipe,
    FormFieldComponent,
    LoadingSkeletonComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="tp" [attr.aria-label]="'template.title' | t">
      <h3 class="tp__title">{{ 'template.title' | t }}</h3>

      @if (loading()) {
        <app-loading-skeleton [lines]="2" />
      } @else if (failed()) {
        <p class="tp__error" role="alert">{{ 'template.loadFailed' | t }}</p>
      } @else if (templates().length === 0) {
        <app-empty-state titleKey="template.none" hintKey="template.noneHint" />
      } @else {
        <ul class="tp__list">
          @for (item of templates(); track item.id) {
            <li class="tp__item">
              <button type="button" class="tp__apply" (click)="apply(item)">
                <span>{{ item.name }}</span>
                <span class="tp__meta">{{ 'template.visibility.' + item.visibility.toLowerCase() | t }}</span>
              </button>
              @if (item.isOwner) {
                <button type="button" class="tp__delete" (click)="pendingDelete.set(item)">
                  {{ 'template.delete' | t }}
                </button>
              }
            </li>
          }
        </ul>
      }

      <div class="tp__save">
        <app-form-field
          [label]="'template.name' | t"
          [labelFor]="nameId"
          [error]="nameError() ? ('template.nameRequired' | t) : null"
          [errorId]="nameErrorId"
        >
          <input
            class="tp__input"
            type="text"
            [id]="nameId"
            [value]="newName()"
            (input)="newName.set($any($event.target).value)"
          />
        </app-form-field>
        <label class="tp__label">
          {{ 'template.visibility' | t }}
          <select class="tp__select" (change)="visibility.set($any($event.target).value)">
            <option value="Private" [selected]="visibility() === 'Private'">{{ 'template.visibility.private' | t }}</option>
            <option value="Shared" [selected]="visibility() === 'Shared'">{{ 'template.visibility.shared' | t }}</option>
          </select>
        </label>
        <button type="button" class="tp__btn" [disabled]="saving()" (click)="saveAsTemplate()">
          {{ 'template.saveAs' | t }}
        </button>
      </div>

      <app-confirm-dialog
        [open]="pendingDelete() !== null"
        [action]="'delete'"
        (confirmed)="removePending()"
        (cancelled)="pendingDelete.set(null)"
      />
    </section>
  `,
  styles: [
    `
      .tp {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
      }
      .tp__title {
        margin: 0;
        font-size: var(--font-size-md);
      }
      .tp__list {
        display: grid;
        gap: var(--space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .tp__item {
        display: flex;
        gap: var(--space-2);
      }
      .tp__apply {
        flex: 1;
        display: flex;
        justify-content: space-between;
        min-height: 44px;
        padding: 0 var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        font: inherit;
        cursor: pointer;
      }
      .tp__meta {
        color: var(--color-muted);
        font-size: var(--font-size-sm);
      }
      .tp__delete,
      .tp__btn {
        min-height: 44px;
        padding: 0 var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        font: inherit;
        cursor: pointer;
      }
      .tp__save {
        display: grid;
        gap: var(--space-2);
        align-items: end;
      }
      .tp__input,
      .tp__select {
        min-height: 44px;
        padding: 0 var(--space-2);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        font: inherit;
      }
      .tp__label {
        display: grid;
        gap: var(--space-1);
        font-size: var(--font-size-sm);
      }
      .tp__error {
        color: var(--color-danger);
      }
    `,
  ],
})
export class TemplatePickerComponent implements OnInit {
  private readonly service = inject(InputTemplateService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** The form this picker belongs to, such as "warehouse". Templates are kept per form type. */
  readonly formType = input.required<string>();
  /** The form's current values, saved when the user saves a template. */
  readonly currentPayload = input<Record<string, unknown>>({});
  /** The template's values, to apply to the form. The user edits them for this record. */
  readonly applied = output<Record<string, unknown>>();

  readonly templates = signal<InputTemplate[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly newName = signal('');
  readonly nameError = signal(false);
  readonly visibility = signal<TemplateVisibility>('Private');
  readonly saving = signal(false);
  readonly pendingDelete = signal<InputTemplate | null>(null);

  readonly nameId = 'tp-name';
  readonly nameErrorId = 'tp-name-error';

  ngOnInit(): void {
    this.load();
  }

  apply(item: InputTemplate): void {
    try {
      this.applied.emit(JSON.parse(item.payloadJson) as Record<string, unknown>);
      this.toast.success('template.applied', { name: item.name });
    } catch {
      this.toast.error('template.loadFailed');
    }
  }

  saveAsTemplate(): void {
    const name = this.newName().trim();
    this.nameError.set(name.length === 0);
    if (!name) {
      return;
    }
    this.saving.set(true);
    this.service
      .create({
        formType: this.formType(),
        name,
        payloadJson: JSON.stringify(this.currentPayload()),
        visibility: this.visibility(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.templates.update((list) => [...list, created]);
          this.newName.set('');
          this.saving.set(false);
          this.toast.success('template.saved');
        },
        error: () => {
          this.saving.set(false);
          this.toast.error('template.saveFailed');
        },
      });
  }

  removePending(): void {
    const item = this.pendingDelete();
    this.pendingDelete.set(null);
    if (!item || !item.isOwner) {
      return;
    }
    this.service
      .remove(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.templates.update((list) => list.filter((template) => template.id !== item.id));
          this.toast.success('template.deleted');
        },
        error: () => this.toast.error('template.saveFailed'),
      });
  }

  private load(): void {
    this.loading.set(true);
    this.service
      .list(this.formType())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.templates.set(items);
          this.loading.set(false);
          this.failed.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.failed.set(true);
        },
      });
  }
}
