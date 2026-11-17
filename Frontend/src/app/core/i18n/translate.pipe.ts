import { inject, Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from './language.service';
import { Lang, TRANSLATIONS } from './translations';

/**
 * Returns the text for a key in the given language. Unknown keys fall back to English, then to the key itself.
 * `{name}` placeholders are filled from params.
 */
export function translateText(lang: Lang, key: string, params?: Record<string, string | number>): string {
  const template = TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key;
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/** Template pipe: `{{ 'key' | t }}` or `{{ 'key' | t: { n: 3 } }}`. */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }
}
