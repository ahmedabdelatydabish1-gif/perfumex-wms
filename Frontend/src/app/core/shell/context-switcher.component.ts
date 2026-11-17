import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { SearchableSelectComponent } from '../../shared/forms';
import { ActiveContextService } from '../context/active-context.service';
import { TranslatePipe } from '../i18n/translate.pipe';

/** Company, branch and warehouse pickers in the header. Each level is limited to the one above it. */
@Component({
  selector: 'app-context-switcher',
  imports: [ReactiveFormsModule, SearchableSelectComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="ctx" [formGroup]="form" [attr.aria-label]="'shell.context' | t">
      <app-searchable-select class="ctx__item" formControlName="companyId" lookup="companies" [label]="'shell.company' | t" [allowClear]="false" />
      <app-searchable-select class="ctx__item" formControlName="branchId" lookup="branches" [parentId]="form.controls.companyId.value" [label]="'shell.branch' | t" />
      <app-searchable-select class="ctx__item" formControlName="warehouseId" lookup="warehouses" [parentId]="form.controls.branchId.value" [label]="'shell.warehouse' | t" />
    </form>
  `,
  styles: [
    `
      .ctx { display: flex; gap: 8px; align-items: center; }
      .ctx__item { min-width: 150px; }
    `,
  ],
})
export class ContextSwitcherComponent {
  private readonly context = inject(ActiveContextService);

  protected readonly form = new FormGroup({
    companyId: new FormControl<string | null>(null),
    branchId: new FormControl<string | null>(null),
    warehouseId: new FormControl<string | null>(null),
  });

  constructor() {
    this.context.loadDefaults();

    // Keep the form in step with the stored context (set on load, or changed elsewhere) without echoing it back.
    effect(() => {
      this.form.patchValue(this.context.context(), { emitEvent: false });
    });

    this.form.controls.companyId.valueChanges.subscribe((id) => this.context.select('companyId', id));
    this.form.controls.branchId.valueChanges.subscribe((id) => this.context.select('branchId', id));
    this.form.controls.warehouseId.valueChanges.subscribe((id) => this.context.select('warehouseId', id));
  }
}
