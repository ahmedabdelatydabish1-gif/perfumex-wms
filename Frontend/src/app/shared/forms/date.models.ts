export type DatePreset = 'today' | 'last7' | 'thisMonth';

/** A date range; each end is yyyy-mm-dd or null when not chosen. */
export interface DateRange {
  from: string | null;
  to: string | null;
}
