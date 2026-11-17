import { AbstractControl } from '@angular/forms';
import { WritableSignal } from '@angular/core';
import { ApiError } from './api-error';

/**
 * Puts the API's field errors on the matching controls (a dotted path works too).
 * Returns the general message for the top of the form, or null when every problem belongs to a field.
 */
export function applyServerErrors(
  form: AbstractControl,
  error: unknown,
  targetSignal?: WritableSignal<string | null>
): string | null {
  if (!(error instanceof ApiError)) {
    if (targetSignal) targetSignal.set(null);
    return null;
  }
  for (const issue of error.errors) {
    const control = form.get(issue.field);
    if (control) {
      control.setErrors({ server: issue.message });
      control.markAsTouched();
    }
  }
  const generalMsg = error.errors.length > 0 ? null : error.message;
  if (targetSignal) {
    targetSignal.set(generalMsg);
  }
  return generalMsg;
}
