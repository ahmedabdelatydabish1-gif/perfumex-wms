import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { AiAssistantService } from './ai-assistant.service';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  sql?: string;
  columns?: string[];
  rows?: unknown[][];
  truncated?: boolean;
  error?: boolean;
}

interface AssistantLabels {
  fab: string;
  fabAria: string;
  title: string;
  subtitle: string;
  empty: string;
  placeholder: string;
  sql: string;
  truncated: string;
  generic: string;
  denied: string;
  close: string;
  send: string;
  suggestions: string[];
}

const LABELS: Record<'ar' | 'en', AssistantLabels> = {
  ar: {
    fab: 'مساعد ذكي',
    fabAria: 'فتح المساعد الذكي',
    title: 'المساعد الذكي',
    subtitle: 'اسأل عن بيانات المستودع بالعربي أو الإنجليزي',
    empty: 'اكتب سؤالك عن المخزون أو الطلبات أو الاستلام.',
    placeholder: 'مثال: كم رصيد PF-ARM-001 في كل موقع؟',
    sql: 'عرض الاستعلام',
    truncated: 'تم عرض أول 200 صف فقط.',
    generic: 'تعذر الحصول على إجابة، حاول مرة أخرى.',
    denied: 'ليست لديك صلاحية استخدام المساعد الذكي.',
    close: 'إغلاق',
    send: 'إرسال',
    suggestions: [
      'الأصناف التي تنتهي صلاحيتها خلال 30 يوم',
      'عدد طلبات البيع حسب الحالة',
      'أعلى 5 أصناف في المخزون',
    ],
  },
  en: {
    fab: 'AI assistant',
    fabAria: 'Open the AI assistant',
    title: 'AI assistant',
    subtitle: 'Ask about warehouse data in Arabic or English',
    empty: 'Ask about stock, orders or receiving.',
    placeholder: 'e.g. stock of PF-ARM-001 by location?',
    sql: 'Show query',
    truncated: 'Showing the first 200 rows only.',
    generic: 'Could not get an answer. Try again.',
    denied: 'You do not have permission to use the AI assistant.',
    close: 'Close',
    send: 'Send',
    suggestions: [
      'Items expiring in the next 30 days',
      'Sales orders by status',
      'Top 5 items by stock',
    ],
  },
};

/** Floating assistant: a pendulum-swinging button on the left that opens a chat over the warehouse data. */
@Component({
  selector: 'app-ai-assistant-fab',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './ai-assistant-fab.component.html',
  styleUrl: './ai-assistant-fab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiAssistantFabComponent {
  private readonly assistant = inject(AiAssistantService);
  protected readonly language = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly draft = signal('');
  protected readonly turns = signal<ChatTurn[]>([]);
  protected readonly labels = computed(() => LABELS[this.language.lang() === 'ar' ? 'ar' : 'en']);

  @ViewChild('thread') private threadRef?: ElementRef<HTMLElement>;

  protected toggle(): void {
    this.open.update((value) => !value);
    if (this.open()) {
      this.scrollToEnd();
    }
  }

  protected close(): void {
    this.open.set(false);
  }

  protected readValue(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  protected useSuggestion(text: string): void {
    this.draft.set(text);
    this.send();
  }

  protected send(): void {
    const question = this.draft().trim();
    if (!question || this.busy()) {
      return;
    }

    this.turns.update((list) => [...list, { role: 'user', text: question }]);
    this.draft.set('');
    this.busy.set(true);
    this.scrollToEnd();

    this.assistant
      .ask(question)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.busy.set(false);
          this.scrollToEnd();
        }),
      )
      .subscribe({
        next: (res) =>
          this.turns.update((list) => [
            ...list,
            {
              role: 'assistant',
              text: res.answer,
              sql: res.sql,
              columns: res.columns,
              rows: res.rows,
              truncated: res.truncated,
            },
          ]),
        error: (err: HttpErrorResponse) =>
          this.turns.update((list) => [
            ...list,
            { role: 'assistant', text: this.errorText(err), error: true },
          ]),
      });
  }

  protected formatCell(cell: unknown): string {
    if (cell === null || cell === undefined) {
      return '—';
    }
    if (typeof cell === 'number') {
      return cell.toLocaleString();
    }
    return String(cell);
  }

  private errorText(err: HttpErrorResponse): string {
    if (err.status === 403) {
      return this.labels().denied;
    }
    const message = (err.error as { message?: string } | null)?.message;
    return message ? message : this.labels().generic;
  }

  private scrollToEnd(): void {
    setTimeout(() => {
      const el = this.threadRef?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 0);
  }
}
