import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AiCapabilityStatus } from './ai-slots';

/** The Real / Simulated / Planned label every AI capability carries on screen (CLAUDE.md: never present a demo part as live). */
@Component({
  selector: 'app-ai-status-label',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="ai-label" [class]="'ai-label ai-label--' + status().toLowerCase()" [attr.title]="'ai.status.' + status() + '.hint' | t">
      {{ 'ai.status.' + status() | t }}
    </span>
  `,
  styles: [
    `
      .ai-label { display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 700; letter-spacing: .02em; border: 1px solid transparent; white-space: nowrap; }
      .ai-label--real { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
      .ai-label--simulated { background: #fffbeb; color: #92400e; border-color: #fde68a; }
      .ai-label--planned { background: #f1f5f9; color: #475569; border-color: #cbd5e1; }
    `,
  ],
})
export class AiStatusLabelComponent {
  readonly status = input.required<AiCapabilityStatus>();
}
