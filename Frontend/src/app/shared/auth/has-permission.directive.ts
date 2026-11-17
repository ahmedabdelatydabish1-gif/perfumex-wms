import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

/** True when the granted list holds at least one of the required permissions. */
export function hasAnyPermission(granted: readonly string[], required: string | readonly string[]): boolean {
  const needed = typeof required === 'string' ? [required] : required;
  return needed.some((permission) => granted.includes(permission));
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
      const allowed = hasAnyPermission(this.auth.permissions(), this.hasPermission());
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
