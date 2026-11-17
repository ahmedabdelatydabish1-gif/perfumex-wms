import { NAV_ITEMS, visibleNavItems } from './navigation';

describe('visibleNavItems', () => {
  it('shows only the items whose permission the user holds', () => {
    expect(visibleNavItems(NAV_ITEMS, ['Branch.View']).map((item) => item.id)).toEqual(['branches']);
  });

  it('shows nothing to a user with no permissions', () => {
    expect(visibleNavItems(NAV_ITEMS, [])).toEqual([]);
  });
});
