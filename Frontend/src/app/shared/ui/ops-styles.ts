/** Shared layout for the operational work screens (queues, step rails, scan panels). Builds on PAGE_STYLES + PAGE_POLISH. */
export const OPS_STYLES = `
.ops-split { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 1.7fr); gap: 16px; align-items: start; }
@media (max-width: 960px) { .ops-split { grid-template-columns: 1fr; } }
.ops-queue { overflow: hidden; background: #fff; border: 1px solid #e7e5e4; border-radius: 12px; }
.ops-queue__head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid #e7e5e4; background: #fafaf9; }
.ops-queue__title { margin: 0; font-size: 13px; font-weight: 700; color: #1c1917; }
.ops-item { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 18px; background: transparent; border: 0; border-bottom: 1px solid #f5f5f4; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.ops-item:last-child { border-bottom: 0; }
.ops-item:hover { background: #fafaf9; }
.ops-item--active { background: #faf7f0; box-shadow: inset 3px 0 0 #8a6d3b; }
.ops-item__main { min-width: 0; display: grid; gap: 3px; }
.ops-item__title { font-size: 13px; font-weight: 700; color: #1c1917; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ops-item__meta { font-size: 12px; color: #78716c; }
.ops-work { display: grid; gap: 16px; padding: 20px; background: #fff; border: 1px solid #e7e5e4; border-radius: 12px; }
.ops-work__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.ops-work__title { margin: 4px 0 0; font-size: 18px; font-weight: 700; color: #1c1917; }
.ops-section { display: grid; gap: 10px; }
.ops-section__title { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #78716c; }
.ops-steps { display: flex; gap: 10px; flex-wrap: wrap; }
.ops-step { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: #a8a29e; }
.ops-step__dot { width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid #d6d3d1; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; background: #fff; }
.ops-step--done { color: #047857; }
.ops-step--done .ops-step__dot { background: #047857; border-color: #047857; color: #fff; }
.ops-step--active { color: #1c1917; }
.ops-step--active .ops-step__dot { border-color: #8a6d3b; color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.16); }
.ops-step__sep { width: 18px; height: 1px; background: #e7e5e4; align-self: center; }
.ops-progress { height: 6px; background: #f1f5f9; border-radius: 999px; overflow: hidden; }
.ops-progress > span { display: block; height: 100%; background: #8a6d3b; border-radius: 999px; transition: width .25s; }
.ops-progress--ok > span { background: #10b981; }
.ops-scan { display: grid; grid-template-columns: 1fr 1fr 120px auto; gap: 10px; align-items: end; }
@media (max-width: 720px) { .ops-scan { grid-template-columns: 1fr; } }
.ops-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: end; }
.ops-line { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) 120px 110px; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 10px; }
@media (max-width: 720px) { .ops-line { grid-template-columns: 1fr; } }
.ops-line--done { background: #f0fdf4; border-color: #bbf7d0; }
.ops-line--short { background: #fffbeb; border-color: #fde68a; }
.ops-banner { display: flex; gap: 10px; align-items: center; padding: 12px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; }
.ops-banner--info { background: #faf7f0; color: #6b5328; border: 1px solid #ead9b3; }
.ops-banner--warn { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
.ops-banner--ok { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
.ops-foot { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; padding-top: 14px; border-top: 1px solid #f5f5f4; }
.ops-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; font-weight: 600; color: #1c1917; }
.ops-muted { font-size: 12px; color: #78716c; }
.ops-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.ops-kpi { padding: 12px 14px; background: #fafaf9; border: 1px solid #f0eee9; border-radius: 10px; }
.ops-kpi__label { font-size: 11px; font-weight: 600; color: #78716c; }
.ops-kpi__value { margin-top: 4px; font-size: 16px; font-weight: 700; color: #1c1917; font-variant-numeric: tabular-nums; }
.ops-empty { padding: 40px 20px; text-align: center; font-size: 13px; color: #78716c; }
.ops-select-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; max-height: 320px; overflow: auto; }
.ops-pick { display: grid; gap: 4px; text-align: start; padding: 12px 14px; background: #fff; border: 1px solid #e7e5e4; border-radius: 10px; font: inherit; color: inherit; cursor: pointer; }
.ops-pick:hover { border-color: #c9b98f; }
.ops-pick--active { border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.14); background: #faf7f0; }
`;
