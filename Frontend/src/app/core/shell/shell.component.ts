import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { AiSlotComponent } from '../../features/ai';

import { NotificationService, type WmsNotification } from '../notifications/notification.service';
export type { WmsNotification } from '../notifications/notification.service';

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
    AiSlotComponent,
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

  /** Phone and small tablet width: the side menu floats over the page and starts closed (tasks20 T238). */
  protected readonly handset = toSignal(
    inject(BreakpointObserver).observe('(max-width: 900px)').pipe(map((state) => state.matches)),
    { initialValue: typeof window !== 'undefined' && window.matchMedia?.('(max-width: 900px)').matches },
  );
  protected readonly sidenavOpened = signal(!this.handset());
  protected readonly filterQuery = signal('');

  // Live Warehouse Clock
  protected readonly liveTime = signal('');

  // Active Notification Category Tab
  protected readonly activeNotificationTab = signal<'all' | 'shipment' | 'quality' | 'inventory'>('all');

  // WMS Notifications Store via shared NotificationService
  protected readonly notificationService = inject(NotificationService);
  protected readonly notifications = this.notificationService.notifications;
  protected readonly unreadNotificationsCount = this.notificationService.unreadNotificationsCount;

  protected readonly filteredNotifications = computed(() => {
    const tab = this.activeNotificationTab();
    const all = this.notifications();
    if (tab === 'all') return all;
    return all.filter((n) => n.type === tab);
  });

  protected readonly navItems = computed(() => visibleNavItems(NAV_ITEMS, this.auth.permissions(), this.auth.roles()));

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
      .filter((segment) => segment.length > 0)
      // Record ids in the path (a batch, an order) are not pages: no crumb for them.
      .filter((segment) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)),
  );

  constructor() {
    // Crossing the breakpoint opens the menu on a wide screen and closes it on a narrow one.
    effect(() => {
      const handset = this.handset();
      untracked(() => this.sidenavOpened.set(!handset));
    });
    // On a phone a chosen page closes the floating menu.
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        if (this.handset()) this.sidenavOpened.set(false);
      });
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
    this.notificationService.markAllAsRead();
  }

  protected toggleNotificationRead(id: string, event?: Event): void {
    event?.stopPropagation();
    this.notificationService.toggleNotificationRead(id);
  }

  protected clearAllNotifications(event?: Event): void {
    event?.stopPropagation();
    this.notificationService.clearAllNotifications();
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
