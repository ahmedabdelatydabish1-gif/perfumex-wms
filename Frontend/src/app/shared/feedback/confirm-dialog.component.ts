import {
  ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, viewChild,
} from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { nextFormId } from '../forms/form-control';
import { FormFieldComponent } from '../forms/form-field.component';

export type SensitiveAction =
  | 'cancel' | 'reverse' | 'delete' | 'approve' | 'writeOff'
  | 'deactivate' | 'suspend' | 'report' | 'correct' | 'reject' | 'release';

export interface SensitiveActionRule {
  /** The user must type a reason before the action can run. */
  readonly reasonRequired: boolean;
  /** Red confirm button for actions that are hard to undo. */
  readonly danger: boolean;
}

/** Which sensitive actions need a reason, and which look dangerous. */
export const SENSITIVE_ACTIONS: Record<SensitiveAction, SensitiveActionRule> = {
  cancel: { reasonRequired: true, danger: true },
  reverse: { reasonRequired: true, danger: true },
  delete: { reasonRequired: false, danger: true },
  approve: { reasonRequired: false, danger: false },
  writeOff: { reasonRequired: true, danger: true },
  deactivate: { reasonRequired: false, danger: true },
  suspend: { reasonRequired: true, danger: true },
  report: { reasonRequired: true, danger: false },
  correct: { reasonRequired: true, danger: false },
  reject: { reasonRequired: true, danger: true },
  release: { reasonRequired: true, danger: false },
};

export const MIN_REASON_LENGTH = 3;

/**
 * Asks the user to confirm a sensitive action. It emits the trimmed reason (null when none is needed)
 * only once the reason check passes. Escape and a click on the backdrop cancel.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [FormFieldComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="cd__overlay" (click)="cancel()">
        <div
          class="cd__dialog"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          [attr.aria-describedby]="messageId"
          (click)="$event.stopPropagation()"
          (keydown.escape)="cancel()"
        >
          <h2 class="cd__title" [attr.id]="titleId">{{ 'confirm.' + action() + '.title' | t }}</h2>
          <p class="cd__message" [attr.id]="messageId">{{ 'confirm.' + action() + '.message' | t }}</p>
          @if (rule().reasonRequired) {
            <app-form-field
              [label]="'confirm.reason' | t"
              [labelFor]="reasonId"
              [required]="true"
              [error]="reasonError()"
              [errorId]="reasonErrorId"
            >
              <textarea
                #reason
                class="cd__reason"
                [id]="reasonId"
                rows="3"
                [value]="reasonText()"
                [attr.aria-invalid]="reasonError() ? 'true' : null"
                [attr.aria-describedby]="reasonError() ? reasonErrorId : null"
                (input)="reasonText.set($any($event.target).value)"
              ></textarea>
            </app-form-field>
          }
          <div class="cd__actions">
            <button type="button" class="cd__btn" (click)="cancel()">{{ 'confirm.keep' | t }}</button>
            <button
              #confirmBtn
              type="button"
              class="cd__btn"
              [class.cd__btn--danger]="rule().danger"
              (click)="confirm()"
            >{{ 'confirm.' + action() + '.button' | t }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .cd__overlay {
        position: fixed;
        inset: 0;
        z-index: 1100;
        display: grid;
        place-items: center;
        padding: var(--space-4);
        background: rgba(15, 23, 42, 0.65);
        backdrop-filter: blur(4px);
      }
      .cd__dialog {
        width: min(440px, 100%);
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
        padding: var(--space-6);
        border-radius: var(--radius-lg);
        background: var(--color-surface);
        box-shadow: var(--shadow-lg);
        border: 1px solid var(--color-border);
      }
      .cd__title {
        margin: 0;
        font-size: var(--font-size-lg);
      }
      .cd__message {
        margin: 0;
        color: var(--color-muted);
      }
      .cd__reason {
        width: 100%;
        min-height: 88px;
        padding: var(--space-2);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        font: inherit;
        resize: vertical;
      }
      .cd__actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: var(--space-2);
      }
      .cd__btn {
        min-height: 44px;
        min-width: 96px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        box-shadow: var(--shadow-lg);
        border: 1px solid var(--color-border);
        font: inherit;
        cursor: pointer;
      }
      .cd__btn--danger {
        border-color: var(--color-danger);
        background: var(--color-danger);
        color: #fff;
      }
    `,
  ],
})
export class ConfirmDialogComponent {
  private readonly lang = inject(LanguageService);

  readonly open = input(false);
  readonly action = input.required<SensitiveAction>();
  readonly confirmed = output<string | null>();
  readonly cancelled = output<void>();

  readonly reasonText = signal('');
  readonly attempted = signal(false);
  readonly reasonId = nextFormId('cd-reason');
  readonly reasonErrorId = `${this.reasonId}-error`;
  readonly titleId = nextFormId('cd-title');
  readonly messageId = nextFormId('cd-message');

  private readonly reasonInput = viewChild<ElementRef<HTMLTextAreaElement>>('reason');
  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmBtn');

  readonly rule = computed(() => SENSITIVE_ACTIONS[this.action()]);

  readonly reasonError = computed<string | null>(() => {
    if (!this.attempted() || this.reasonText().trim().length >= MIN_REASON_LENGTH) {
      return null;
    }
    return translateText(this.lang.lang(), 'confirm.reason.required', { n: MIN_REASON_LENGTH });
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.reasonText.set('');
        this.attempted.set(false);
        setTimeout(() => {
          (this.reasonInput()?.nativeElement ?? this.confirmButton()?.nativeElement)?.focus();
        });
      }
    });
  }

  confirm(): void {
    if (!this.rule().reasonRequired) {
      this.confirmed.emit(null);
      return;
    }
    this.attempted.set(true);
    const reason = this.reasonText().trim();
    if (reason.length < MIN_REASON_LENGTH) {
      this.reasonInput()?.nativeElement.focus();
      return;
    }
    this.confirmed.emit(reason);
  }

  cancel(): void {
    this.cancelled.emit();
  }
}
