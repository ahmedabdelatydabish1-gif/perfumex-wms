import { DatePreset, DateRange } from './date.models';
import { Lang } from '../../core/i18n/translations';

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_ARABIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DECIMAL_SEPARATOR = '٫';
const ARABIC_THOUSANDS_SEPARATOR = '٬';

export interface NumberFormatOptions {
  precision: number;
  grouping: boolean;
  /** Arabic-Indic digits and Arabic separators. */
  arabic: boolean;
}

/** Turns Arabic-Indic and Eastern Arabic digits into Latin digits and drops thousands separators. */
export function normalizeNumberText(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(EASTERN_ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/[\s,٬]/g, '');
}

/** Parses typed text. Returns null when the text is empty and NaN when it is not a number. */
export function parseNumber(text: string): number | null {
  const normalized = normalizeNumberText(text.trim());
  if (normalized === '') return null;
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(normalized)) return Number.NaN;
  return Number(normalized);
}

/** How many digits follow the decimal point in typed text. */
export function decimalPlaces(text: string): number {
  const normalized = normalizeNumberText(text.trim());
  const dot = normalized.indexOf('.');
  return dot < 0 ? 0 : normalized.length - dot - 1;
}

export function roundTo(value: number, precision: number): number {
  return Number(value.toFixed(precision));
}

/** Formats a number with fixed precision, optional thousands separators and optional Arabic digits. */
export function formatNumber(value: number, options: NumberFormatOptions): string {
  const fixed = value.toFixed(options.precision);
  const negative = fixed.startsWith('-');
  const parts = (negative ? fixed.slice(1) : fixed).split('.');
  const whole = parts[0] ?? '';
  const fraction = parts[1];
  const grouped = options.grouping ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : whole;
  const body = fraction === undefined ? grouped : `${grouped}.${fraction}`;
  const text = negative ? `-${body}` : body;
  return options.arabic ? toArabicText(text) : text;
}

function toArabicText(text: string): string {
  return text
    .replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d)
    .replace(/,/g, ARABIC_THOUSANDS_SEPARATOR)
    .replace(/\./g, ARABIC_DECIMAL_SEPARATOR);
}

export function localeFor(lang: Lang): string {
  return lang === 'ar' ? 'ar-EG' : 'en-GB';
}

/** A date as yyyy-mm-dd in local time. */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The dates a quick-range preset covers, counted from today. */
export function presetRange(preset: DatePreset, today: Date = new Date()): DateRange {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  switch (preset) {
    case 'today':
      return { from: toIsoDate(today), to: toIsoDate(today) };
    case 'last7':
      return { from: toIsoDate(new Date(year, month, day - 6)), to: toIsoDate(today) };
    case 'thisMonth':
      return { from: toIsoDate(new Date(year, month, 1)), to: toIsoDate(today) };
  }
}

/** Shows a yyyy-mm-dd date in the UI language, for example "17 Nov 2026". */
export function formatIsoDate(iso: string, lang: Lang): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(localeFor(lang), { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1),
  );
}
