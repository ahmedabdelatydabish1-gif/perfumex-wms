import { signal, Signal } from '@angular/core';
import { FormGroup, ValidatorFn } from '@angular/forms';

/** A test on another field's value. */
export type Condition =
  | { field: string; equals: unknown }
  | { field: string; notEquals: unknown }
  | { field: string; in: unknown[] };

/**
 * "target is shown when the condition holds", for example:
 *   { target: 'batchNumber', when: { field: 'trackingMethod', equals: 'BATCH' } }
 * A target with several rules is shown when any of them holds. A target with no rule is never hidden.
 */
export interface ConditionalRule {
  target: string;
  when: Condition;
}

export interface ConditionalBinding {
  /** Targets hidden right now. */
  readonly hidden: Signal<ReadonlySet<string>>;
  isHidden(target: string): boolean;
  dispose(): void;
}

export function conditionHolds(when: Condition, values: Record<string, unknown>): boolean {
  const actual = values[when.field];
  if ('equals' in when) return actual === when.equals;
  if ('notEquals' in when) return actual !== when.notEquals;
  return when.in.includes(actual);
}

/** The targets that have rules and none of those rules holds. */
export function hiddenTargets(rules: ConditionalRule[], values: Record<string, unknown>): Set<string> {
  const targets = new Set(rules.map((rule) => rule.target));
  const shown = new Set(rules.filter((rule) => conditionHolds(rule.when, values)).map((rule) => rule.target));
  return new Set([...targets].filter((target) => !shown.has(target)));
}

/**
 * Hides irrelevant fields and keeps the form honest: a hidden field is disabled (so it is not sent or
 * validated), its value is cleared, and its validators are removed. Showing it again restores them.
 */
export function bindConditionalFields(form: FormGroup, rules: ConditionalRule[]): ConditionalBinding {
  const targets = [...new Set(rules.map((rule) => rule.target))];
  const originalValidators = new Map<string, ValidatorFn | null>();
  for (const target of targets) {
    const control = form.get(target);
    if (control) originalValidators.set(target, control.validator);
  }

  const hidden = signal<ReadonlySet<string>>(new Set());
  const apply = (): void => {
    const values = form.getRawValue() as Record<string, unknown>;
    const nowHidden = hiddenTargets(rules, values);
    for (const target of targets) {
      const control = form.get(target);
      if (!control) continue;
      if (nowHidden.has(target)) {
        if (control.value !== null) control.setValue(null, { emitEvent: false });
        control.clearValidators();
        control.disable({ emitEvent: false });
      } else {
        control.setValidators(originalValidators.get(target) ?? null);
        control.enable({ emitEvent: false });
      }
      control.updateValueAndValidity({ emitEvent: false });
    }
    hidden.set(nowHidden);
  };

  const subscription = form.valueChanges.subscribe(apply);
  apply();

  return {
    hidden: hidden.asReadonly(),
    isHidden: (target: string) => hidden().has(target),
    dispose: () => subscription.unsubscribe(),
  };
}
