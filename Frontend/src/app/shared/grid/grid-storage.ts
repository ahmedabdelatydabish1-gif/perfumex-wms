export interface SavedFilter {
  name: string;
  filters: Record<string, string>;
}

/** Saved filters and the visible columns for one grid, kept in this browser. */
export class GridStorage {
  constructor(private readonly gridId: string) {}

  savedFilters(): SavedFilter[] {
    return this.read<SavedFilter[]>(this.filtersKey(), []);
  }

  saveFilter(name: string, filters: Record<string, string>): SavedFilter[] {
    const next = [...this.savedFilters().filter((saved) => saved.name !== name), { name, filters }];
    this.write(this.filtersKey(), next);
    return next;
  }

  removeFilter(name: string): SavedFilter[] {
    const next = this.savedFilters().filter((saved) => saved.name !== name);
    this.write(this.filtersKey(), next);
    return next;
  }

  columns(defaults: string[]): string[] {
    return this.read<string[]>(`perfumex.grid.${this.gridId}.columns`, defaults);
  }

  saveColumns(keys: string[]): void {
    this.write(`perfumex.grid.${this.gridId}.columns`, keys);
  }

  private filtersKey(): string {
    return `perfumex.grid.${this.gridId}.filters`;
  }

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private write(key: string, value: unknown): void {
    localStorage.setItem(key, JSON.stringify(value));
  }
}
