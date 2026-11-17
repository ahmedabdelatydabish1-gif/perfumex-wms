export interface NavItem {
  id: string;
  labelKey: string;
  icon: string;
  route: string;
  /** Permission needed to see this item. Items without one are always visible. */
  permission?: string;
  children?: NavItem[];
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'inventory', labelKey: 'nav.inventory', icon: 'inventory_2', route: '/inventory', permission: 'Inventory.View' },
  { id: 'customers', labelKey: 'nav.customers', icon: 'groups', route: '/master-data/customers', permission: 'Customer.View' },
  { id: 'gift-sets', labelKey: 'nav.giftSets', icon: 'redeem', route: '/master-data/gift-sets', permission: 'GiftSet.View' },
  { id: 'product-conditions', labelKey: 'nav.productConditions', icon: 'fact_check', route: '/master-data/product-conditions', permission: 'ProductCondition.View' },
  { id: 'items', labelKey: 'nav.items', icon: 'inventory_2', route: '/master-data/items', permission: 'Item.View' },
  { id: "categories", labelKey: "nav.categories", icon: "account_tree", route: "/master-data/categories", permission: "Category.View" },
  { id: "brands", labelKey: "nav.brands", icon: "loyalty", route: "/master-data/brands", permission: "Brand.View" },
  { id: 'manufacturers', labelKey: 'nav.manufacturers', icon: 'factory', route: '/master-data/manufacturers', permission: 'Item.View' },
  { id: 'uoms', labelKey: 'nav.uoms', icon: 'straighten', route: '/master-data/uoms', permission: 'Item.View' },
  { id: 'companies', labelKey: 'nav.companies', icon: 'apartment', route: '/organization/companies', permission: 'Company.View' },
  { id: 'branches', labelKey: 'nav.branches', icon: 'store', route: '/organization/branches', permission: 'Branch.View' },
  { id: 'users', labelKey: 'nav.users', icon: 'group', route: '/administration/users', permission: 'User.View' },
  { id: 'roles', labelKey: 'nav.roles', icon: 'admin_panel_settings', route: '/administration/roles', permission: 'Role.View' },
  { id: 'security', labelKey: 'nav.security', icon: 'shield', route: '/administration/security', permission: 'Audit.View' },
];

/** Keeps the items the user may see, including children, and drops parents left with no visible children. */
export function visibleNavItems(items: readonly NavItem[], permissions: readonly string[]): NavItem[] {
  return items.flatMap((item) => {
    if (item.permission && !permissions.includes(item.permission)) {
      return [];
    }
    const children = item.children ? visibleNavItems(item.children, permissions) : undefined;
    if (item.children && children?.length === 0) {
      return [];
    }
    return [{ ...item, children }];
  });
}
