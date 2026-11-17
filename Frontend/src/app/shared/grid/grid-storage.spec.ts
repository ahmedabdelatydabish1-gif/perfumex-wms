import { GridStorage } from './grid-storage';

describe('GridStorage', () => {
  beforeEach(() => localStorage.clear());

  it('keeps saved filters per grid and removes them by name', () => {
    const store = new GridStorage('warehouses');
    store.saveFilter('Active', { code: 'WH' });
    expect(new GridStorage('warehouses').savedFilters()).toEqual([{ name: 'Active', filters: { code: 'WH' } }]);
    expect(new GridStorage('products').savedFilters()).toEqual([]);
    store.removeFilter('Active');
    expect(store.savedFilters()).toEqual([]);
  });

  it('remembers the visible columns for each grid', () => {
    const store = new GridStorage('warehouses');
    expect(store.columns(['code', 'name'])).toEqual(['code', 'name']);
    store.saveColumns(['name']);
    expect(store.columns(['code', 'name'])).toEqual(['name']);
  });
});
