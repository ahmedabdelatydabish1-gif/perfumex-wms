import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthenticityReviewDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-authenticity',
  standalone: true,
  imports: [TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'qc.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'qc.auth.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'qc.auth.subtitle' | t }}</p>
      </div>
      <div class="pp-actions">
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/inspections">{{ 'qc.action.inspections' | t }}</a>
      </div>
    </header>

    <div class="pp-guard" style="margin-bottom: 20px">
      <span class="pp-guard__mark" aria-hidden="true">!</span>
      <span>{{ 'qc.auth.guard' | t }}</span>
    </div>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.underReview' | t }}</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ underReviewCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.verified' | t }}</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ verifiedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.locked' | t }}</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ lockedCount() }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>{{ 'qc.col.review' | t }}</th>
              <th>{{ 'qc.col.item' | t }}</th>
              <th>{{ 'qc.col.batch' | t }}</th>
              <th>{{ 'qc.col.documents' | t }}</th>
              <th>{{ 'qc.col.workflow' | t }}</th>
              <th>{{ 'qc.col.locked' | t }}</th>
              <th class="pp-center">{{ 'qc.col.action' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (r of reviews(); track r.id) {
              <tr>
                <td>
                  <div class="pp-code">{{ r.reviewNumber }}</div>
                  <div class="pp-sub">{{ r.supplierName || '—' }}</div>
                </td>
                <td>
                  <div class="pp-strong">{{ r.itemSku || '—' }}</div>
                  <div class="pp-sub">{{ r.itemName }}</div>
                </td>
                <td><span class="pp-code">{{ r.batchNumber || '—' }}</span></td>
                <td>{{ 'qc.auth.docs' | t: { n: r.documents.length } }}</td>
                <td>
                  <span [class]="'pp-badge pp-badge--' + workflowTone(r.workflowStatus)">{{ workflowLabel(r.workflowStatus) }}</span>
                </td>
                <td>
                  @if (r.autoQuarantined) {
                    <span class="pp-badge pp-badge--bad">{{ 'qc.auth.locked' | t }}</span>
                  } @else {
                    <span class="pp-sub" style="margin-top: 0">{{ 'qc.auth.notLocked' | t }}</span>
                  }
                </td>
                <td class="pp-center">
                  @if (r.workflowStatus !== 'VerifiedDocuments') {
                    <button type="button" class="pp-btn pp-btn--sm" (click)="openFlag(r)">{{ 'qc.action.flag' | t }}</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7"><div class="pp-empty">{{ 'qc.auth.empty' | t }}</div></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (target(); as review) {
      <div class="pp-overlay" (click)="closeModal()">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">{{ 'qc.auth.flagTitle' | t }}</h2>
              <div class="pp-sub"><span class="pp-code">{{ review.reviewNumber }}</span> · {{ review.itemSku }} · {{ review.itemName }}</div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="closeModal()" [attr.aria-label]="'qc.action.close' | t">×</button>
          </div>
          <div class="pp-modal__body">
            <div class="pp-hint">{{ 'qc.auth.flagHint' | t }}</div>
            <div class="pp-field">
              <label for="auth-reason">{{ 'qc.auth.reason' | t }}</label>
              <textarea id="auth-reason" class="pp-input" [placeholder]="'qc.auth.reasonPh' | t" [value]="reason()" (input)="reason.set(readValue($event))"></textarea>
            </div>
          </div>
          <div class="pp-modal__foot">
            <button type="button" class="pp-btn" (click)="closeModal()">{{ 'qc.action.cancel' | t }}</button>
            <button type="button" class="pp-btn pp-btn--danger" [disabled]="!canFlag()" (click)="submitFlag(review)">
              {{ 'qc.action.confirmFlag' | t }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AuthenticityComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);
  private readonly language = inject(LanguageService);

  readonly reviews = signal<AuthenticityReviewDto[]>([]);
  readonly target = signal<AuthenticityReviewDto | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);

  readonly verifiedCount = computed(() => this.reviews().filter((r) => r.workflowStatus === 'VerifiedDocuments').length);
  readonly underReviewCount = computed(() => this.reviews().filter((r) => r.workflowStatus !== 'VerifiedDocuments').length);
  readonly lockedCount = computed(() => this.reviews().filter((r) => r.autoQuarantined).length);
  readonly canFlag = computed(() => this.reason().trim().length > 0 && !this.saving());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getAuthenticityReviews().subscribe({
      next: (res) => this.reviews.set(res),
    });
  }

  workflowTone(status: string): string {
    if (status === 'VerifiedDocuments') return 'ok';
    if (status === 'Suspicious' || status === 'Rejected') return 'bad';
    return 'warn';
  }

  workflowLabel(status: string): string {
    const known = ['VerifiedDocuments', 'Suspicious', 'Rejected', 'UnderInvestigation'];
    return known.includes(status) ? translateText(this.language.lang(), 'qc.auth.status.' + status) : status;
  }

  readValue(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  openFlag(review: AuthenticityReviewDto): void {
    this.reason.set('');
    this.target.set(review);
  }

  closeModal(): void {
    if (this.saving()) return;
    this.target.set(null);
  }

  submitFlag(review: AuthenticityReviewDto): void {
    if (!this.canFlag()) return;
    this.saving.set(true);
    this.quality
      .updateAuthenticityStatus({
        reviewId: review.id,
        newStatus: 'Suspicious',
        decisionReason: this.reason().trim(),
      })
      .subscribe({
        next: () => {
          this.toast.show(translateText(this.language.lang(), 'qc.auth.toast.flagged'));
          this.saving.set(false);
          this.target.set(null);
          this.load();
        },
        error: () => this.saving.set(false),
      });
  }
}
