import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { DraftDto, DraftService } from './draft.service';

/** "Resume draft" list: the user's saved drafts, with resume and discard. */
@Component({
  selector: 'app-drafts-panel',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dp" [attr.aria-label]="'draft.title' | t">
      <h2 class="dp__title">{{ 'draft.title' | t }}</h2>
      @if (loading()) {
        <p class="dp__status">{{ 'form.loading' | t }}</p>
      } @else if (failed()) {
        <p class="dp__status dp__status--error" role="alert">{{ 'form.loadFailed' | t }}</p>
      } @else if (drafts().length === 0) {
        <p class="dp__status">{{ 'draft.none' | t }}</p>
      } @else {
        <ul class="dp__list">
          @for (draft of drafts(); track draft.formType) {
            <li class="dp__item">
              <div class="dp__meta">
                <span class="dp__name">{{ draft.formType }}</span>
                <span class="dp__date">{{ 'draft.updated' | t: { date: formatDate(draft.updatedAt) } }}</span>
              </div>
              <button type="button" class="dp__btn dp__btn--primary" (click)="resume.emit(draft)">
                {{ 'draft.resume' | t }}
              </button>
              <button type="button" class="dp__btn dp__btn--danger" (click)="discard(draft)">
                {{ 'draft.discard' | t }}
              </button>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .dp {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        text-align: start;
      }
      .dp__title {
        margin: 0;
        font-size: var(--font-size-lg);
        color: var(--color-text);
      }
      .dp__status {
        margin: 0;
        color: var(--color-muted);
      }
      .dp__status--error {
        color: var(--color-danger);
      }
      .dp__list {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .dp__item {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--space-2);
        padding: var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-surface);
      }
      .dp__meta {
        display: flex;
        flex-direction: column;
        flex: 1 1 160px;
        min-width: 0;
      }
      .dp__name {
        font-weight: var(--font-weight-strong);
      }
      .dp__date {
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .dp__btn {
        min-height: 36px;
        padding: 0 var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        font: inherit;
        font-size: var(--font-size-sm);
        cursor: pointer;
      }
      .dp__btn--primary {
        border-color: var(--color-brand);
        color: var(--color-brand);
      }
      .dp__btn--danger {
        color: var(--color-danger);
      }
    `,
  ],
})
export class DraftsPanelComponent {
  readonly resume = output<DraftDto>();

  private readonly drafts$ = inject(DraftService);
  private readonly language = inject(LanguageService);
  readonly drafts = signal<DraftDto[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);

  constructor() {
    this.reload();
  }

  discard(draft: DraftDto): void {
    this.drafts$.discard(draft.formType).subscribe({
      next: () => this.drafts.update((list) => list.filter((item) => item.formType !== draft.formType)),
      error: () => this.failed.set(true),
    });
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleString(this.language.lang() === 'ar' ? 'ar-EG' : 'en-GB');
  }

  private reload(): void {
    this.loading.set(true);
    this.drafts$.list().subscribe({
      next: (list) => {
        this.drafts.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }
}
