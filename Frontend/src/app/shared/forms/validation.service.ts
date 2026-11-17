import { inject, Injectable } from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { FieldIssue } from '../../core/http/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText } from '../../core/i18n/translate.pipe';

export interface FieldProblem {
  /** Control path, for example "code" or "lines.0.qty". */
  path: string;
  message: string;
  hint: string | null;
}

/** Error key of a validator to its localized message key. */
const MESSAGE_KEYS: Record<string, string> = {
  required: 'validation.required',
  min: 'validation.min',
  max: 'validation.max',
  minlength: 'validation.minLength',
  maxlength: 'validation.maxLength',
  email: 'validation.email',
  pattern: 'validation.pattern',
};

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Maps the API's field names (PascalCase) to form control names (camelCase). */
export function toControlPath(field: string): string {
  return field.split('.').map(lowerFirst).join('.');
}

function walk(node: AbstractControl, path: string, visit: (path: string, control: AbstractControl) => void): void {
  if (node instanceof FormGroup) {
    for (const [key, child] of Object.entries(node.controls)) {
      walk(child, path ? `${path}.${key}` : key, visit);
    }
    return;
  }
  if (node instanceof FormArray) {
    node.controls.forEach((child, index) => walk(child, `${path}.${index}`, visit));
    return;
  }
  visit(path, node);
}

/**
 * Validation for forms: puts server errors on the fields they name, lists every problem with its localized
 * message and fix hint, and leaves the rest for the summary to show.
 */
@Injectable({ providedIn: 'root' })
export class FormValidationService {
  private readonly language = inject(LanguageService);

  /** Returns the issues no control shows, so the summary can list them. */
  applyServerErrors(form: FormGroup, issues: readonly FieldIssue[]): FieldIssue[] {
    const unmatched: FieldIssue[] = [];
    for (const issue of issues) {
      const control = form.get(toControlPath(issue.field));
      if (!control) {
        unmatched.push(issue);
        continue;
      }
      control.setErrors({ ...(control.errors ?? {}), server: issue.message, serverHint: issue.hint ?? null });
      control.markAsTouched();
    }
    return unmatched;
  }

  /** Every invalid control in form order, with its message and hint. */
  problems(form: FormGroup): FieldProblem[] {
    const lang = this.language.lang();
    const result: FieldProblem[] = [];
    walk(form, '', (path, control) => {
      const errors = control.errors;
      if (!errors) return;
      const hint = typeof errors['serverHint'] === 'string' ? errors['serverHint'] : null;
      if (typeof errors['server'] === 'string') {
        result.push({ path, message: errors['server'], hint });
        return;
      }
      const key = Object.keys(errors)[0];
      const messageKey = key ? (MESSAGE_KEYS[key] ?? 'validation.invalid') : 'validation.invalid';
      const detail = key ? (errors[key] as Record<string, unknown> | boolean | null) : null;
      const params: Record<string, string | number> = {};
      if (detail && typeof detail === 'object') {
        if ('min' in detail) params['min'] = String(detail['min']);
        if ('max' in detail) params['max'] = String(detail['max']);
        if ('requiredLength' in detail) params['n'] = String(detail['requiredLength']);
      }
      result.push({ path, message: translateText(lang, messageKey, params), hint });
    });
    return result;
  }
}
