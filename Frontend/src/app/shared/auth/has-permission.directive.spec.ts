import { hasAnyPermission } from './has-permission.directive';

describe('hasAnyPermission', () => {
  it('allows when the granted list holds the permission', () => {
    expect(hasAnyPermission(['Company.View'], 'Company.View')).toBeTrue();
  });

  it('denies when the permission is missing', () => {
    expect(hasAnyPermission(['Company.View'], 'Company.Create')).toBeFalse();
  });

  it('allows when any of several required permissions is held', () => {
    expect(hasAnyPermission(['Branch.View'], ['Company.Edit', 'Branch.View'])).toBeTrue();
  });
});
