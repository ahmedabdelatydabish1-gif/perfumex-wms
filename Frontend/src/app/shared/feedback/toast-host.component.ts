import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from './toast.service';

/**
 * Centered Modal Popup Dialog for system notifications and alerts across all pages.
 * Replaces small corner toast notifications with an accessible, high-visibility popup dialog with backdrop blur.
 */
@Component({
  selector: 'app-toast-host',
  imports: [TranslatePipe, CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (toasts.toasts().length > 0) {
      <div class="popup-backdrop" (click)="dismissLatest()">
        @for (toast of toasts.toasts(); track toast.id) {
          <div
            class="popup-card"
            [class.popup-card--success]="toast.kind === 'success'"
            [class.popup-card--error]="toast.kind === 'error'"
            [class.popup-card--info]="toast.kind === 'info'"
            role="alertdialog"
            aria-modal="true"
            (click)="$event.stopPropagation()"
          >
            <div class="popup-header">
              <div
                class="popup-icon-badge"
                [class.popup-icon-badge--success]="toast.kind === 'success'"
                [class.popup-icon-badge--error]="toast.kind === 'error'"
                [class.popup-icon-badge--info]="toast.kind === 'info'"
              >
                @if (toast.kind === 'success') {
                  <span class="icon-symbol">✓</span>
                } @else if (toast.kind === 'error') {
                  <span class="icon-symbol">!</span>
                } @else {
                  <span class="icon-symbol">ℹ</span>
                }
              </div>
              <div class="popup-titles">
                <h3 class="popup-title">
                  @if (toast.kind === 'success') {
                    {{ lang.lang() === 'ar' ? 'تمت العملية بنجاح' : 'Success' }}
                  } @else if (toast.kind === 'error') {
                    {{ lang.lang() === 'ar' ? 'تنبيه خطأ' : 'Alert' }}
                  } @else {
                    {{ lang.lang() === 'ar' ? 'إشعار النظام' : 'System Notification' }}
                  }
                </h3>
                <span class="popup-subtitle">
                  {{ lang.lang() === 'ar' ? 'إشعار فوري من PERFUMEX WMS' : 'PERFUMEX WMS Notice' }}
                </span>
              </div>
              <button
                type="button"
                class="popup-close-btn"
                [attr.aria-label]="'toast.dismiss' | t"
                (click)="toasts.dismiss(toast.id)"
              >
                ✕
              </button>
            </div>

            <div class="popup-body">
              <p class="popup-message">{{ toast.messageKey | t: toast.params }}</p>
            </div>

            <div class="popup-footer">
              <button
                type="button"
                class="popup-action-btn"
                [class.popup-action-btn--success]="toast.kind === 'success'"
                [class.popup-action-btn--error]="toast.kind === 'error'"
                (click)="toasts.dismiss(toast.id)"
              >
                {{ lang.lang() === 'ar' ? 'حسناً' : 'OK' }}
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .popup-backdrop {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: grid;
        place-items: center;
        padding: 20px;
        background: rgba(15, 23, 42, 0.65);
        backdrop-filter: blur(5px);
        animation: fadeIn 0.2s ease-out;
      }
      .popup-card {
        width: min(480px, 100%);
        background: #ffffff;
        border-radius: 16px;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.08);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        animation: modalScale 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        border-top: 5px solid #2563eb;
        margin-bottom: 12px;
      }
      .popup-card--success {
        border-top-color: #16a34a;
      }
      .popup-card--error {
        border-top-color: #dc2626;
      }
      .popup-card--info {
        border-top-color: #0284c7;
      }
      .popup-header {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 20px 24px 12px;
      }
      .popup-icon-badge {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-weight: 700;
        font-size: 1.35rem;
      }
      .popup-icon-badge--success {
        background: #dcfce7;
        color: #15803d;
      }
      .popup-icon-badge--error {
        background: #fee2e2;
        color: #b91c1c;
      }
      .popup-icon-badge--info {
        background: #e0f2fe;
        color: #0369a1;
      }
      .popup-titles {
        flex: 1;
        min-width: 0;
      }
      .popup-title {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
        color: #0f172a;
      }
      .popup-subtitle {
        font-size: 0.8rem;
        color: #64748b;
        display: block;
        margin-top: 2px;
      }
      .popup-close-btn {
        width: 32px;
        height: 32px;
        border: none;
        background: #f1f5f9;
        border-radius: 50%;
        color: #64748b;
        font-size: 14px;
        cursor: pointer;
        display: grid;
        place-items: center;
        transition: all 0.15s ease;
      }
      .popup-close-btn:hover {
        background: #e2e8f0;
        color: #0f172a;
      }
      .popup-body {
        padding: 10px 24px 20px;
        color: #334155;
        font-size: 1rem;
        line-height: 1.6;
      }
      .popup-message {
        margin: 0;
        font-weight: 500;
      }
      .popup-footer {
        padding: 14px 24px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
        display: flex;
        justify-content: flex-end;
      }
      .popup-action-btn {
        min-height: 40px;
        padding: 0 24px;
        border: none;
        border-radius: 8px;
        background: #2563eb;
        color: #ffffff;
        font-weight: 600;
        font-size: 0.95rem;
        cursor: pointer;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        transition: background 0.15s ease;
      }
      .popup-action-btn:hover {
        background: #1d4ed8;
      }
      .popup-action-btn--success {
        background: #16a34a;
      }
      .popup-action-btn--success:hover {
        background: #15803d;
      }
      .popup-action-btn--error {
        background: #dc2626;
      }
      .popup-action-btn--error:hover {
        background: #b91c1c;
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes modalScale {
        from { opacity: 0; transform: scale(0.92); }
        to { opacity: 1; transform: scale(1); }
      }
    `,
  ],
})
export class ToastHostComponent {
  readonly toasts = inject(ToastService);
  readonly lang = inject(LanguageService);

  dismissLatest(): void {
    const list = this.toasts.toasts();
    if (list.length > 0) {
      this.toasts.dismiss(list[list.length - 1].id);
    }
  }
}
