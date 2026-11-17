import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { nextFormId } from './form-control';
import { FormFieldComponent } from './form-field.component';

/**
 * Shows a value the system computed (totals, balances, codes). It is never editable: it has no input,
 * it is marked "Calculated by the system", and screen readers read it as read-only.
 */
@Component({
  selector: 'app-read-only-field',
  imports: [FormFieldComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-field [label]="label()" [hint]="hint()" [hintId]="hintId" [readOnly]="true">
      <div class="ro" role="textbox" aria-readonly="true" [attr.aria-describedby]="hint() ? hintId : null">
        <span class="ro__value">{{ display() }}</span>
        <span class="ro__badge">{{ 'form.systemValue' | t }}</span>
      </div>
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .ro {
        box-sizing: border-box;
        min-height: var(--control-height);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-2);
        padding: 0 var(--space-3);
        border: 1px dashed var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-background);
        color: var(--color-text);
        font-variant-numeric: tabular-nums;
      }
      .ro__badge {
        flex: none;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 12px;
        color: var(--color-muted);
        background: var(--color-surface);
        border: 1px solid var(--color-border);
      }
    `,
  ],
})
export class ReadOnlyFieldComponent {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly value = input<string | number | null>(null);
  readonly hintId = nextFormId('ro-hint');

  readonly display = computed(() => {
    const value = this.value();
    return value === null || value === undefined || value === '' ? '—' : String(value);
  });
}
