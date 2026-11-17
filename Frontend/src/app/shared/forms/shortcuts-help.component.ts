import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ShortcutService } from './keyboard';

function isEditable(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return !!element && (element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName));
}

/**
 * Global shortcuts and the help overlay (press "?" outside a field). Place it once, in the app root.
 * Ctrl/Cmd+S, Ctrl/Cmd+N and Ctrl/Cmd+K are emitted by ShortcutService; Esc closes the overlay.
 */
@Component({
  selector: 'app-shortcuts-help',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shortcuts.helpOpen()) {
      <div class="sh__overlay" (click)="close()">
        <div class="sh__dialog" role="dialog" aria-modal="true" aria-labelledby="sh-title" (click)="$event.stopPropagation()">
          <h2 id="sh-title" class="sh__title">{{ 'shortcuts.title' | t }}</h2>
          <dl class="sh__list">
            <dt><kbd>Ctrl</kbd> + <kbd>S</kbd></dt>
            <dd>{{ 'shortcuts.save' | t }}</dd>
            <dt><kbd>Ctrl</kbd> + <kbd>N</kbd></dt>
            <dd>{{ 'shortcuts.new' | t }}</dd>
            <dt><kbd>Ctrl</kbd> + <kbd>K</kbd></dt>
            <dd>{{ 'shortcuts.search' | t }}</dd>
            <dt><kbd>↑</kbd> <kbd>↓</kbd></dt>
            <dd>{{ 'shortcuts.arrows' | t }}</dd>
            <dt><kbd>Enter</kbd></dt>
            <dd>{{ 'shortcuts.pick' | t }}</dd>
            <dt><kbd>Esc</kbd></dt>
            <dd>{{ 'shortcuts.escape' | t }}</dd>
            <dt><kbd>?</kbd></dt>
            <dd>{{ 'shortcuts.help' | t }}</dd>
          </dl>
          <button type="button" class="sh__close" (click)="close()">{{ 'shortcuts.close' | t }}</button>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .sh__overlay {
        position: fixed;
        inset: 0;
        z-index: 1100;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--space-4);
        background: rgb(0 0 0 / 35%);
      }
      .sh__dialog {
        width: min(420px, 100%);
        padding: var(--space-6);
        border-radius: var(--radius-lg);
        background: var(--color-surface);
        color: var(--color-text);
        box-shadow: 0 16px 48px rgb(0 0 0 / 25%);
        text-align: start;
      }
      .sh__title {
        margin: 0 0 var(--space-4);
        font-size: var(--font-size-lg);
      }
      .sh__list {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: var(--space-2) var(--space-4);
        margin: 0 0 var(--space-4);
        align-items: center;
      }
      .sh__list dt {
        white-space: nowrap;
      }
      .sh__list dd {
        margin: 0;
        color: var(--color-muted);
      }
      kbd {
        padding: 2px 6px;
        border: 1px solid var(--color-border);
        border-bottom-width: 2px;
        border-radius: 4px;
        background: var(--color-background);
        font-family: ui-monospace, monospace;
        font-size: 12px;
      }
      .sh__close {
        min-height: 40px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-brand);
        border-radius: var(--radius-sm);
        background: var(--color-brand);
        color: #fff;
        font: inherit;
        cursor: pointer;
      }
    `,
  ],
})
export class ShortcutsHelpComponent {
  readonly shortcuts = inject(ShortcutService);

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key?.toLowerCase();
    if (modifier && key === 's') {
      event.preventDefault();
      this.shortcuts.save$.next();
      return;
    }
    if (modifier && key === 'n') {
      event.preventDefault();
      this.shortcuts.new$.next();
      return;
    }
    if (modifier && key === 'k') {
      event.preventDefault();
      this.shortcuts.search$.next();
      document.querySelector<HTMLElement>('[data-search-shortcut]')?.focus();
      return;
    }
    if (event.key === 'Escape' && this.shortcuts.helpOpen()) {
      this.close();
      return;
    }
    if (event.key === '?' && !isEditable(event.target)) {
      event.preventDefault();
      this.shortcuts.helpOpen.update((open) => !open);
    }
  }

  close(): void {
    this.shortcuts.helpOpen.set(false);
  }
}
