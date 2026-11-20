import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Sends a signed-out user to the login screen, remembering where they wanted to go. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated() || auth.hasRefreshToken()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Lets a user into a route only when the token carries the permission or the user has admin role. */
export function permissionGuard(permission: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    if (auth.roles().includes('SYSTEM_ADMIN') || auth.roles().includes('COMPANY_ADMIN')) {
      return true;
    }
    if (auth.permissions().includes(permission)) return true;
    return inject(Router).createUrlTree(['/']);
  };
}
