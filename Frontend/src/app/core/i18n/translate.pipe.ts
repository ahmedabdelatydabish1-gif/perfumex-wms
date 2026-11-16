import { inject, Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from './language.service';
import { TRANSLATIONS } from './translations';

/** Returns the text for a key in the current language. Unknown keys fall back to English, then to the key itself. */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(key: string): string {
    const lang = this.language.lang();
    return TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key;
  }
}
