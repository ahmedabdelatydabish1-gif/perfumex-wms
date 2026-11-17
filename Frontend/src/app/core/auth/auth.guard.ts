import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Sends a signed-out user to the login screen, remembering where they wanted to go. */
export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).isAuthenticated()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Lets a user into a route only when the token carries the permission. */
export function permissionGuard(permission: string): CanActivateFn {
  return () => {
    if (inject(AuthService).permissions().includes(permission)) return true;
    return inject(Router).createUrlTree(['/']);
  };
}
