import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { authInterceptor } from './core/http/interceptors/auth.interceptor';
import { correlationIdInterceptor } from './core/http/interceptors/correlation-id.interceptor';
import { errorInterceptor } from './core/http/interceptors/error.interceptor';
import { idempotencyInterceptor } from './core/http/interceptors/idempotency.interceptor';
import { languageInterceptor } from './core/http/interceptors/language.interceptor';
import { loadingInterceptor } from './core/http/interceptors/loading.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAnimationsAsync(),
    provideHttpClient(
      withInterceptors([
        correlationIdInterceptor,
        languageInterceptor,
        idempotencyInterceptor,
        authInterceptor,
        loadingInterceptor,
        errorInterceptor,
      ]),
    ),
  ],
};
