// Public API of the AI feature: import from 'features/ai', not from its files (the AI screens stay in this folder).
export { AiSlotComponent } from './ai-slot.component';
export { AiStatusLabelComponent } from './ai-status-label.component';
export { AiConfigService, AI_OFF } from './ai-config.service';
export type { AiConfig } from './ai-config.service';
export { AI_SLOT_IDS, AI_PAGES, AI_SLOT_COMPONENTS } from './ai-slots';
export type { AiSlotId, AiCapabilityStatus } from './ai-slots';
export { AI_ROUTES } from './ai.routes';
