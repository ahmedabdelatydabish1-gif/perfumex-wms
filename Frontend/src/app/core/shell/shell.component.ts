import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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

/** Application frame: header with language and user menu, sidebar from permissions, breadcrumbs and progress bar. */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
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
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  constructor() {
    this.context.loadDefaults();
  }
  private readonly context = inject(ActiveContextService);
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  protected readonly loading = inject(LoadingService);
  private readonly router = inject(Router);

  protected readonly sidenavOpened = signal(true);
  protected readonly filterQuery = signal('');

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
