import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly messageKey: string;
  readonly params?: Record<string, string | number>;
}

const LIFETIME_MS: Record<ToastKind, number> = { success: 3500, info: 4500, error: 6000 };

/**
 * Short messages after an action: saved, failed, or a heads-up. Each toast leaves by itself and can be
 * closed. Errors stay a little longer so they can be read. Messages are translation keys, so they follow
 * the UI language.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  success(messageKey: string, params?: Record<string, string | number>): void {
    this.push('success', messageKey, params);
  }

  error(messageKey: string, params?: Record<string, string | number>): void {
    this.push('error', messageKey, params);
  }

  info(messageKey: string, params?: Record<string, string | number>): void {
    this.push('info', messageKey, params);
  }

  show(messageKey: string, params?: Record<string, string | number>): void {
    const kind: ToastKind =
      messageKey.toLowerCase().includes('fail') || messageKey.toLowerCase().includes('error')
        ? 'error'
        : 'success';
    this.push(kind, messageKey, params);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((toast) => toast.id !== id));
  }

  private push(kind: ToastKind, messageKey: string, params?: Record<string, string | number>): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, kind, messageKey, params }]);
    setTimeout(() => this.dismiss(id), LIFETIME_MS[kind]);
  }
}
