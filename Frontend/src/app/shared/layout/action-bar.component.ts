import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/**
 * Save and cancel buttons that stay at the bottom of the screen while the form scrolls.
 * Buttons inside it are at least 44px high, so they are easy to tap on a tablet.
 */
@Component({
  selector: 'app-action-bar',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ab" role="toolbar" [attr.aria-label]="'layout.actions' | t">
      <ng-content />
    </div>
  `,
  styles: [
    `
      .ab {
        position: sticky;
        inset-block-end: 0;
        z-index: 5;
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--space-2);
        padding: var(--space-3) var(--space-4) calc(var(--space-3) + env(safe-area-inset-bottom));
        background: var(--color-surface);
        border-block-start: 1px solid var(--color-border);
        box-shadow: 0 -4px 12px rgba(15, 23, 42, 0.05);
      }
      :host ::ng-deep .ab button {
        min-height: 44px;
        min-width: 96px;
        padding: 0 var(--space-4);
        font: inherit;
        border-radius: var(--radius-sm);
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
      }
    `,
  ],
})
export class ActionBarComponent {}
