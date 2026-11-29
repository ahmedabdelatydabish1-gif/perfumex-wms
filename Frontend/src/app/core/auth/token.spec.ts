import { decodeClaims, grants, permissionsFromClaims, userNameFromClaims } from './token';

function tokenWith(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
}

describe('token claims', () => {
  it('reads one permission claim as a list', () => {
    expect(permissionsFromClaims(decodeClaims(tokenWith({ permission: 'Company.View' })))).toEqual(['Company.View']);
  });

  it('reads several permission claims', () => {
    expect(permissionsFromClaims(decodeClaims(tokenWith({ permission: ['Company.View', 'Branch.View'] })))).toEqual(['Company.View', 'Branch.View']);
  });

  it('returns no permissions for a malformed token', () => {
    expect(permissionsFromClaims(decodeClaims('not-a-token'))).toEqual([]);
  });

  it('takes the user name from the first name claim present', () => {
    expect(userNameFromClaims(decodeClaims(tokenWith({ unique_name: 'ahmed' })))).toBe('ahmed');
  });
});

describe('grants', () => {
  it('lets admin roles through without permission claims', () => {
    expect(grants([], ['SYSTEM_ADMIN'], 'Item.Delete')).toBeTrue();
    expect(grants([], ['COMPANY_ADMIN'], 'Role.Edit')).toBeTrue();
  });

  it('matches an exact permission code', () => {
    expect(grants(['Item.View'], ['PICKER'], 'Item.View')).toBeTrue();
    expect(grants(['Item.View'], ['PICKER'], 'Item.Edit')).toBeFalse();
  });

  it('treats Module.* as every operation of that module only', () => {
    expect(grants(['Item.*'], ['WAREHOUSE_MANAGER'], 'Item.Delete')).toBeTrue();
    expect(grants(['Item.*'], ['WAREHOUSE_MANAGER'], 'Batch.View')).toBeFalse();
  });

  it('refuses a user with no permissions and no admin role', () => {
    expect(grants([], ['PICKER'], 'Item.View')).toBeFalse();
  });

  it('lets a Module.* grant cover modules under it, but not a sibling module', () => {
    expect(grants(['Inbound.*'], [], 'Inbound.GRN.View')).toBeTrue();
    expect(grants(['Ai.Cards.*'], [], 'Ai.Cards.Decide')).toBeTrue();
    expect(grants(['Ai.Cards.*'], [], 'Ai.Policy.Manage')).toBeFalse();
    expect(grants(['Ai.Cards.View'], [], 'Ai.Policy.View')).toBeFalse();
  });
});
