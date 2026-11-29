import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { AiConfigService } from './ai-config.service';
import { AiStatusLabelComponent } from './ai-status-label.component';

// The AI pages (CP-7). Phase 1: the frame of each page with its Real / Simulated / Planned label; the content comes later.

interface CardSummary {
  open: number;
  openByKind: Record<string, number>;
  openByLevel: Record<string, number>;
}

interface PolicyEntry {
  actionType: string;
  level: string;
  isLocked: boolean;
  hasHandler: boolean;
  permission: string | null;
}

const AI_PAGE_STYLES = `
  ${PAGE_STYLES}
  .ai-head-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .ai-note { margin: 0 0 16px; padding: 14px 18px; border-radius: var(--radius-md); background: var(--color-surface); border: 1px dashed var(--color-border); color: var(--color-muted); font-size: 13px; line-height: 1.7; }
  .ai-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .ai-table th, .ai-table td { padding: 10px 14px; text-align: start; border-bottom: 1px solid var(--color-border-subtle); }
  .ai-table th { font-size: 12px; color: var(--color-muted); font-weight: 600; background: var(--color-background); }
  .ai-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; direction: ltr; unicode-bidi: isolate; }
  .ai-lock { color: #b91c1c; font-weight: 600; }
  .ai-scroll { overflow-x: auto; }
`;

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
    </header>
    @if (config.config() && !config.enabled()) {
      <p class="ai-note">{{ 'ai.off' | t }}</p>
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
    <p class="ai-note">{{ 'ai.controlTower.next' | t }}</p>
  `,
  styles: [AI_PAGE_STYLES],
})
export class AiControlTowerPage implements OnInit {
  protected readonly config = inject(AiConfigService);
  private readonly http = inject(HttpClient);
  protected readonly summary = signal<CardSummary | null>(null);

  ngOnInit(): void {
    this.config.ensureLoaded().subscribe();
    this.http
      .get<CardSummary>(`${environment.apiBaseUrl}/ai/cards/summary`)
      .pipe(catchError(() => of(null)))
      .subscribe((summary) => this.summary.set(summary));
  }
}

@Component({
  selector: 'app-ai-vision',
  standalone: true,
  imports: [TranslatePipe, AiStatusLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'ai.eyebrow' | t }}</div>
        <div class="ai-head-row">
          <h1 class="pp-title">{{ 'ai.vision.title' | t }}</h1>
          <app-ai-status-label status="Planned" />
        </div>
        <p class="pp-subtitle">{{ 'ai.vision.subtitle' | t }}</p>
      </div>
    </header>
    <p class="ai-note">{{ 'ai.vision.next' | t }}</p>
  `,
  styles: [AI_PAGE_STYLES],
})
export class AiVisionPage {}

@Component({
  selector: 'app-ai-policy',
  standalone: true,
  imports: [TranslatePipe, AiStatusLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'ai.eyebrow' | t }}</div>
        <div class="ai-head-row">
          <h1 class="pp-title">{{ 'ai.policy.title' | t }}</h1>
          <app-ai-status-label status="Real" />
        </div>
        <p class="pp-subtitle">{{ 'ai.policy.subtitle' | t }}</p>
      </div>
    </header>
    <section class="pp-panel ai-scroll">
      <table class="ai-table">
        <thead>
          <tr>
            <th>{{ 'ai.policy.actionType' | t }}</th>
            <th>{{ 'ai.policy.level' | t }}</th>
            <th>{{ 'ai.policy.handler' | t }}</th>
          </tr>
        </thead>
        <tbody>
          @for (entry of entries(); track entry.actionType) {
            <tr>
              <td><span class="ai-code">{{ entry.actionType }}</span></td>
              <td>
                {{ 'ai.level.' + entry.level | t }}
                @if (entry.isLocked) {
                  <span class="ai-lock"> · {{ 'ai.policy.locked' | t }}</span>
                }
              </td>
              <td>
                @if (entry.hasHandler) {
                  <span class="ai-code">{{ entry.permission }}</span>
                } @else {
                  {{ 'ai.policy.noHandler' | t }}
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="3">{{ 'ai.policy.empty' | t }}</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
  styles: [AI_PAGE_STYLES],
})
export class AiPolicyPage implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly entries = signal<PolicyEntry[]>([]);

  ngOnInit(): void {
    this.http
      .get<PolicyEntry[]>(`${environment.apiBaseUrl}/ai/policy`)
      .pipe(catchError(() => of([] as PolicyEntry[])))
      .subscribe((entries) => this.entries.set(entries));
  }
}
