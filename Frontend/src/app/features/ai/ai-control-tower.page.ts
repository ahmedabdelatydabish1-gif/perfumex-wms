import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AI_PAGE_STYLES } from './ai-pages';
import { AiConfigService } from './ai-config.service';
import { AiStatusLabelComponent } from './ai-status-label.component';

// The control tower (tasks20 T097, T099, T104): the morning brief, the cards that wait for a person, and the decisions taken.
// The AI proposes (as svc-ai, through cards), a person decides here, the backend checks again and executes. Card text, facts
// and the allowed outcomes all come from GET /api/v1/ai/cards; this page only renders them.

interface AiText { ar: string; en: string }
interface AiFact { key: string; value: unknown; unit?: string | null; tool?: string | null }
interface AiCard {
  id: string;
  kind: 'Decision' | 'Brief' | 'Alert';
  status: string;
  level: string;
  title: AiText;
  signal: AiText;
  why: AiText;
  facts: AiFact[];
  proposedAction: { type: string; params: Record<string, unknown>; editableParams?: string[] | null } | null;
  preparedBy: { kind: string; name: string };
  createdAt: string;
  decision: { outcome: string; decidedBy: string; decidedByName: string | null; decidedAt: string; note: string | null; result: string | null } | null;
  allowedOutcomes: string[];
}
interface CardPage { items: AiCard[]; total: number }
interface CardSummary { open: number; openByKind: Record<string, number> }
interface JobRun { job: string; mode: string; cardIds: string[]; created: number; existing: number; skipped: number; notes: string[] }

@Component({
  selector: 'app-ai-control-tower',
  standalone: true,
  imports: [TranslatePipe, AiStatusLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'ai.eyebrow' | t }}</div>
        <div class="ai-head-row">
          <h1 class="pp-title">{{ 'ai.controlTower.title' | t }}</h1>
          <app-ai-status-label [status]="config.mode()" />
        </div>
        <p class="pp-subtitle">{{ 'ai.controlTower.subtitle' | t }}</p>
      </div>
      @if (canDecide()) {
        <div class="pp-actions">
          <button type="button" class="pp-btn pp-btn--ghost" [disabled]="running() !== null || !warehouseId()" (click)="run('morning-brief')">
            {{ (running() === 'morning-brief' ? 'ai.controlTower.running' : 'ai.controlTower.runBrief') | t }}
          </button>
          <button type="button" class="pp-btn" [disabled]="running() !== null || !warehouseId()" (click)="run('replenishment-scan')">
            {{ (running() === 'replenishment-scan' ? 'ai.controlTower.running' : 'ai.controlTower.runScan') | t }}
          </button>
        </div>
      }
    </header>

    @if (config.config() && !config.enabled()) {
      <p class="ai-note">{{ 'ai.off' | t }}</p>
    }
    @if (!warehouseId()) {
      <p class="ai-note">{{ 'ai.controlTower.noWarehouse' | t }}</p>
    }
    @if (lastRun(); as runResult) {
      <p class="pp-note" [class.pp-note--ok]="runResult.mode === 'real'" data-test="job-result">
        {{ 'ai.job.' + runResult.job | t }}:
        {{ 'ai.controlTower.runResult' | t }} {{ runResult.created }} · {{ 'ai.controlTower.runExisting' | t }} {{ runResult.existing }} · {{ 'ai.controlTower.runSkipped' | t }} {{ runResult.skipped }}
        @for (note of runResult.notes; track $index) {
          <br /><span class="ai-run-note">{{ note }}</span>
        }
      </p>
    }
    @if (error(); as err) {
      <p class="pp-note pp-note--bad" data-test="error">{{ err.key | t }}@if (err.detail) { {{ err.detail }} }</p>
    }

    <div class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'ai.controlTower.openCards' | t }}</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ summary()?.open ?? '–' }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'ai.controlTower.decisions' | t }}</div>
        <div class="pp-stat__value">{{ summary()?.openByKind?.['Decision'] ?? 0 }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'ai.controlTower.alerts' | t }}</div>
        <div class="pp-stat__value">{{ summary()?.openByKind?.['Alert'] ?? 0 }}</div>
      </div>
    </div>

    @if (brief(); as b) {
      <section class="pp-panel ai-brief" data-test="brief">
        <div class="ai-card-head">
          <span class="pp-badge pp-badge--neutral">{{ 'ai.kind.Brief' | t }}</span>
          <h2 class="ai-card-title">{{ text(b.title) }}</h2>
        </div>
        <p class="ai-signal">{{ text(b.signal) }}</p>
        <p class="ai-why">{{ text(b.why) }}</p>
        <div class="ai-card-foot">
          <span class="pp-hint">{{ 'ai.controlTower.preparedBy' | t }} {{ b.preparedBy.name }} · {{ when(b.createdAt) }} · {{ 'ai.controlTower.factsCount' | t }} {{ b.facts.length }}</span>
          @if (b.allowedOutcomes.includes('Dismiss')) {
            <button type="button" class="pp-btn pp-btn--sm" [disabled]="busyCard() === b.id" (click)="decide(b, 'Dismiss')">{{ 'ai.outcome.Dismiss' | t }}</button>
          }
        </div>
      </section>
    }

    <h2 class="pp-section-title ai-section">{{ 'ai.controlTower.waiting' | t }}</h2>
    @for (card of openCards(); track card.id) {
      <section class="pp-panel ai-card" [class.ai-card--alert]="card.kind === 'Alert'" data-test="card">
        <div class="ai-card-head">
          <span class="pp-badge" [class.pp-badge--warn]="card.kind === 'Decision'" [class.pp-badge--bad]="card.kind === 'Alert'">{{ 'ai.kind.' + card.kind | t }}</span>
          <span class="pp-tag">{{ 'ai.level.' + card.level | t }}</span>
          <h3 class="ai-card-title">{{ text(card.title) }}</h3>
        </div>
        <p class="ai-signal">{{ text(card.signal) }}</p>
        <p class="ai-why">{{ text(card.why) }}</p>
        <details class="ai-facts">
          <summary>{{ 'ai.controlTower.numbers' | t }} ({{ card.facts.length }})</summary>
          <ul>
            @for (fact of card.facts; track fact.key) {
              <li><span class="ai-code">{{ fact.key }}</span> <strong class="ai-ltr">{{ fact.value }}</strong> <span class="pp-hint">{{ fact.tool }}</span></li>
            }
          </ul>
        </details>
        @if (card.proposedAction; as action) {
          <div class="ai-action">
            <span class="pp-hint">{{ 'ai.action.' + action.type | t }}</span>
            @if (card.allowedOutcomes.includes('Modify') && action.editableParams?.includes('quantity')) {
              <label class="ai-qty">
                {{ 'ai.controlTower.quantity' | t }}
                <input class="pp-input" type="number" min="1" [value]="quantityOf(card)" (input)="setQuantity(card, $event)" />
              </label>
            }
          </div>
        }
        <div class="ai-card-foot">
          <span class="pp-hint">{{ 'ai.controlTower.preparedBy' | t }} {{ card.preparedBy.name }} · {{ when(card.createdAt) }}</span>
          @if (card.allowedOutcomes.length) {
            <div class="pp-actions">
              <input class="pp-input ai-note-input" type="text" maxlength="1000" [placeholder]="'ai.controlTower.note' | t" (input)="setNote(card, $event)" />
              @if (card.allowedOutcomes.includes('Approve')) {
                <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" [disabled]="busyCard() === card.id" (click)="approve(card)">
                  {{ (edited(card) ? 'ai.outcome.Modify' : 'ai.outcome.Approve') | t }}
                </button>
              }
              @for (outcome of ['Reject', 'Dismiss', 'Resolve']; track outcome) {
                @if (card.allowedOutcomes.includes(outcome)) {
                  <button type="button" class="pp-btn pp-btn--sm" [class.pp-btn--danger]="outcome === 'Reject'" [disabled]="busyCard() === card.id" (click)="decide(card, outcome)">
                    {{ 'ai.outcome.' + outcome | t }}
                  </button>
                }
              }
            </div>
          } @else {
            <span class="pp-hint">{{ 'ai.controlTower.viewOnly' | t }}</span>
          }
        </div>
      </section>
    } @empty {
      <section class="pp-panel"><p class="pp-empty">{{ 'ai.controlTower.empty' | t }}</p></section>
    }

    <h2 class="pp-section-title ai-section">{{ 'ai.controlTower.recent' | t }}</h2>
    <section class="pp-panel ai-scroll">
      <table class="ai-table">
        <thead>
          <tr>
            <th>{{ 'ai.controlTower.card' | t }}</th>
            <th>{{ 'ai.controlTower.outcome' | t }}</th>
            <th>{{ 'ai.controlTower.by' | t }}</th>
            <th>{{ 'ai.controlTower.result' | t }}</th>
          </tr>
        </thead>
        <tbody>
          @for (card of recent(); track card.id) {
            <tr data-test="recent">
              <td>{{ text(card.title) }}</td>
              <td><span class="pp-badge" [class.pp-badge--ok]="card.status === 'Executed'" [class.pp-badge--bad]="card.status === 'Failed' || card.status === 'Rejected'" [class.pp-badge--neutral]="card.status !== 'Executed' && card.status !== 'Failed' && card.status !== 'Rejected'">{{ 'ai.cardStatus.' + card.status | t }}</span></td>
              <td>{{ card.decision?.decidedByName ?? '—' }}<div class="pp-sub">{{ card.decision ? when(card.decision.decidedAt) : '' }}</div></td>
              <td class="ai-result">{{ card.decision?.result ?? card.decision?.note ?? '' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="4">{{ 'ai.controlTower.noRecent' | t }}</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: [
    AI_PAGE_STYLES,
    `
      :host { display: block; }
      .pp-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
      .ai-section { margin: 24px 0 10px; }
      .ai-card, .ai-brief { padding: 16px 18px; margin-bottom: 12px; }
      .ai-brief { border-inline-start: 4px solid var(--color-accent); }
      .ai-card--alert { border-inline-start: 4px solid #dc2626; }
      .ai-card-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .ai-card-title { margin: 0; font-size: 15px; font-weight: 700; flex: 1 1 260px; }
      .ai-signal { margin: 10px 0 4px; font-weight: 600; line-height: 1.6; }
      .ai-why { margin: 0 0 8px; color: var(--color-muted); line-height: 1.7; white-space: pre-line; }
      .ai-facts summary { cursor: pointer; font-size: 12px; color: var(--color-muted); }
      .ai-facts ul { margin: 6px 0 0; padding-inline-start: 18px; font-size: 12px; line-height: 1.8; }
      .ai-ltr { direction: ltr; unicode-bidi: isolate; }
      .ai-action { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 8px 0; }
      .ai-qty { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; }
      .ai-qty .pp-input { width: 110px; }
      .ai-card-foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 10px; }
      .ai-note-input { width: 220px; height: 32px; }
      .ai-result { max-width: 420px; font-size: 12px; color: var(--color-muted); }
      .ai-run-note { font-weight: 500; }
      @media (max-width: 600px) { .ai-note-input { width: 100%; } .ai-card-foot .pp-actions { width: 100%; } }
    `,
  ],
})
export class AiControlTowerPage {
  protected readonly config = inject(AiConfigService);
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);
  private readonly activeContext = inject(ActiveContextService);

  protected readonly warehouseId = computed(() => this.activeContext.context().warehouseId);
  protected readonly canDecide = computed(() => this.config.config()?.can?.['Ai.Cards.Decide'] === true);
  protected readonly summary = signal<CardSummary | null>(null);
  protected readonly cards = signal<AiCard[]>([]);
  protected readonly recentCards = signal<AiCard[]>([]);
  protected readonly running = signal<string | null>(null);
  protected readonly lastRun = signal<JobRun | null>(null);
  protected readonly busyCard = signal<string | null>(null);
  protected readonly error = signal<{ key: string; detail: string | null } | null>(null);
  private readonly quantities = signal<Record<string, number>>({});
  private readonly notes: Record<string, string> = {};

  protected readonly brief = computed(() => this.cards().find((card) => card.kind === 'Brief') ?? null);
  protected readonly openCards = computed(() => this.cards().filter((card) => card.kind !== 'Brief'));
  /** Cards a person decided (an expired card was never decided, so it is not listed). */
  protected readonly recent = computed(() => this.recentCards().filter((card) => card.decision !== null).slice(0, 10));

  constructor() {
    this.config.ensureLoaded().subscribe();
    // Reload whenever the active warehouse changes (the shell's warehouse picker).
    effect(() => this.load(this.warehouseId()));
  }

  protected text(value: AiText): string {
    return this.language.lang() === 'ar' ? value.ar : value.en;
  }

  protected when(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(this.language.lang() === 'ar' ? 'ar-AE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  }

  protected quantityOf(card: AiCard): number {
    return this.quantities()[card.id] ?? Number(card.proposedAction?.params?.['quantity'] ?? 0);
  }

  protected edited(card: AiCard): boolean {
    const changed = this.quantities()[card.id];
    return changed !== undefined && changed !== Number(card.proposedAction?.params?.['quantity']);
  }

  protected setQuantity(card: AiCard, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.quantities.update((all) => ({ ...all, [card.id]: value }));
  }

  protected setNote(card: AiCard, event: Event): void {
    this.notes[card.id] = (event.target as HTMLInputElement).value;
  }

  protected approve(card: AiCard): void {
    if (this.edited(card)) {
      this.decide(card, 'Modify', { quantity: this.quantities()[card.id] });
    } else {
      this.decide(card, 'Approve');
    }
  }

  protected decide(card: AiCard, outcome: string, params?: Record<string, unknown>): void {
    this.busyCard.set(card.id);
    this.error.set(null);
    const body = { outcome, note: this.notes[card.id]?.trim() || null, params: params ?? null };
    this.http.post<AiCard>(`${environment.apiBaseUrl}/ai/cards/${card.id}/decide`, body).subscribe({
      next: () => {
        this.busyCard.set(null);
        this.load(this.warehouseId());
      },
      error: (error: HttpErrorResponse) => {
        this.busyCard.set(null);
        this.error.set(this.errorKey(error));
        this.load(this.warehouseId());
      },
    });
  }

  protected run(job: 'morning-brief' | 'replenishment-scan'): void {
    const warehouseId = this.warehouseId();
    if (!warehouseId) return;
    this.running.set(job);
    this.error.set(null);
    this.http.post<JobRun>(`${environment.apiBaseUrl}/ai/jobs/${job}/run`, { warehouseId }).subscribe({
      next: (result) => {
        this.running.set(null);
        this.lastRun.set(result);
        this.load(warehouseId);
      },
      error: (error: HttpErrorResponse) => {
        this.running.set(null);
        this.error.set(this.errorKey(error));
      },
    });
  }

  private load(warehouseId: string | null): void {
    const scope = warehouseId ? `&warehouseId=${warehouseId}` : '';
    forkJoin({
      summary: this.http.get<CardSummary>(`${environment.apiBaseUrl}/ai/cards/summary${warehouseId ? `?warehouseId=${warehouseId}` : ''}`).pipe(catchError(() => of(null))),
      open: this.http.get<CardPage>(`${environment.apiBaseUrl}/ai/cards?status=Open&pageSize=50${scope}`).pipe(catchError(() => of({ items: [], total: 0 }))),
      all: this.http.get<CardPage>(`${environment.apiBaseUrl}/ai/cards?pageSize=30${scope}`).pipe(catchError(() => of({ items: [], total: 0 }))),
    }).subscribe(({ summary, open, all }) => {
      this.summary.set(summary);
      this.cards.set(open.items);
      this.recentCards.set(all.items);
    });
  }

  /** A translation key for the kind of error, and the backend's own reason when it gives one (ProblemDetails errors[]). */
  private errorKey(error: HttpErrorResponse): { key: string; detail: string | null } {
    const problem = error.error as { code?: string; errors?: { message?: string }[] } | null;
    const detail = problem?.errors?.find((e) => e.message)?.message ?? null;
    const code = problem?.code;
    if (error.status === 403) return { key: 'ai.error.denied', detail: null };
    if (code === 'stale-card') return { key: 'ai.error.stale', detail: null };
    if (code === 'human-only') return { key: 'ai.error.humanOnly', detail: null };
    if (code === 'invalid-contract' || error.status === 422) return { key: 'ai.error.invalid', detail };
    if (error.status === 503 || error.status === 504) return { key: 'ai.error.unavailable', detail: null };
    return { key: 'ai.error.generic', detail };
  }
}
