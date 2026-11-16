export type Lang = 'en' | 'ar';

/** UI texts. Both languages must have the same keys. */
export const TRANSLATIONS: Record<Lang, Record<string, string>> = {
  en: {
    'app.title': 'PERFUMEX WMS',
    'shell.menu': 'Menu',
    'shell.language': 'Language',
    'shell.signOut': 'Sign out',
    'shell.home': 'Home',
    'shell.breadcrumbs': 'Breadcrumb',
    'shell.guest': 'Guest',
    'nav.inventory': 'Inventory',
  },
  ar: {
    'app.title': 'بيرفيومكس لإدارة المستودعات',
    'shell.menu': 'القائمة',
    'shell.language': 'اللغة',
    'shell.signOut': 'تسجيل الخروج',
    'shell.home': 'الرئيسية',
    'shell.breadcrumbs': 'مسار التنقل',
    'shell.guest': 'زائر',
    'nav.inventory': 'المخزون',
  },
};
