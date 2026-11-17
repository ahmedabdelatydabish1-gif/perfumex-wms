import { DestroyRef, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { LookupItem, LookupSearch } from './lookup.models';
import { LookupService } from './lookup.service';

type Query = Omit<LookupSearch, 'page'>;

/**
 * Paged list behind the searchable controls. A new search cancels the request in flight, so a slow
 * response for an old search never overwrites the results of the current one.
 */
export class LookupListController {
  readonly items = signal<LookupItem[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly hasMore = signal(false);
  private page = 0;
  private sub: Subscription | null = null;

  constructor(
    private readonly lookups: LookupService,
    private readonly lookupName: () => string,
    destroyRef: DestroyRef,
  ) {
    destroyRef.onDestroy(() => this.sub?.unsubscribe());
  }

  /** Replaces the list with the first page of a new search. */
  restart(query: Query, onLoaded?: (items: LookupItem[]) => void): void {
    this.fetch(1, query, false, onLoaded);
  }

  /** Appends the next page, used when the user scrolls to the end of the list. */
  more(query: Query): void {
    if (this.hasMore() && !this.loading()) {
      this.fetch(this.page + 1, query, true);
    }
  }

  /** Empties the list and cancels any request in flight. */
  clear(): void {
    this.sub?.unsubscribe();
    this.sub = null;
    this.page = 0;
    this.items.set([]);
    this.hasMore.set(false);
    this.loading.set(false);
    this.failed.set(false);
  }

  private fetch(page: number, query: Query, append: boolean, onLoaded?: (items: LookupItem[]) => void): void {
    this.sub?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);
    this.sub = this.lookups.search(this.lookupName(), { ...query, page }).subscribe({
      next: (result) => {
        this.page = page;
        this.items.set(append ? [...this.items(), ...result.items] : result.items);
        this.hasMore.set(result.hasMore);
        this.loading.set(false);
        onLoaded?.(result.items);
      },
      error: () => {
        this.loading.set(false);
        this.hasMore.set(false);
        this.failed.set(true);
      },
    });
  }
}
