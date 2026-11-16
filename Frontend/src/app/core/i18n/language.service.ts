import { effect, Injectable, signal } from '@angular/core';
import { Lang } from './translations';

const STORAGE_KEY = 'perfumex.lang';

function readInitialLanguage(): Lang {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'ar') {
    return saved;
  }
  return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

/** The UI language. Changing it updates the page direction (RTL for Arabic) and the language sent to the API. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly lang = signal<Lang>(readInitialLanguage());

  constructor() {
    effect(() => {
      const lang = this.lang();
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      localStorage.setItem(STORAGE_KEY, lang);
    });
  }

  set(lang: Lang): void {
    this.lang.set(lang);
  }
}
