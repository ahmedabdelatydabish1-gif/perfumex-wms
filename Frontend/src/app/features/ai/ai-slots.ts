import { Type } from '@angular/core';
import { AiAssistantPanelComponent } from './ai-assistant-panel.component';
import { AiExtractAsnSlotComponent, AiExtractSalesOrderSlotComponent } from './ai-extract-panel.component';

/**
 * The places in the existing screens where AI components appear (docs/AI_HOOKUP.md, CP-7). One list, shared with the backend
 * (AiSlots in PerfumexWms.Application): change both together, and docs/AI_HOOKUP.md in the same commit.
 */
export const AI_SLOT_IDS = [
  'app.assistant',
  'inbound.asn.create',
  'sales.order.create',
  'receiving.scan',
  'outbound.pack',
  'shipping.load',
  'warehouse.map',
  'entity.ai-panel',
] as const;

export type AiSlotId = (typeof AI_SLOT_IDS)[number];

/** The AI pages (CP-7). */
export const AI_PAGES = ['/ai/control-tower', '/ai/vision', '/ai/policy'] as const;

/**
 * The component each slot shows when AI is on and the user may use it. A slot without a component renders nothing (the
 * extraction panel, the vision panels, ... come in later phases). A registered component must declare an input named
 * `context` (the slot passes the screen's context, or null).
 */
export const AI_SLOT_COMPONENTS: Partial<Record<AiSlotId, Type<unknown>>> = {
  'app.assistant': AiAssistantPanelComponent,
  'inbound.asn.create': AiExtractAsnSlotComponent,
  'sales.order.create': AiExtractSalesOrderSlotComponent,
};

/** How a capability is labelled on screen (CLAUDE.md: every capability is Real, Simulated or Planned). */
export type AiCapabilityStatus = 'Real' | 'Simulated' | 'Planned';
