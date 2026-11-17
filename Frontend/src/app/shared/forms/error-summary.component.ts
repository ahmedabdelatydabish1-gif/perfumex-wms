import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { FieldProblem } from './validation.service';

/**
 * Summary of every problem on a form, shown at the top after a failed save. Each line focuses its field.
 * The caller passes FormValidationService.problems(form) when the user tries to save.
 */
@Component({
  selector: 'app-error-summary',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problems().length > 0) {
      <section class="es" role="alert" [attr.aria-label]="tr('validation.summary', { n: problems().length })">
        <h2 class="es__title">{{ tr('validation.summary', { n: problems().length }) }}</h2>
        <ul class="es__list">
          @for (problem of problems(); track problem.path) {
            <li>
              <button type="button" class="es__link" (click)="focusField(problem.path)">
                {{ problem.message }}
              </button>
              @if (problem.hint) {
                <span class="es__hint">{{ problem.hint }}</span>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .es {
        padding: var(--space-3) var(--space-4);
        border: 1px solid var(--color-danger);
        border-radius: var(--radius-md);
        background: color-mix(in srgb, var(--color-danger) 8%, var(--color-surface));
        color: var(--color-text);
        text-align: start;
      }
      .es__title {
        margin: 0 0 var(--space-2);
        font-size: var(--font-size-md);
        color: var(--color-danger);
      }
      .es__list {
        margin: 0;
        padding-inline-start: var(--space-4);
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
      }
      .es__link {
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--color-danger);
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
      }
      .es__hint {
        display: block;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
    `,
  ],
})
export class ErrorSummaryComponent {
  readonly problems = input<FieldProblem[]>([]);

  private readonly language = inject(LanguageService);

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  /** Focuses the control with this form control name (it must be a field of the form). */
  focusField(path: string): void {
    const host = document.querySelector<HTMLElement>(`[formcontrolname="${CSS.escape(path)}"]`);
    if (!host) return;
    const target = host.matches('input,select,textarea') ? host : host.querySelector<HTMLElement>('input,select,textarea,button');
    target?.focus();
  }
}
