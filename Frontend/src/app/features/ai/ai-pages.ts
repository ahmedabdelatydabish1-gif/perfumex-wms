import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { AiStatusLabelComponent } from './ai-status-label.component';
import { AuthService } from '../../core/auth/auth.service';

// The AI pages (CP-7): vision (Planned, Phase 5) and the authority policy. The control tower is in ai-control-tower.page.ts.

interface PolicyEntry {
  actionType: string;
  level: string;
  isLocked: boolean;
  hasHandler: boolean;
  permission: string | null;
}

/** Shared by the AI pages. */
export const AI_PAGE_STYLES = `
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
                @if (canManage() && !entry.isLocked) {
                  <select [value]="entry.level" (change)="setLevel(entry, $any($event.target).value)" [attr.aria-label]="'ai.policy.level' | t">
                    @for (level of levels; track level) {
                      <option [value]="level" [selected]="level === entry.level">{{ 'ai.level.' + level | t }}</option>
                    }
                  </select>
                } @else {
                  {{ 'ai.level.' + entry.level | t }}
                }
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
  private readonly auth = inject(AuthService);
  protected readonly entries = signal<PolicyEntry[]>([]);
  // tasks20 T205 (F64): management sets the level per action; a HumanOnly (locked) action cannot be changed, and the backend refuses it too.
  protected readonly levels = ['Auto', 'Confirm', 'Approve', 'HumanOnly'];
  protected readonly canManage = () => this.auth.can('Ai.Policy.Manage');

  protected setLevel(entry: PolicyEntry, level: string): void {
    this.http
      .put<PolicyEntry[]>(`${environment.apiBaseUrl}/ai/policy`, { changes: [{ actionType: entry.actionType, level }] })
      .pipe(catchError(() => of(null)))
      .subscribe((entries) => {
        if (entries) this.entries.set(entries);
      });
  }

  ngOnInit(): void {
    this.http
      .get<PolicyEntry[]>(`${environment.apiBaseUrl}/ai/policy`)
      .pipe(catchError(() => of([] as PolicyEntry[])))
      .subscribe((entries) => this.entries.set(entries));
  }
}
