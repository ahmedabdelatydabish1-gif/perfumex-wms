import { grants } from '../auth/token';

export interface NavItem {
  id: string;
  labelKey: string;
  icon: string;
  route: string;
  section?: string;
  /** Permission needed to see this item. Items without one are always visible. */
  permission?: string;
  children?: NavItem[];
}

export const NAV_ITEMS: NavItem[] = [
  // --- Master Catalog ---
  { id: 'items', section: 'nav.sections.masterData', labelKey: 'nav.items', icon: 'category', route: '/master-data/items', permission: 'Item.View' },
  { id: 'categories', section: 'nav.sections.masterData', labelKey: 'nav.categories', icon: 'account_tree', route: '/master-data/categories', permission: 'Category.View' },
  { id: 'brands', section: 'nav.sections.masterData', labelKey: 'nav.brands', icon: 'loyalty', route: '/master-data/brands', permission: 'Brand.View' },
  { id: 'suppliers', section: 'nav.sections.masterData', labelKey: 'nav.suppliers', icon: 'storefront', route: '/master-data/suppliers', permission: 'Supplier.View' },
  { id: 'customers', section: 'nav.sections.masterData', labelKey: 'nav.customers', icon: 'groups', route: '/master-data/customers', permission: 'Customer.View' },
  { id: 'warehouses', section: 'nav.sections.masterData', labelKey: 'nav.warehouses', icon: 'warehouse', route: '/master-data/warehouses', permission: 'Warehouse.View' },
  { id: 'locations', section: 'nav.sections.masterData', labelKey: 'nav.locations', icon: 'grid_view', route: '/master-data/locations', permission: 'Location.View' },
  { id: 'barcodes', section: 'nav.sections.masterData', labelKey: 'nav.barcodes', icon: 'qr_code_2', route: '/master-data/barcodes', permission: 'Barcode.View' },
  { id: 'gift-sets', section: 'nav.sections.masterData', labelKey: 'nav.giftSets', icon: 'redeem', route: '/master-data/gift-sets', permission: 'GiftSet.View' },
  { id: 'product-conditions', section: 'nav.sections.masterData', labelKey: 'nav.productConditions', icon: 'fact_check', route: '/master-data/product-conditions', permission: 'ProductCondition.View' },
  { id: 'item-safety', section: 'nav.sections.masterData', labelKey: 'nav.item-safety', icon: 'local_fire_department', route: '/item-safety', permission: 'Item.View' },
  { id: 'uoms', section: 'nav.sections.masterData', labelKey: 'nav.uoms', icon: 'straighten', route: '/master-data/uoms', permission: 'Item.View' },
  { id: 'manufacturers', section: 'nav.sections.masterData', labelKey: 'nav.manufacturers', icon: 'factory', route: '/master-data/manufacturers', permission: 'Item.View' },

  // --- Inbound & Receiving ---
  { id: 'asn', section: 'nav.sections.inbound', labelKey: 'nav.asn', icon: 'local_shipping', route: '/inbound/asn', permission: 'Receiving.View' },
  { id: 'appointments', section: 'nav.sections.inbound', labelKey: 'nav.appointments', icon: 'calendar_month', route: '/inbound/appointments', permission: 'Receiving.View' },
  { id: 'receiving', section: 'nav.sections.inbound', labelKey: 'nav.receiving', icon: 'move_to_inbox', route: '/inbound/receiving', permission: 'Receiving.View' },
  { id: 'scan', section: 'nav.sections.inbound', labelKey: 'nav.scan', icon: 'qr_code_scanner', route: '/inbound/scan', permission: 'Item.View' },
  { id: 'grn', section: 'nav.sections.inbound', labelKey: 'nav.grn', icon: 'assignment_turned_in', route: '/inbound/grn', permission: 'Receiving.View' },
  { id: 'cross-dock', section: 'nav.sections.inbound', labelKey: 'nav.crossDock', icon: 'forklift', route: '/inbound/cross-dock', permission: 'Receiving.View' },
  { id: 'supplier-returns', section: 'nav.sections.inbound', labelKey: 'nav.supplierReturns', icon: 'assignment_return', route: '/inbound/returns', permission: 'Receiving.View' },

  // --- Inventory & Stock ---
  { id: 'inventory', section: 'nav.sections.inventory', labelKey: 'nav.inventory', icon: 'inventory_2', route: '/inventory', permission: 'Inventory.View' },
  { id: 'inventory-ledger', section: 'nav.sections.inventory', labelKey: 'nav.stockLedger', icon: 'receipt_long', route: '/inventory/ledger', permission: 'Inventory.View' },
  { id: 'batches', section: 'nav.sections.inventory', labelKey: 'nav.batches', icon: 'layers', route: '/inventory/batches', permission: 'Inventory.View' },
  { id: 'serials', section: 'nav.sections.inventory', labelKey: 'nav.serials', icon: 'tag', route: '/inventory/serials', permission: 'Inventory.View' },
  { id: 'quarantine', section: 'nav.sections.inventory', labelKey: 'nav.quarantine', icon: 'warning_amber', route: '/inventory/quarantine', permission: 'Inventory.View' },
  { id: 'recalls', section: 'nav.sections.inventory', labelKey: 'nav.recalls', icon: 'report_problem', route: '/inventory/recalls', permission: 'Recall.View' },
  { id: 'damage-writeoff', section: 'nav.sections.inventory', labelKey: 'nav.damageAndLoss', icon: 'delete_sweep', route: '/returns-management', permission: 'Inventory.View' },
  { id: 'replenishment', section: 'nav.sections.inventory', labelKey: 'nav.replenishment', icon: 'sync_alt', route: '/inventory/replenishment', permission: 'Inventory.View' },
  { id: 'counting', section: 'nav.sections.inventory', labelKey: 'nav.counting', icon: 'fact_check', route: '/inventory/counting', permission: 'Inventory.View' },

  // --- Quality & Inspection ---
  { id: 'inspections', section: 'nav.sections.quality', labelKey: 'nav.inspections', icon: 'verified', route: '/quality/inspections', permission: 'QC.View' },
  { id: 'qc-templates', section: 'nav.sections.quality', labelKey: 'nav.qcTemplates', icon: 'checklist', route: '/quality/templates', permission: 'QC.View' },
  { id: 'ncrs', section: 'nav.sections.quality', labelKey: 'nav.ncrs', icon: 'report_problem', route: '/quality/ncrs', permission: 'QC.View' },
  { id: 'authenticity', section: 'nav.sections.quality', labelKey: 'nav.authenticity', icon: 'gavel', route: '/quality/authenticity', permission: 'QC.View' },

  // --- Warehouse Operations ---
  { id: 'my-tasks', section: 'nav.sections.tasks', labelKey: 'nav.myTasks', icon: 'task_alt', route: '/tasks/my-tasks', permission: 'Putaway.View' },
  { id: 'supervisor-queue', section: 'nav.sections.tasks', labelKey: 'nav.supervisorQueue', icon: 'rule', route: '/tasks/supervisor-queue', permission: 'Putaway.View' },
  { id: 'putaway', section: 'nav.sections.tasks', labelKey: 'nav.putaway', icon: 'drive_file_move', route: '/tasks/putaway', permission: 'Putaway.View' },
  { id: 'relocation', section: 'nav.sections.tasks', labelKey: 'nav.relocation', icon: 'swap_horiz', route: '/tasks/relocation', permission: 'Putaway.View' },
  { id: 'transfers', section: 'nav.sections.tasks', labelKey: 'nav.transfers', icon: 'compare_arrows', route: '/tasks/transfers', permission: 'Transfer.View' },

  // --- Outbound & Fulfillment ---
  { id: 'sales-orders', section: 'nav.sections.outbound', labelKey: 'nav.salesOrders', icon: 'shopping_cart', route: '/sales-orders', permission: 'SalesOrder.View' },
  { id: 'reservation', section: 'nav.sections.outbound', labelKey: 'nav.reservation', icon: 'lock_clock', route: '/outbound/reservation', permission: 'SalesOrder.View' },
  { id: 'waves', section: 'nav.sections.outbound', labelKey: 'nav.waves', icon: 'waves', route: '/outbound/waves', permission: 'Picking.View' },
  { id: 'picking', section: 'nav.sections.outbound', labelKey: 'nav.picking', icon: 'pan_tool_alt', route: '/outbound/picking', permission: 'Picking.View' },
  { id: 'packing', section: 'nav.sections.outbound', labelKey: 'nav.packing', icon: 'inventory', route: '/outbound/packing', permission: 'Packing.View' },
  { id: 'kitting', section: 'nav.sections.outbound', labelKey: 'nav.kitting', icon: 'handyman', route: '/outbound/kitting', permission: 'Packing.View' },
  { id: 'dispatch', section: 'nav.sections.outbound', labelKey: 'nav.dispatch', icon: 'send', route: '/outbound/dispatch', permission: 'Shipping.View' },

  // --- Perfume Laboratory ---

  // --- AI (docs/AI_HOOKUP.md CP-7) ---
  { id: 'ai-control-tower', section: 'nav.sections.ai', labelKey: 'nav.aiControlTower', icon: 'hub', route: '/ai/control-tower', permission: 'Ai.Cards.View' },
  { id: 'ai-vision', section: 'nav.sections.ai', labelKey: 'nav.aiVision', icon: 'videocam', route: '/ai/vision', permission: 'Vision.Events.View' },
  { id: 'ai-policy', section: 'nav.sections.ai', labelKey: 'nav.aiPolicy', icon: 'policy', route: '/ai/policy', permission: 'Ai.Cards.View' },
  { id: 'ai-plans', section: 'nav.sections.ai', labelKey: 'nav.aiPlans', icon: 'view_in_ar', route: '/ai/plans', permission: 'Ai.Plans.Run' },
  { id: 'demo-tour', section: 'nav.sections.ai', labelKey: 'nav.demoTour', icon: 'tour', route: '/ai/demo-tour', permission: 'Ai.Cards.View' },

  // --- Reports & Analytics ---
  { id: 'reports', section: 'nav.sections.reports', labelKey: 'nav.reports', icon: 'assessment', route: '/reports', permission: 'Report.View' },
  { id: 'kpi-dashboard', section: 'nav.sections.reports', labelKey: 'nav.kpiDashboard', icon: 'dashboard', route: '/reports/kpi-dashboard', permission: 'Report.View' },

  // --- Organization & Access ---
  { id: 'companies', section: 'nav.sections.organization', labelKey: 'nav.companies', icon: 'apartment', route: '/organization/companies', permission: 'Company.View' },
  { id: 'branches', section: 'nav.sections.organization', labelKey: 'nav.branches', icon: 'store', route: '/organization/branches', permission: 'Branch.View' },
  { id: 'users', section: 'nav.sections.organization', labelKey: 'nav.users', icon: 'group', route: '/administration/users', permission: 'User.View' },
  { id: 'roles', section: 'nav.sections.organization', labelKey: 'nav.roles', icon: 'admin_panel_settings', route: '/administration/roles', permission: 'Role.View' },
  { id: 'security', section: 'nav.sections.organization', labelKey: 'nav.security', icon: 'shield', route: '/administration/security', permission: 'Audit.View' },

  // --- Platform & Tools ---
  { id: 'documents', section: 'nav.sections.platform', labelKey: 'nav.documents', icon: 'folder_shared', route: '/documents', permission: 'Company.View' },
  { id: 'import-export', section: 'nav.sections.platform', labelKey: 'nav.importExport', icon: 'upload_file', route: '/import-export/center', permission: 'Item.View' },
  { id: 'settings', section: 'nav.sections.platform', labelKey: 'nav.settings', icon: 'settings', route: '/platform/settings', permission: 'Company.View' },
  { id: 'sequences', section: 'nav.sections.platform', labelKey: 'nav.sequences', icon: 'pin', route: '/platform/sequences', permission: 'Company.View' },
  { id: 'health', section: 'nav.sections.platform', labelKey: 'nav.systemHealth', icon: 'monitor_heart', route: '/platform/health', permission: 'Company.View' },
  { id: 'integrations', section: 'nav.sections.platform', labelKey: 'nav.integrations', icon: 'hub', route: '/integrations', permission: 'Company.View' },
  { id: 'erp', section: 'nav.sections.platform', labelKey: 'nav.erp', icon: 'sync_alt', route: '/erp', permission: 'Integration.View' },
  { id: 'compliance-records', section: 'nav.sections.platform', labelKey: 'nav.compliance-records', icon: 'health_and_safety', route: '/compliance-records', permission: 'Safety.View' },
  { id: 'report-schedules', section: 'nav.sections.reports', labelKey: 'nav.report-schedules', icon: 'schedule_send', route: '/report-schedules', permission: 'Report.View' },
  { id: 'shipping-documents', section: 'nav.sections.outbound', labelKey: 'nav.shipping-documents', icon: 'description', route: '/shipping-documents', permission: 'Shipments.View' },
  { id: 'delivery-proof', section: 'nav.sections.outbound', labelKey: 'nav.delivery-proof', icon: 'task_alt', route: '/delivery-proof', permission: 'Dispatch.Edit' },
];

/** Keeps the items the user may see, including children, and drops parents left with no visible children. */
export function visibleNavItems(items: readonly NavItem[], permissions: readonly string[], roles: readonly string[] = []): NavItem[] {
  return items.flatMap((item) => {
    if (item.permission && !grants(permissions, roles, item.permission)) {
      return [];
    }
    const children = item.children ? visibleNavItems(item.children, permissions, roles) : undefined;
    if (item.children && children?.length === 0) {
      return [];
    }
    return [{ ...item, children }];
  });
}
