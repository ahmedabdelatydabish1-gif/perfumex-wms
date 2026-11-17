import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText } from '../../core/i18n/translate.pipe';

/** A screen with edits that can be lost. The guard asks it before the user leaves. */
export interface UnsavedChangesAware {
  hasUnsavedChanges(): boolean;
}

/** Route guard: asks before leaving a screen that has unsaved changes. Use it in a route's canDeactivate. */
export const unsavedChangesGuard: CanDeactivateFn<UnsavedChangesAware> = (component) => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }
  return window.confirm(translateText(inject(LanguageService).lang(), 'unsaved.leave'));
};

/**
 * Warns before the browser tab closes or reloads while isDirty() is true (the guard covers in-app
 * navigation). Returns the function that removes the warning; call it on destroy.
 */
export function watchUnsavedChanges(isDirty: () => boolean): () => void {
  const handler = (event: BeforeUnloadEvent) => {
    if (!isDirty()) {
      return;
    }
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', handler);
  return () => window.removeEventListener('beforeunload', handler);
}
