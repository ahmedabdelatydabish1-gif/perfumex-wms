import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

/**
 * Screen-level shortcuts. Screens subscribe to save$, new$ and search$. Ctrl+K focuses the element marked
 * with data-search-shortcut.
 */
@Injectable({ providedIn: 'root' })
export class ShortcutService {
  /** Ctrl/Cmd+S. */
  readonly save$ = new Subject<void>();
  /** Ctrl/Cmd+N. */
  readonly new$ = new Subject<void>();
  /** Ctrl/Cmd+K. */
  readonly search$ = new Subject<void>();
  readonly helpOpen = signal(false);
}

/**
 * Enter chooses an item while a list is open (aria-expanded="true") and must not submit the form.
 * Call it from a form's keydown handler.
 */
export function guardEnterWhileChoosing(event: KeyboardEvent): void {
  if (event.key !== 'Enter') return;
  const target = event.target as HTMLElement | null;
  if (target?.getAttribute('aria-expanded') === 'true') {
    event.preventDefault();
  }
}
