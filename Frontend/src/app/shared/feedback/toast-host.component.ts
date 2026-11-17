import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ToastService } from './toast.service';

/** Renders the toasts. Mounted once, in the app root. */
@Component({
  selector: 'app-toast-host',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="th">
      @for (toast of toasts.toasts(); track toast.id) {
        <div
          class="th__toast"
          [class.th__toast--success]="toast.kind === 'success'"
          [class.th__toast--error]="toast.kind === 'error'"
          [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
        >
          <span class="th__text">{{ toast.messageKey | t: toast.params }}</span>
          <button type="button" class="th__close" [attr.aria-label]="'toast.dismiss' | t" (click)="toasts.dismiss(toast.id)">
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .th {
        position: fixed;
        inset-block-end: var(--space-6);
        inset-inline-end: var(--space-6);
        z-index: 1200;
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        max-width: min(360px, calc(100vw - 32px));
      }
      .th__toast {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-3);
        padding: var(--space-3) var(--space-4);
        border-radius: var(--radius-md);
        background: var(--color-text);
        color: #fff;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
      }
      .th__toast--success {
        background: #2e6b3f;
      }
      .th__toast--error {
        background: var(--color-danger);
      }
      .th__close {
        min-width: 44px;
        min-height: 44px;
        border: 0;
        background: none;
        color: inherit;
        font-size: 20px;
        cursor: pointer;
      }
    `,
  ],
})
export class ToastHostComponent {
  readonly toasts = inject(ToastService);
}
