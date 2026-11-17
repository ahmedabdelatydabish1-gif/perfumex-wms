import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/** Shown when a list or grid has nothing to display, with an optional next step. */
@Component({
  selector: 'app-empty-state',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="es">
      <h3 class="es__title">{{ titleKey() | t }}</h3>
      @if (hintKey(); as hint) {
        <p class="es__hint">{{ hint | t }}</p>
      }
      @if (actionKey(); as label) {
        <button type="button" class="es__action" (click)="action.emit()">{{ label | t }}</button>
      }
    </div>
  `,
  styles: [
    `
      .es {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--space-2);
        padding: var(--space-8) var(--space-4);
        text-align: center;
        color: var(--color-muted);
      }
      .es__title {
        margin: 0;
        font-size: var(--font-size-md);
        color: var(--color-text);
      }
      .es__hint {
        margin: 0;
      }
      .es__action {
        min-height: 44px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-brand);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        color: var(--color-brand);
        font: inherit;
        cursor: pointer;
      }
    `,
  ],
})
export class EmptyStateComponent {
  readonly titleKey = input.required<string>();
  readonly hintKey = input<string | null>(null);
  readonly actionKey = input<string | null>(null);
  readonly action = output<void>();
}
