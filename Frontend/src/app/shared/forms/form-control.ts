import { forwardRef, Provider } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';

let sequence = 0;

/** A unique id for a control and the elements that label it, hint it or report its error. */
export function nextFormId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${sequence}`;
}

/** Registers a Smart UI control as a form control (works with ngModel and reactive forms). */
export function valueAccessor(component: unknown): Provider {
  return { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => component), multi: true };
}

/** The ids a screen reader reads with the control: the error when there is one, otherwise the hint. */
export function describedByIds(
  error: string | null,
  errorId: string,
  hint: string | null,
  hintId: string,
): string | null {
  if (error) return errorId;
  if (hint) return hintId;
  return null;
}
