/** Calm, professional page polish layered over PAGE_STYLES: light header, bronze accent, quieter borders. */
export const PAGE_POLISH = `
.pp-header { background: #ffffff; color: #1c1917; border: 1px solid #e7e5e4; border-radius: 12px; box-shadow: none; padding: 22px 24px; }
.pp-eyebrow { color: #8a6d3b; }
.pp-title { color: #1c1917; }
.pp-subtitle { color: #57534e; }
.pp-btn { border-radius: 8px; }
.pp-btn--ghost { background: #ffffff; border-color: #d6d3d1; color: #292524; }
.pp-btn--ghost:hover:not(:disabled) { background: #fafaf9; }
.pp-btn--primary { background: #8a6d3b; border-color: #8a6d3b; color: #ffffff; }
.pp-btn--primary:hover:not(:disabled) { background: #735a2f; border-color: #735a2f; }
.pp-stat { border-radius: 12px; box-shadow: none; padding: 18px 20px; border-color: #e7e5e4; }
.pp-stat__value { font-size: 28px; }
.pp-stat__value--accent { color: #8a6d3b; }
.pp-panel { border-radius: 12px; box-shadow: none; border-color: #e7e5e4; }
.pp-toolbar { padding: 14px 20px; }
.pp-table th { background: #fafaf9; color: #57534e; }
.pp-table td { padding: 14px 18px; }
.pp-chip--active { background: #1c1917; border-color: #1c1917; }
.pp-card { border-radius: 12px; box-shadow: none; border-color: #e7e5e4; }
.pp-card__title { color: #1c1917; }
.pp-modal { border-radius: 14px; }
.pp-modal__foot { background: #fafaf9; }
.pp-input:focus { border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138, 109, 59, .16); }
@media (max-width: 640px) {
  .pp-header { padding: 18px; }
  .pp-table td, .pp-table th { padding: 10px 12px; }
}
`;
