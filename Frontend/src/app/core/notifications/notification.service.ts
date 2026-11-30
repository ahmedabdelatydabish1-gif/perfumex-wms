import { computed, Injectable, signal } from '@angular/core';

export interface WmsNotification {
  id: string;
  type: 'shipment' | 'quality' | 'inventory' | 'document';
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  timeAr: string;
  timeEn: string;
  tagAr: string;
  tagEn: string;
  icon: string;
  read: boolean;
  severity: 'urgent' | 'success' | 'warning' | 'info';
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _notifications = signal<WmsNotification[]>([]);

  readonly notifications = this._notifications.asReadonly();

  readonly unreadNotificationsCount = computed(() =>
    this._notifications().filter((n) => !n.read).length
  );

  addNotification(n: Omit<WmsNotification, 'id' | 'timeAr' | 'timeEn'> & { id?: string; timeAr?: string; timeEn?: string }): void {
    const item: WmsNotification = {
      id: n.id || 'notif-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      timeAr: n.timeAr || 'الآن',
      timeEn: n.timeEn || 'Just now',
      ...n,
    };
    this._notifications.update((list) => [item, ...list]);
  }

  markAllAsRead(): void {
    this._notifications.update((items) => items.map((n) => ({ ...n, read: true })));
  }

  toggleNotificationRead(id: string): void {
    this._notifications.update((items) =>
      items.map((n) => (n.id === id ? { ...n, read: !n.read } : n))
    );
  }

  clearAllNotifications(): void {
    this._notifications.set([]);
  }
}
