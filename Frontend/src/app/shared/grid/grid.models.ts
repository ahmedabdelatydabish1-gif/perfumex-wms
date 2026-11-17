export type SortDirection = 'asc' | 'desc';

export interface GridSort {
  key: string;
  dir: SortDirection;
}

/** What the server is asked for: one page, sorted and filtered. Nothing is loaded beyond the page. */
export interface GridQuery {
  page: number;
  pageSize: number;
  sort: GridSort | null;
  filters: Record<string, string>;
}

export interface GridPage<T> {
  items: T[];
  total: number;
}

export interface GridColumn<T> {
  key: string;
  /** Translation key of the column heading. */
  labelKey: string;
  sortable?: boolean;
  filterable?: boolean;
  align?: 'start' | 'end';
  value: (row: T) => string;
}

export interface GridAction<T> {
  key: string;
  /** Translation key of the button. */
  labelKey: string;
  /** The button shows only when the user holds this permission. */
  permission?: string;
  run: (row: T) => void;
}

export const PAGE_SIZES: readonly number[] = [20, 50, 100];
