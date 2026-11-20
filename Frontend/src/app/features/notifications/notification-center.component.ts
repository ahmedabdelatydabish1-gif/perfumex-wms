import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NotificationService, type WmsNotification } from '../../core/notifications/notification.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-notification-center',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
    }
    .notif-hub-layout {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      padding-bottom: 20px;
      border-bottom: 1px solid #e7e5e4;
      flex-wrap: wrap;
    }
    .page-title {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1c1917;
      margin: 0 0 6px 0;
    }
    .page-subtitle {
      font-size: 0.9rem;
      color: #57534e;
      margin: 0;
    }
    .header-actions {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .btn-action {
      background: #ffffff;
      border: 1px solid #d6d3d1;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.85rem;
      color: #292524;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s ease;
    }
    .btn-action:hover {
      background: #f5f5f4;
      border-color: #a8a29e;
    }
    .btn-danger {
      color: #9f1239;
      border-color: #fecdd3;
      background: #fff1f2;
    }
    .btn-danger:hover {
      background: #ffe4e6;
    }

    .filter-tabs {
      display: flex;
      gap: 8px;
      border-bottom: 1px solid #e7e5e4;
      padding-bottom: 12px;
      flex-wrap: wrap;
    }
    .tab-btn {
      padding: 8px 16px;
      border-radius: 8px;
      background: #f5f5f4;
      border: 1px solid transparent;
      color: #57534e;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .tab-btn.active {
      background: #8a6d3b;
      color: #ffffff;
    }

    .notifs-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .notif-card {
      background: #ffffff;
      border: 1px solid #e7e5e4;
      border-radius: 12px;
      padding: 16px 20px;
      display: flex;
      align-items: flex-start;
      gap: 16px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .notif-card:hover {
      border-color: #c4b5fd;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
    }
    .notif-card.unread {
      border-right: 4px solid #8a6d3b;
      background: #fafaf9;
    }
    .notif-icon-box {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      flex-shrink: 0;
    }
    .severity-urgent { background: #fee2e2; color: #991b1b; }
    .severity-warning { background: #fef3c7; color: #92400e; }
    .severity-success { background: #dcfce7; color: #166534; }
    .severity-info { background: #e0f2fe; color: #075985; }

    .notif-content {
      flex: 1;
    }
    .notif-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }
    .notif-title {
      font-weight: 700;
      font-size: 0.96rem;
      color: #1c1917;
    }
    .notif-tag {
      font-size: 0.76rem;
      padding: 2px 8px;
      border-radius: 6px;
      font-weight: 700;
      background: #f5f5f4;
      color: #57534e;
    }
    .notif-msg {
      font-size: 0.88rem;
      color: #44403c;
      line-height: 1.6;
      margin: 0 0 8px 0;
    }
    .notif-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.78rem;
      color: #78716c;
    }
    .unread-pill {
      background: #8a6d3b;
      color: #fff;
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 700;
      font-size: 0.7rem;
    }
    .empty-state {
      text-align: center;
      padding: 48px 20px;
      background: #ffffff;
      border: 1px dashed #d6d3d1;
      border-radius: 12px;
      color: #78716c;
    }
  `],
  template: `
    <div class="notif-hub-layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ isAr() ? 'مركز الإشعارات والتنبيهات المباشرة' : 'Operations Notification Hub' }}</h1>
          <p class="page-subtitle">{{ isAr() ? 'متابعة حركة الشحنات، أذونات الاستلام، تنبيهات الجودة وحالة المخزون لحظياً.' : 'Real-time tracking of shipments, receipts, QC alerts and inventory thresholds.' }}</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn-action" (click)="markAllAsRead()">
            ✓ {{ isAr() ? 'تحديد الكل كمقروء' : 'Mark all as read' }}
          </button>
          <button type="button" class="btn-action btn-danger" (click)="clearAll()">
            ✕ {{ isAr() ? 'مسح الكل' : 'Clear all' }}
          </button>
        </div>
      </header>

      <nav class="filter-tabs" aria-label="Notification categories">
        <button type="button" class="tab-btn" [class.active]="selectedTab() === 'all'" (click)="selectedTab.set('all')">
          {{ isAr() ? 'الكل' : 'All' }} ({{ totalCount() }})
        </button>
        <button type="button" class="tab-btn" [class.active]="selectedTab() === 'shipment'" (click)="selectedTab.set('shipment')">
          🚚 {{ isAr() ? 'الشحنات والاستلام' : 'Shipments & Receiving' }}
        </button>
        <button type="button" class="tab-btn" [class.active]="selectedTab() === 'quality'" (click)="selectedTab.set('quality')">
          🔬 {{ isAr() ? 'فحوصات الجودة' : 'Quality Control' }}
        </button>
        <button type="button" class="tab-btn" [class.active]="selectedTab() === 'inventory'" (click)="selectedTab.set('inventory')">
          📦 {{ isAr() ? 'المخزون والأرصدة' : 'Inventory' }}
        </button>
      </nav>

      <section class="notifs-list">
        @for (item of filteredList(); track item.id) {
          <article class="notif-card" [class.unread]="!item.read" (click)="toggleRead(item.id)">
            <div class="notif-icon-box" [ngClass]="'severity-' + item.severity">
              @if (item.type === 'shipment') { 🚚 }
              @else if (item.type === 'quality') { 🔬 }
              @else if (item.type === 'inventory') { 📦 }
              @else { 📄 }
            </div>
            <div class="notif-content">
              <div class="notif-top">
                <span class="notif-title">{{ isAr() ? item.titleAr : item.titleEn }}</span>
                <span class="notif-tag">{{ isAr() ? item.tagAr : item.tagEn }}</span>
              </div>
              <p class="notif-msg">{{ isAr() ? item.messageAr : item.messageEn }}</p>
              <div class="notif-footer">
                <span>⏱ {{ isAr() ? item.timeAr : item.timeEn }}</span>
                @if (!item.read) {
                  <span class="unread-pill">{{ isAr() ? 'جديد وغير مقروء' : 'Unread' }}</span>
                }
              </div>
            </div>
          </article>
        } @empty {
          <div class="empty-state">
            <p style="font-size: 1.1rem; font-weight: 700; margin: 0 0 6px 0;">🔔 {{ isAr() ? 'لا توجد إشعارات في هذا التصنيف' : 'No notifications in this category' }}</p>
            <p style="margin: 0;">{{ isAr() ? 'كافة العمليات والشحنات محدثة ولا توجد تنبيهات معلقة.' : 'All operations and alerts are up to date.' }}</p>
          </div>
        }
      </section>
    </div>
  `
})
export class NotificationCenterComponent {
  private readonly notificationService = inject(NotificationService);
  private readonly language = inject(LanguageService);

  readonly isAr = computed(() => this.language.lang() === 'ar');
  readonly selectedTab = signal<'all' | 'shipment' | 'quality' | 'inventory'>('all');

  readonly totalCount = computed(() => this.notificationService.notifications().length);

  readonly filteredList = computed(() => {
    const tab = this.selectedTab();
    const list = this.notificationService.notifications();
    if (tab === 'all') return list;
    return list.filter((n) => n.type === tab);
  });

  toggleRead(id: string): void {
    this.notificationService.toggleNotificationRead(id);
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead();
  }

  clearAll(): void {
    this.notificationService.clearAllNotifications();
  }
}
