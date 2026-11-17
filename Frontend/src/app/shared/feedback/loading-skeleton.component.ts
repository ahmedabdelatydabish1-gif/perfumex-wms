import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/** Placeholder lines shown while content loads. Announced once as a loading status. */
@Component({
  selector: 'app-loading-skeleton',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sk" role="status" aria-busy="true">
      @for (line of lineItems(); track $index) {
        <span class="sk__line" [style.width.%]="widths[$index % widths.length]"></span>
      }
      <span class="sk__sr">{{ 'form.loading' | t }}</span>
    </div>
  `,
  styles: [
    `
      .sk {
        display: grid;
        gap: var(--space-2);
        padding: var(--space-2) 0;
      }
      .sk__line {
        display: block;
        height: 14px;
        border-radius: var(--radius-sm);
        background: linear-gradient(90deg, #ece8e0 25%, #f6f3ee 37%, #ece8e0 63%);
        background-size: 400% 100%;
        animation: sk-shimmer 1.4s ease infinite;
      }
      .sk__sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      @keyframes sk-shimmer {
        0% {
          background-position: 100% 50%;
        }
        100% {
          background-position: 0 50%;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .sk__line {
          animation: none;
        }
      }
    `,
  ],
})
export class LoadingSkeletonComponent {
  readonly lines = input(3);
  readonly lineItems = computed(() => Array.from({ length: Math.max(0, this.lines()) }, (_, i) => i));
  readonly widths = [100, 85, 92, 70];
}
