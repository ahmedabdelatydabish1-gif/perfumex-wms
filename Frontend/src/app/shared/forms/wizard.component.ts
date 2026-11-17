import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal } from '@angular/core';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { LanguageService } from '../../core/i18n/language.service';

export interface WizardStep {
  id: string;
  label: string;
  /** The problems that keep the user from leaving this step. Read on demand, so it sees current values. */
  errors: () => string[];
}

/**
 * Multi-step form. The caller puts the current step's fields in the projected content and switches them
 * with the `current` index. The wizard adds the step bar, per-step validation, and a Review step that lists
 * every problem with a link back to its step. Moving forward is blocked while an earlier step has problems.
 */
@Component({
  selector: 'app-wizard',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wz">
      <p class="wz__progress" aria-live="polite">{{ tr('wizard.step', { n: current() + 1, total: total() }) }}</p>
      <ol class="wz__steps" [attr.aria-label]="tr('wizard.progress')">
        @for (step of steps(); track step.id; let i = $index) {
          <li>
            <button
              type="button"
              class="wz__step"
              [class.wz__step--current]="i === current()"
              [class.wz__step--error]="i < current() && stepErrors(i).length > 0"
              [attr.aria-current]="i === current() ? 'step' : null"
              (click)="goTo(i)"
            >
              <span class="wz__num">{{ i + 1 }}</span>
              <span>{{ step.label }}</span>
            </button>
          </li>
        }
        <li>
          <button
            type="button"
            class="wz__step"
            [class.wz__step--current]="isReview()"
            [attr.aria-current]="isReview() ? 'step' : null"
            (click)="goTo(steps().length)"
          >
            <span class="wz__num">{{ steps().length + 1 }}</span>
            <span>{{ tr('wizard.review') }}</span>
          </button>
        </li>
      </ol>

      @if (!isReview()) {
        @if (showErrors() && stepErrors(current()).length > 0) {
          <div class="wz__alert" role="alert">
            @for (message of stepErrors(current()); track $index) {
              <p>{{ message }}</p>
            }
          </div>
        }
        <div class="wz__body">
          <ng-content />
        </div>
      } @else {
        <section class="wz__review" [attr.aria-label]="tr('wizard.review')">
          <h3 class="wz__heading">{{ tr('wizard.review') }}</h3>
          @if (allErrors().length > 0) {
            <div class="wz__alert" role="alert">
              <p class="wz__alert-title">{{ tr('wizard.missing') }}</p>
              @for (step of steps(); track step.id; let i = $index) {
                @if (stepErrors(i).length > 0) {
                  <div class="wz__group">
                    <button type="button" class="wz__link" (click)="goTo(i)">
                      {{ tr('wizard.goTo') }}: {{ step.label }}
                    </button>
                    @for (message of stepErrors(i); track $index) {
                      <p>{{ message }}</p>
                    }
                  </div>
                }
              }
            </div>
          } @else {
            <p class="wz__ok">{{ tr('wizard.ready') }}</p>
          }
        </section>
      }

      <div class="wz__footer">
        <button type="button" class="wz__btn" [disabled]="current() === 0" (click)="goTo(current() - 1)">
          {{ tr('wizard.back') }}
        </button>
        @if (isReview()) {
          <button
            type="button"
            class="wz__btn wz__btn--primary"
            [disabled]="allErrors().length > 0 || saving()"
            (click)="save.emit()"
          >
            {{ tr('wizard.save') }}
          </button>
        } @else {
          <button type="button" class="wz__btn wz__btn--primary" (click)="next()">{{ tr('wizard.next') }}</button>
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .wz {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
        text-align: start;
      }
      .wz__progress {
        margin: 0;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .wz__steps {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .wz__step {
        min-height: 40px;
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
        padding: 0 var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: 999px;
        background: var(--color-surface);
        color: var(--color-text);
        font: inherit;
        font-size: var(--font-size-sm);
        cursor: pointer;
      }
      .wz__step--current {
        border-color: var(--color-brand);
        color: var(--color-brand);
        font-weight: var(--font-weight-strong);
      }
      .wz__step--error {
        border-color: var(--color-danger);
        color: var(--color-danger);
      }
      .wz__num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: var(--color-background);
        font-size: 12px;
      }
      .wz__body,
      .wz__review {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
      }
      .wz__heading {
        margin: 0;
        font-size: var(--font-size-lg);
      }
      .wz__alert {
        padding: var(--space-3) var(--space-4);
        border: 1px solid var(--color-danger);
        border-radius: var(--radius-md);
        background: color-mix(in srgb, var(--color-danger) 8%, transparent);
        color: var(--color-danger);
      }
      .wz__alert p {
        margin: var(--space-1) 0;
      }
      .wz__alert-title {
        font-weight: var(--font-weight-strong);
      }
      .wz__group {
        margin-top: var(--space-2);
      }
      .wz__link {
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--color-brand);
        font: inherit;
        font-weight: var(--font-weight-strong);
        text-decoration: underline;
        cursor: pointer;
      }
      .wz__ok {
        margin: 0;
        color: #2e7d32;
      }
      .wz__footer {
        display: flex;
        justify-content: space-between;
        gap: var(--space-2);
        padding-top: var(--space-3);
        border-top: 1px solid var(--color-border);
      }
      .wz__btn {
        min-height: 40px;
        min-width: 96px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        color: var(--color-text);
        font: inherit;
        cursor: pointer;
      }
      .wz__btn--primary {
        border-color: var(--color-brand);
        background: var(--color-brand);
        color: #fff;
      }
      .wz__btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    `,
  ],
})
export class WizardComponent {
  readonly steps = input.required<WizardStep[]>();
  readonly current = model(0);
  readonly saving = input(false);
  /** The Review step's Save button. */
  readonly save = output<void>();

  private readonly language = inject(LanguageService);
  readonly showErrors = signal(false);
  readonly total = computed(() => this.steps().length + 1);
  readonly isReview = computed(() => this.current() >= this.steps().length);

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  stepErrors(index: number): string[] {
    return this.steps()[index]?.errors() ?? [];
  }

  allErrors(): string[] {
    return this.steps().flatMap((_, index) => this.stepErrors(index));
  }

  next(): void {
    if (this.stepErrors(this.current()).length > 0) {
      this.showErrors.set(true);
      return;
    }
    this.goTo(this.current() + 1);
  }

  /** Jumps to a step. Going forward stops at the first earlier step that still has problems. */
  goTo(index: number): void {
    const target = Math.max(0, Math.min(index, this.steps().length));
    for (let step = 0; step < target; step++) {
      if (this.stepErrors(step).length > 0) {
        this.current.set(step);
        this.showErrors.set(true);
        return;
      }
    }
    this.current.set(target);
    this.showErrors.set(false);
  }
}
