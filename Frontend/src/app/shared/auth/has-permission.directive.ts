import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { grants } from '../../core/auth/token';

/** True when the granted list (or an admin role, or `Module.*`) covers at least one of the required permissions. */
export function hasAnyPermission(granted: readonly string[], required: string | readonly string[], roles: readonly string[] = []): boolean {
  const needed = typeof required === 'string' ? [required] : required;
  return needed.some((permission) => grants(granted, roles, permission));
}

/** Shows the element only when the user holds the permission: `*hasPermission="'Company.Create'"`. */
@Directive({ selector: '[hasPermission]' })
export class HasPermissionDirective {
  private readonly auth = inject(AuthService);
  private readonly template = inject(TemplateRef<unknown>);
  private readonly container = inject(ViewContainerRef);

  readonly hasPermission = input.required<string | string[]>();

  private rendered = false;

  constructor() {
    effect(() => {
      const allowed = hasAnyPermission(this.auth.permissions(), this.hasPermission(), this.auth.roles());
      if (allowed && !this.rendered) {
        this.container.createEmbeddedView(this.template);
        this.rendered = true;
      } else if (!allowed && this.rendered) {
        this.container.clear();
        this.rendered = false;
      }
    });
  }
}
