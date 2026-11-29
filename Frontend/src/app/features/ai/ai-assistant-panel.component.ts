import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AiConfigService } from './ai-config.service';
import { AiStatusLabelComponent } from './ai-status-label.component';

/** POST /api/v1/ai/assistant/ask (docs/AI_HOOKUP.md CP-6). */
export interface AiAskResult {
  answer: string;
  facts: { key: string; value: unknown; unit?: string | null; tool?: string | null }[];
  citations: { tool: string; asOf: string | null; label: string | null }[];
  toolCalls: { tool: string; outcome: string }[];
  cardIds: string[];
  mode: string;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  toolCalls?: AiAskResult['toolCalls'];
  citations?: AiAskResult['citations'];
  error?: boolean;
}

/** Translation keys of the example questions shown before the first question. */
const SUGGESTION_KEYS = ['ai.assistant.suggestion.stock', 'ai.assistant.suggestion.replenishment', 'ai.assistant.suggestion.expiry', 'ai.assistant.suggestion.orders'];

/**
 * The assistant (slot app.assistant): reads and answers through the fixed tools, with the user's own permissions. It never
 * writes. It replaces v1's text-to-SQL assistant. Every number in an answer comes from a tool (the backend checks it).
 */
@Component({
  selector: 'app-ai-assistant-panel',
  standalone: true,
  imports: [MatIconModule, TranslatePipe, AiStatusLabelComponent],
  templateUrl: './ai-assistant-panel.component.html',
  styleUrl: './ai-assistant-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiAssistantPanelComponent {
  /** The slot's context (CP-7). The assistant uses the active warehouse instead. */
  readonly context = input<Record<string, unknown> | null>(null);

  private readonly http = inject(HttpClient);
  private readonly activeContext = inject(ActiveContextService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly language = inject(LanguageService);
  protected readonly config = inject(AiConfigService);

  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly draft = signal('');
  protected readonly turns = signal<ChatTurn[]>([]);
  protected readonly suggestions = SUGGESTION_KEYS;

  @ViewChild('thread') private threadRef?: ElementRef<HTMLElement>;

  protected toggle(): void {
    this.open.update((value) => !value);
    if (this.open()) this.scrollToEnd();
  }

  protected close(): void {
    this.open.set(false);
  }

  protected clearHistory(): void {
    this.turns.set([]);
  }

  protected onInput(event: Event): void {
    this.draft.set((event.target as HTMLTextAreaElement).value);
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.send();
  }

  protected useSuggestion(text: string): void {
    this.draft.set(text);
    this.send();
  }

  protected send(): void {
    const message = this.draft().trim();
    if (!message || this.busy()) return;

    const history = this.turns()
      .filter((turn) => !turn.error)
      .slice(-10)
      .map((turn) => ({ role: turn.role, text: turn.text }));
    this.turns.update((list) => [...list, { role: 'user', text: message }]);
    this.draft.set('');
    this.busy.set(true);
    this.scrollToEnd();

    const warehouseId = this.activeContext.context().warehouseId;
    this.http
      .post<AiAskResult>(`${environment.apiBaseUrl}/ai/assistant/ask`, {
        message,
        locale: this.language.lang() === 'ar' ? 'ar' : 'en',
        history,
        context: warehouseId ? { warehouseId } : null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.busy.set(false);
          this.scrollToEnd();
        }),
      )
      .subscribe({
        next: (result) =>
          this.turns.update((list) => [...list, { role: 'assistant', text: result.answer, toolCalls: result.toolCalls, citations: result.citations }]),
        error: (error: HttpErrorResponse) => this.turns.update((list) => [...list, { role: 'assistant', text: this.errorKey(error), error: true }]),
      });
  }

  /** The error text is a translation key; the template translates it. */
  private errorKey(error: HttpErrorResponse): string {
    const code = (error.error as { code?: string } | null)?.code;
    if (error.status === 403) return 'ai.assistant.error.denied';
    if (code === 'invalid-contract') return 'ai.assistant.error.guard';
    if (error.status === 503 || error.status === 504) return 'ai.assistant.error.unavailable';
    return 'ai.assistant.error.generic';
  }

  protected asOf(value: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString(this.language.lang() === 'ar' ? 'ar-AE' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  private scrollToEnd(): void {
    setTimeout(() => {
      const el = this.threadRef?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 0);
  }
}
