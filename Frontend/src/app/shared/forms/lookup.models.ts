/** One lookup record as the API returns it. `name` is already picked for the UI language. */
export interface LookupItem {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  nameEn: string | null;
  secondaryText: string | null;
  isActive: boolean;
  meta: Record<string, unknown>;
}

/** The lookup response: one page of items. */
export interface LookupPage {
  items: LookupItem[];
  total: number;
  hasMore: boolean;
}

export interface LookupSearch {
  search?: string;
  page?: number;
  pageSize?: number;
  parentId?: string | null;
  context?: string | null;
}

/** The barcode of an item, lower-cased, or an empty string. Scanners type it straight into search. */
export function barcodeOf(item: LookupItem): string {
  const value = item.meta['barcode'];
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}
