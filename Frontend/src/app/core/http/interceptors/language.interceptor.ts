import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { LanguageService } from '../../i18n/language.service';

/** Sends the chosen UI language so the API returns its messages in the same language. */
export const languageInterceptor: HttpInterceptorFn = (req, next) => {
  const language = inject(LanguageService);
  return next(req.clone({ setHeaders: { 'Accept-Language': language.lang() } }));
};
