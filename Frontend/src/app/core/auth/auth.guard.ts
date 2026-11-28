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
    if (inject(AuthService).can(permission)) return true;
    return inject(Router).createUrlTree(['/']);
  };
}
