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
  private readonly _notifications = signal<WmsNotification[]>([
    {
      id: 'notif-1',
      type: 'shipment',
      titleAr: 'وصول شحنة زيوت عطرية جديدة',
      titleEn: 'New Fragrance Oil Shipment Arrived',
      messageAr: 'تشغيلة #LOT-2026-92 وصلت مستودع الرياض وبانتظار أمر الفحص والاستلام.',
      messageEn: 'Batch #LOT-2026-92 arrived at Riyadh Central, awaiting receipt inspection.',
      timeAr: 'منذ 5 دقائق',
      timeEn: '5 min ago',
      tagAr: 'عاجل',
      tagEn: 'Urgent',
      icon: 'local_shipping',
      read: false,
      severity: 'urgent'
    },
    {
      id: 'notif-2',
      type: 'quality',
      titleAr: 'اعتماد نتائج مطابقة فحص الجودة',
      titleEn: 'Quality Compliance Approved',
      messageAr: 'تم اجتياز اختبار النقاء والكثافة لتشغيلة دهن العود الكمبودي بنجاح 100%.',
      messageEn: 'Purity and density test for Cambodian Oud passed 100% compliance.',
      timeAr: 'منذ 22 دقيقة',
      timeEn: '22 min ago',
      tagAr: 'جودة',
      tagEn: 'Quality',
      icon: 'verified',
      read: false,
      severity: 'success'
    },
    {
      id: 'notif-3',
      type: 'inventory',
      titleAr: 'تنبيه وصول الحد الأدنى للمخزون',
      titleEn: 'Low Stock Level Alert',
      messageAr: 'مادة التعبئة (زجاجات عطر كريستال 100ml) وصلت لحد إعادة الطلب (140 حبة).',
      messageEn: 'Packaging crystal bottles 100ml reached reorder threshold (140 pcs remaining).',
      timeAr: 'منذ ساعة',
      timeEn: '1 hour ago',
      tagAr: 'مخزون',
      tagEn: 'Stock',
      icon: 'inventory_2',
      read: true,
      severity: 'urgent'
    },
    {
      id: 'notif-4',
      type: 'document',
      titleAr: 'تحديث وثائق المورد السويسري',
      titleEn: 'Supplier Documentation Updated',
      messageAr: 'تم رفع شهادة المنشأ وسلامة الزيوت IFRA المحدثة لعام 2026.',
      messageEn: 'Updated IFRA 2026 certificate of origin uploaded successfully.',
      timeAr: 'منذ 3 ساعات',
      timeEn: '3 hours ago',
      tagAr: 'وثائق',
      tagEn: 'Docs',
      icon: 'description',
      read: true,
      severity: 'info'
    }
  ]);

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
