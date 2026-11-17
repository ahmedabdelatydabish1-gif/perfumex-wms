import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/**
 * The frame around every Smart UI control: label with a required marker, hint, inline error,
 * loading indicator and read-only style. Spacing uses logical properties, so it mirrors in Arabic.
 */
@Component({
  selector: 'app-form-field',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ff" [class.ff--readonly]="readOnly()" [class.ff--invalid]="!!error()">
      @if (label()) {
        <label class="ff__label" [attr.for]="labelFor()">
          <span>{{ label() }}</span>
          @if (required()) {
            <span class="ff__required" aria-hidden="true">*</span>
            <span class="ff__sr">{{ 'form.required' | t }}</span>
          }
        </label>
      }
      <div class="ff__control" [attr.aria-busy]="loading() ? 'true' : null">
        <ng-content />
        @if (loading()) {
          <span class="ff__spinner" role="status" [attr.aria-label]="'form.loading' | t"></span>
        }
      </div>
      @if (error()) {
        <p class="ff__error" role="alert" [attr.id]="errorId()">{{ error() }}</p>
      } @else if (hint()) {
        <p class="ff__hint" [attr.id]="hintId()">{{ hint() }}</p>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .ff {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
        text-align: start;
      }
      .ff__label {
        display: inline-flex;
        gap: 2px;
        font-size: var(--font-size-sm);
        font-weight: var(--font-weight-strong);
        color: var(--color-text);
      }
      .ff__required {
        color: var(--color-danger);
      }
      .ff__sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .ff__control {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .ff__spinner {
        position: absolute;
        top: 50%;
        inset-inline-end: var(--space-3);
        width: 16px;
        height: 16px;
        margin-top: -8px;
        box-sizing: border-box;
        border: 2px solid var(--color-border);
        border-top-color: var(--color-brand);
        border-radius: 50%;
        animation: ff-spin 0.8s linear infinite;
      }
      .ff__error {
        margin: 0;
        font-size: var(--font-size-sm);
        color: var(--color-danger);
      }
      .ff__hint {
        margin: 0;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ff--readonly .ff__label {
        color: var(--color-muted);
        font-weight: 500;
      }
      @keyframes ff-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .ff__spinner {
          animation-duration: 2.4s;
        }
      }
    `,
  ],
})
export class FormFieldComponent {
  readonly label = input<string | null>(null);
  readonly labelFor = input<string | null>(null);
  readonly required = input(false);
  readonly hint = input<string | null>(null);
  readonly hintId = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly errorId = input<string | null>(null);
  readonly loading = input(false);
  readonly readOnly = input(false);
}
