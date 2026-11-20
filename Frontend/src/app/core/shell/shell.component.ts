import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ActiveContextService } from '../context/active-context.service';
import { AuthService } from '../auth/auth.service';
import { LanguageService } from '../i18n/language.service';
import { TranslatePipe } from '../i18n/translate.pipe';
import { Lang } from '../i18n/translations';
import { LoadingService } from '../loading/loading.service';
import { NAV_ITEMS, visibleNavItems } from '../navigation/navigation';
import { AiAssistantFabComponent } from '../../features/ai-assistant/ai-assistant-fab.component';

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

/** Application frame: header with language and user menu, sidebar from permissions, breadcrumbs and progress bar. */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatListModule,
    MatMenuModule,
    MatProgressBarModule,
    MatSidenavModule,
    MatToolbarModule,
    TranslatePipe,
    AiAssistantFabComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  private readonly context = inject(ActiveContextService);
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  protected readonly loading = inject(LoadingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly sidenavOpened = signal(true);
  protected readonly filterQuery = signal('');

  // Live Warehouse Clock
  protected readonly liveTime = signal('');

  // Active Notification Category Tab
  protected readonly activeNotificationTab = signal<'all' | 'shipment' | 'quality' | 'inventory'>('all');

  // WMS Notifications Store
  protected readonly notifications = signal<WmsNotification[]>([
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
      read: false,
      severity: 'warning'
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

  protected readonly unreadNotificationsCount = computed(() =>
    this.notifications().filter((n) => !n.read).length
  );

  protected readonly filteredNotifications = computed(() => {
    const tab = this.activeNotificationTab();
    const all = this.notifications();
    if (tab === 'all') return all;
    return all.filter((n) => n.type === tab);
  });

  protected readonly navItems = computed(() => visibleNavItems(NAV_ITEMS, this.auth.permissions()));

  protected readonly filteredNavItems = computed(() => {
    const query = this.filterQuery().trim().toLowerCase();
    const items = this.navItems();
    if (!query) {
      return items;
    }
    return items.filter((item) => {
      const idMatch = item.id.toLowerCase().includes(query);
      const labelMatch = item.labelKey.toLowerCase().includes(query);
      return idMatch || labelMatch;
    });
  });

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly breadcrumbs = computed(() =>
    this.url()
      .split('?')[0]
      .split('/')
      .filter((segment) => segment.length > 0),
  );

  constructor() {
    this.context.loadDefaults();
    this.updateClock();
    const intervalId = setInterval(() => this.updateClock(), 1000);
    this.destroyRef.onDestroy(() => clearInterval(intervalId));
  }

  private updateClock(): void {
    const now = new Date();
    this.liveTime.set(
      now.toLocaleTimeString(this.language.lang() === 'ar' ? 'ar-SA' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
    );
  }

  protected setNotificationTab(tab: 'all' | 'shipment' | 'quality' | 'inventory', event?: Event): void {
    event?.stopPropagation();
    this.activeNotificationTab.set(tab);
  }

  protected markAllAsRead(): void {
    this.notifications.update((items) => items.map((n) => ({ ...n, read: true })));
  }

  protected toggleNotificationRead(id: string, event?: Event): void {
    event?.stopPropagation();
    this.notifications.update((items) =>
      items.map((n) => (n.id === id ? { ...n, read: !n.read } : n))
    );
  }

  protected clearAllNotifications(event?: Event): void {
    event?.stopPropagation();
    this.notifications.set([]);
  }

  protected setLanguage(lang: Lang): void {
    this.language.set(lang);
  }

  protected signOut(): void {
    this.auth.signOut();
  }

  protected toggleSidenav(): void {
    this.sidenavOpened.update((open) => !open);
  }
}
