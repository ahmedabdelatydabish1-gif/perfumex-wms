import { ChangeDetectionStrategy, Component, OnInit, input, signal } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { nextFormId } from '../forms/form-control';

/**
 * A titled block of a form. Collapsible sections fold away so long forms stay short on a tablet.
 * The header is a full-width button, which is easy to tap.
 */
@Component({
  selector: 'app-form-section',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="fs">
      @if (collapsible()) {
        <button
          type="button"
          class="fs__head"
          [attr.aria-expanded]="expanded()"
          [attr.aria-controls]="bodyId"
          (click)="toggle()"
        >
          <span>{{ titleKey() | t }}</span>
          <span class="fs__chevron" aria-hidden="true">{{ expanded() ? '−' : '+' }}</span>
        </button>
      } @else {
        <h3 class="fs__title">{{ titleKey() | t }}</h3>
      }
      <div class="fs__body" [attr.id]="bodyId" [hidden]="!expanded()">
        <ng-content />
      </div>
    </section>
  `,
  styles: [
    `
      .fs {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
        padding-block: var(--space-3);
        border-block-end: 1px solid var(--color-border);
      }
      .fs__title {
        margin: 0;
        font-size: var(--font-size-md);
        font-weight: var(--font-weight-strong);
      }
      .fs__head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        font: inherit;
        font-weight: var(--font-weight-strong);
        color: var(--color-text);
        cursor: pointer;
      }
      .fs__chevron {
        font-size: 20px;
        line-height: 1;
      }
      .fs__body {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: var(--space-4);
        align-items: start;
      }
      .fs__body[hidden] {
        display: none;
      }
      @media (max-width: 600px) {
        .fs__body {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class FormSectionComponent implements OnInit {
  readonly titleKey = input.required<string>();
  readonly collapsible = input(false);
  readonly initiallyOpen = input(true);
  readonly expanded = signal(true);
  readonly bodyId = nextFormId('fs-body');

  ngOnInit(): void {
    this.expanded.set(this.initiallyOpen());
  }

  toggle(): void {
    this.expanded.update((open) => !open);
  }
}
