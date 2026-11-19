/** Shared page chrome for operational screens: header, stat strip, panels, tables, badges, modals. */
export const PAGE_STYLES = `
:host { display: block; font-family: var(--font-family); color: var(--color-text); }
.pp-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; padding: 24px 28px; margin-bottom: 20px; background: var(--color-brand); border-radius: var(--radius-lg); border-bottom: 2px solid var(--color-accent); box-shadow: var(--shadow-md); }
.pp-eyebrow { font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--color-accent); margin-bottom: 6px; }
.pp-title { margin: 0 0 6px; font-size: 22px; font-weight: 700; line-height: 1.3; color: #f8fafc; }
.pp-subtitle { margin: 0; max-width: 680px; font-size: 13px; line-height: 1.6; color: #94a3b8; }
.pp-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.pp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: var(--control-height); padding: 0 16px; border-radius: var(--radius-sm); border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; white-space: nowrap; transition: background .15s, border-color .15s; }
.pp-btn:hover:not(:disabled) { background: var(--color-background); }
.pp-btn:disabled { opacity: .5; cursor: not-allowed; }
.pp-btn--primary { background: var(--color-brand); border-color: var(--color-brand); color: #fff; }
.pp-btn--primary:hover:not(:disabled) { background: var(--color-brand-hover); }
.pp-btn--ghost { background: rgba(255, 255, 255, .08); border-color: rgba(255, 255, 255, .18); color: #e2e8f0; }
.pp-btn--ghost:hover:not(:disabled) { background: rgba(255, 255, 255, .14); }
.pp-btn--danger { background: var(--color-danger); border-color: var(--color-danger); color: #fff; }
.pp-btn--danger:hover:not(:disabled) { background: #dc2626; }
.pp-btn--sm { height: 32px; padding: 0 12px; font-size: 12px; }
.pp-icon-btn { width: 32px; height: 32px; flex-shrink: 0; border-radius: var(--radius-sm); border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-muted); font-size: 18px; line-height: 1; cursor: pointer; }
.pp-icon-btn:hover { color: var(--color-text); background: var(--color-background); }
.pp-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
.pp-stat { padding: 16px 18px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-xs); }
.pp-stat__label { font-size: 12px; font-weight: 600; color: var(--color-muted); }
.pp-stat__value { margin-top: 6px; font-size: 26px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; color: var(--color-text); }
.pp-stat__value--accent { color: #8a6a2b; }
.pp-stat__value--ok { color: #047857; }
.pp-stat__value--danger { color: #b91c1c; }
.pp-panel { overflow: hidden; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-xs); }
.pp-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 18px; border-bottom: 1px solid var(--color-border-subtle); }
.pp-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.pp-chip { height: 32px; padding: 0 14px; border-radius: var(--radius-full); border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-muted); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.pp-chip:hover { color: var(--color-text); }
.pp-chip--active { background: var(--color-brand); border-color: var(--color-brand); color: #fff; }
.pp-table-wrap { overflow-x: auto; }
.pp-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.pp-table th { padding: 10px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--color-muted); background: #f8fafc; border-bottom: 1px solid var(--color-border); white-space: nowrap; }
.pp-table td { padding: 14px 16px; border-bottom: 1px solid var(--color-border-subtle); vertical-align: middle; }
.pp-table tbody tr:last-child td { border-bottom: none; }
.pp-table tbody tr:hover { background: #fcfcfd; }
.pp-table .pp-num { text-align: end; font-variant-numeric: tabular-nums; }
.pp-table .pp-center { text-align: center; }
.pp-code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; font-weight: 600; color: var(--color-text); }
.pp-strong { font-weight: 600; }
.pp-sub { margin-top: 2px; font-size: 12px; color: var(--color-muted); }
.pp-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: var(--radius-full); font-size: 12px; font-weight: 600; white-space: nowrap; }
.pp-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.pp-badge--ok { background: var(--color-success-bg); color: #047857; }
.pp-badge--warn { background: var(--color-warning-bg); color: #b45309; }
.pp-badge--bad { background: var(--color-danger-bg); color: #b91c1c; }
.pp-badge--neutral { background: #f1f5f9; color: #475569; }
.pp-empty { padding: 48px 24px; text-align: center; font-size: 13px; color: var(--color-muted); }
.pp-overlay { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(15, 23, 42, .55); }
.pp-modal { width: 100%; max-width: 640px; max-height: 90vh; overflow: auto; background: var(--color-surface); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); }
.pp-modal__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 20px 24px; border-bottom: 1px solid var(--color-border-subtle); }
.pp-modal__title { margin: 0; font-size: 18px; font-weight: 700; color: var(--color-text); }
.pp-modal__body { display: grid; gap: 18px; padding: 20px 24px; }
.pp-modal__foot { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 24px; background: #fafbfc; border-top: 1px solid var(--color-border-subtle); }
.pp-section-title { margin: 0; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--color-muted); }
.pp-facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.pp-fact { padding: 12px 14px; background: #f8fafc; border: 1px solid var(--color-border-subtle); border-radius: var(--radius-sm); }
.pp-fact__label { font-size: 11px; font-weight: 600; color: var(--color-muted); }
.pp-fact__value { margin-top: 4px; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
.pp-checkpoints { display: grid; gap: 8px; margin-top: 10px; }
.pp-checkpoint { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font-size: 13px; }
.pp-seg { display: inline-flex; gap: 3px; padding: 3px; background: #f1f5f9; border-radius: var(--radius-sm); flex-shrink: 0; }
.pp-seg button { height: 28px; padding: 0 12px; border: none; border-radius: 6px; background: transparent; color: var(--color-muted); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.pp-seg button:hover { color: var(--color-text); }
.pp-seg button.is-pass { background: #ecfdf5; color: #047857; box-shadow: inset 0 0 0 1px #a7f3d0; }
.pp-seg button.is-fail { background: #fef2f2; color: #b91c1c; box-shadow: inset 0 0 0 1px #fecaca; }
.pp-meter { display: flex; height: 8px; overflow: hidden; background: #f1f5f9; border-radius: var(--radius-full); }
.pp-meter span { display: block; height: 100%; transition: width .2s; }
.pp-meter__ok { background: #10b981; }
.pp-meter__bad { background: #ef4444; }
.pp-meter__hold { background: #f59e0b; }
.pp-split { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.pp-note { padding: 8px 12px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 600; }
.pp-note--ok { background: var(--color-success-bg); color: #047857; }
.pp-note--bad { background: var(--color-danger-bg); color: #b91c1c; }
.pp-field label { display: block; margin-bottom: 6px; font-size: 12px; font-weight: 600; color: #334155; }
.pp-input { width: 100%; box-sizing: border-box; height: var(--control-height); padding: 0 12px; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-sm); font: inherit; font-size: 13px; color: var(--color-text); }
textarea.pp-input { height: auto; min-height: 76px; padding: 10px 12px; resize: vertical; }
.pp-input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(197, 160, 89, .18); }
.pp-hint { font-size: 12px; color: var(--color-muted); }
.pp-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; }
.pp-card { display: flex; flex-direction: column; overflow: hidden; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-xs); }
.pp-card__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 18px 20px; border-bottom: 1px solid var(--color-border-subtle); }
.pp-card__title { margin: 4px 0 0; font-size: 16px; font-weight: 700; }
.pp-card__body { display: grid; flex: 1; gap: 14px; padding: 16px 20px; }
.pp-card__foot { padding: 12px 20px; font-size: 12px; color: var(--color-muted); background: #fafbfc; border-top: 1px solid var(--color-border-subtle); }
.pp-section__name { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-size: 12px; font-weight: 700; color: #334155; }
.pp-check-item { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 7px 0; border-top: 1px dashed var(--color-border); font-size: 13px; }
.pp-tags { display: flex; gap: 6px; flex-shrink: 0; }
.pp-tag { padding: 2px 8px; border-radius: var(--radius-xs); background: #f1f5f9; color: #475569; font-size: 11px; font-weight: 600; }
.pp-tag--strong { background: #fef2f2; color: #b91c1c; }
.pp-guard { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #5b4620; background: var(--color-accent-light); border: 1px solid var(--color-accent-border); border-radius: var(--radius-md); }
.pp-guard__mark { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; width: 22px; height: 22px; font-size: 12px; font-weight: 800; color: #fff; background: var(--color-accent); border-radius: 50%; }
.pp-field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
@media (max-width: 640px) {
  .pp-header { padding: 20px; }
  .pp-facts, .pp-split, .pp-field-grid { grid-template-columns: 1fr; }
}
`;
