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
  { id: 'inventory', labelKey: 'nav.inventory', icon: 'inventory_2', route: '/inventory', permission: 'inventory.read' },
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
