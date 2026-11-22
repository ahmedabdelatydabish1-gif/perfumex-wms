export const ADMIN_AR_PAGE_STYLES = `
.admin-page--ar { direction: rtl; text-align: right; color: #292524; min-width: 0; }
.admin-page--ar .pp-header {
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
  padding: 24px 26px; margin: 0 0 18px; border: 1px solid #e9dfd3; border-radius: 20px;
  background: radial-gradient(circle at 92% 4%, rgba(198, 153, 76, .13), transparent 34%), linear-gradient(135deg, #fff 0%, #fcfaf7 100%);
  box-shadow: 0 10px 28px rgba(48, 35, 18, .045);
}
.admin-page--ar .pp-eyebrow {
  display: inline-flex; align-items: center; gap: 8px; margin: 0 0 9px; padding: 6px 11px;
  border: 1px solid #ead9bc; border-radius: 999px; background: #f8f1e5; color: #795a2a;
  font-size: 12px; font-weight: 750; letter-spacing: 0; text-transform: none;
}
.admin-page--ar .pp-title { margin: 0; color: #241d15; font-size: clamp(24px, 3vw, 32px); line-height: 1.25; font-weight: 800; }
.admin-page--ar .pp-subtitle, .admin-page--ar .pp-sub { max-width: 760px; margin: 8px 0 0; color: #70685f; font-size: 14px; line-height: 1.8; }
.admin-page--ar .pp-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.admin-page--ar .pp-btn { min-height: 40px; border-radius: 11px; font-weight: 700; transition: transform .16s ease, box-shadow .16s ease, background .16s ease; }
.admin-page--ar .pp-btn--primary, .admin-page--ar .pp-btn-primary { box-shadow: 0 5px 12px rgba(130, 92, 36, .16); }
.admin-page--ar .pp-btn:hover:not(:disabled) { transform: translateY(-1px); }
.admin-page--ar .pp-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 0 0 18px; }
.admin-page--ar .pp-stat { position: relative; overflow: hidden; min-width: 0; padding: 16px 18px; border: 1px solid #eee6dd; border-radius: 16px; background: #fff; box-shadow: 0 5px 16px rgba(48, 35, 18, .035); }
.admin-page--ar .pp-stat::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 0; width: 3px; background: #c69a53; opacity: .75; }
.admin-page--ar .pp-stat__label { color: #746b61; font-size: 12px; line-height: 1.6; font-weight: 650; }
.admin-page--ar .pp-stat__value { margin-top: 7px; color: #29231c; font-size: 24px; line-height: 1.15; font-weight: 800; overflow-wrap: anywhere; }
.admin-page--ar .pp-panel { overflow: hidden; border: 1px solid #ebe4dc; border-radius: 18px; background: #fff; box-shadow: 0 7px 22px rgba(48, 35, 18, .04); }
.admin-page--ar .pp-toolbar { gap: 12px; padding: 16px 18px; border-bottom: 1px solid #f0ebe5; }
.admin-page--ar .pp-input { min-height: 42px; border-radius: 11px; border-color: #e4ddd5; background: #fff; color: #292524; }
.admin-page--ar .pp-input:focus { border-color: #b58a4d; box-shadow: 0 0 0 3px rgba(181, 138, 77, .13); outline: none; }
.admin-page--ar .pp-table-wrap { overflow-x: auto; }
.admin-page--ar .comp-table, .admin-page--ar .branch-table, .admin-page--ar .user-table, .admin-page--ar .role-matrix-table, .admin-page--ar .sec-table { min-width: 680px; }
.admin-page--ar .comp-table th, .admin-page--ar .branch-table th, .admin-page--ar .user-table th, .admin-page--ar .role-matrix-table th, .admin-page--ar .sec-table th {
  text-align: right; padding: 13px 16px; background: #f8f5f0; color: #655a4d; border-bottom: 1px solid #e9e1d7;
  font-size: 12px; font-weight: 750; letter-spacing: 0; text-transform: none; white-space: nowrap;
}
.admin-page--ar .comp-table td, .admin-page--ar .branch-table td, .admin-page--ar .user-table td, .admin-page--ar .role-matrix-table td, .admin-page--ar .sec-table td {
  text-align: right; padding: 13px 16px; color: #3d3832; border-bottom: 1px solid #f0ece7; vertical-align: middle;
}
.admin-page--ar .comp-table tbody tr:hover, .admin-page--ar .branch-table tbody tr:hover, .admin-page--ar .user-table tbody tr:hover, .admin-page--ar .role-matrix-table tbody tr:hover, .admin-page--ar .sec-table tbody tr:hover { background: #fdfbf8; }
.admin-page--ar .pp-empty { padding: 36px 20px; color: #746b61; text-align: center; line-height: 1.8; }
.admin-page--ar .pp-modal { border: 1px solid #eee5da; border-radius: 18px; box-shadow: 0 24px 70px rgba(31, 24, 16, .22); }
.admin-page--ar .pp-modal__head { border-bottom: 1px solid #f0ebe5; }
.admin-page--ar .pp-modal__foot { border-top: 1px solid #f0ebe5; }
.admin-page--ar .pp-modal__title { color: #29231c; font-weight: 800; }
.admin-page--ar .pp-field label { color: #51483e; font-size: 13px; font-weight: 700; }
.admin-page--ar .pp-foot { border-top: 1px solid #f0ebe5; }
.admin-page--ar bdi, .admin-page--ar .ops-mono { unicode-bidi: isolate; }
.admin-page--ar .admin-empty { display: grid; justify-items: center; gap: 7px; padding: 42px 20px; color: #71685f; text-align: center; }
.admin-page--ar .admin-empty strong { color: #332b22; font-size: 16px; }
.admin-page--ar .admin-empty span { max-width: 520px; line-height: 1.8; }
.admin-page--ar .admin-empty__icon { display: grid; place-items: center; width: 46px; height: 46px; margin-bottom: 4px; border-radius: 15px; background: #f8f1e5; color: #805f2f; font-size: 20px; }
.admin-page--ar .sec-tabs { display: flex; gap: 8px; margin: 0 0 16px; padding: 6px; border: 1px solid #ebe4dc; border-radius: 14px; background: #f8f5f0; }
.admin-page--ar .sec-tab { flex: 1; padding: 11px 16px; border: 1px solid transparent; border-radius: 10px; background: transparent; color: #71685f; font: inherit; font-size: 13px; font-weight: 750; cursor: pointer; transition: .16s ease; }
.admin-page--ar .sec-tab[aria-selected='true'] { border-color: #ead9bc; background: #fff; color: #77582b; box-shadow: 0 3px 9px rgba(48, 35, 18, .06); }
.admin-page--ar .sec-filter { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); align-items: end; gap: 14px; margin-bottom: 16px; padding: 18px; }
.admin-page--ar .sec-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.admin-page--ar .sec-table td { color: #3d3832; }
.admin-page--ar .sec-table .sec-primary { color: #29231c; font-weight: 700; }
.admin-page--ar .sec-module-badge { padding: 5px 9px; border-radius: 999px; background: #f8f1e5; color: #77582b; font-size: 11px; font-weight: 700; }
.admin-page--ar .sec-table .sec-code { color: #806033; font-family: ui-monospace, monospace; }
.admin-page--ar .sec-current { display: inline-flex; padding: 5px 10px; border: 1px solid #c8e8d6; border-radius: 999px; background: #effaf3; color: #207044; font-size: 11px; font-weight: 750; white-space: nowrap; }
.admin-page--ar .pp-btn-danger { min-height: 34px; border: 1px solid #edc6c1; border-radius: 9px; background: #fff6f5; color: #a63f35; font-weight: 700; }
.admin-page--ar .role-nav-btn { text-align: right; border-radius: 11px; }
.admin-page--ar .role-matrix-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.admin-page--ar .role-matrix-table th { text-align: center; }
.admin-page--ar .role-matrix-table th.col-module, .admin-page--ar .role-matrix-table td.col-module { text-align: right; }
.admin-page--ar .role-matrix-table td:not(.col-module) { text-align: center; }
@media (max-width: 900px) {
  .admin-page--ar .pp-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .admin-page--ar .pp-header { align-items: flex-start; flex-direction: column; padding: 20px; }
  .admin-page--ar .roles-layout { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .admin-page--ar .pp-stats { grid-template-columns: 1fr 1fr; gap: 8px; }
  .admin-page--ar .pp-stat { padding: 12px; }
  .admin-page--ar .pp-stat__value { font-size: 21px; }
  .admin-page--ar .pp-toolbar { align-items: stretch; flex-direction: column; }
  .admin-page--ar .sec-tabs { flex-direction: column; }
}
`;
