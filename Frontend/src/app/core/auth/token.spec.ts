import { decodeClaims, permissionsFromClaims, userNameFromClaims } from './token';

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
