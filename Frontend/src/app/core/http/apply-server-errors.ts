import { AbstractControl } from '@angular/forms';
import { ApiError } from './api-error';

/**
 * Puts the API's field errors on the matching controls (a dotted path works too).
 * Returns the general message for the top of the form, or null when every problem belongs to a field.
 */
export function applyServerErrors(form: AbstractControl, error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  for (const issue of error.errors) {
    const control = form.get(issue.field);
    if (control) {
      control.setErrors({ server: issue.message });
      control.markAsTouched();
    }
  }
  return error.errors.length > 0 ? null : error.message;
}
