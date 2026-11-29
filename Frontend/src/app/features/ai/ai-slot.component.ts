import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { AiConfigService } from './ai-config.service';
import { AI_SLOT_COMPONENTS, AiSlotId } from './ai-slots';

/**
 * A place in an existing screen where an AI component may appear (CP-7): one line in the template,
 * `<app-ai-slot slotId="inbound.asn.create" [context]="{ warehouseId }" />`. It renders nothing when AI is off, when the user
 * lacks the slot's permission (GET /api/v1/ai/config), or when no component is registered for the slot yet.
 */
@Component({
  selector: 'app-ai-slot',
  standalone: true,
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents', '[attr.data-ai-slot]': 'slotId()', '[attr.data-ai-enabled]': 'enabled()' },
  template: `
    @if (component(); as slotComponent) {
      <ng-container *ngComponentOutlet="slotComponent; inputs: { context: context() }" />
    }
  `,
})
export class AiSlotComponent implements OnInit {
  readonly slotId = input.required<AiSlotId>();
  readonly context = input<Record<string, unknown> | null>(null);

  private readonly config = inject(AiConfigService);

  readonly enabled = computed(() => this.config.config() !== null && this.config.slotEnabled(this.slotId()));
  readonly component = computed(() => (this.enabled() ? (AI_SLOT_COMPONENTS[this.slotId()] ?? null) : null));

  ngOnInit(): void {
    this.config.ensureLoaded().subscribe();
  }
}
