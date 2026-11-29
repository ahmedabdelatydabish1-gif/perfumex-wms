import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Lang } from '../../core/i18n/translations';
import { translateText } from '../../core/i18n/translate.pipe';

/** What a scan turned out to be (backend `ScanKinds`). */
export type ScanKind = 'GS1' | 'SSCC' | 'GTIN' | 'Other';

export interface Gs1Element {
  ai: string;
  name: string;
  value: string;
}

export interface Gs1Error {
  /** Translation key, for example `scan.checkDigit`. */
  code: string;
  ai?: string | null;
}

export interface ScanRead {
  kind: ScanKind;
  isValid: boolean;
  symbology?: string | null;
  gtin?: string | null;
  batch?: string | null;
  /** yyyy-MM-dd */
  expiry?: string | null;
  bestBefore?: string | null;
  productionDate?: string | null;
  serial?: string | null;
  sscc?: string | null;
  quantity?: number | null;
  elements: Gs1Element[];
  errors: Gs1Error[];
}

export interface ScanItem {
  entityType: string;
  entityId: string;
  sku: string;
  name: string;
  brand?: string | null;
  size?: string | null;
  status: string;
}

export interface ScanParseResult {
  scan: ScanRead;
  /** Null when no item has this GTIN or code. */
  item: ScanItem | null;
}

/**
 * Reads a scan on the backend (`POST /api/v1/barcodes/parse`, tasks20 T110 to T112): GS1 DataMatrix or GS1-128
 * (GTIN, batch, expiry, serial, count), SSCC, EAN-13 or GTIN-14, with check digits and dates checked there,
 * and the item the GTIN names. One parser for every screen.
 */
@Injectable({ providedIn: 'root' })
export class ScanParseService {
  private readonly http = inject(HttpClient);

  parse(value: string): Observable<ScanParseResult> {
    return this.http.post<ScanParseResult>(`${environment.apiBaseUrl}/barcodes/parse`, { value });
  }
}

/** The reasons a scan was refused, in the user's language, for example "check digit wrong (AI 01)". */
export function scanErrorText(lang: Lang, errors: Gs1Error[]): string {
  return errors
    .map((e) => (e.ai ? `${translateText(lang, e.code)} (AI ${e.ai})` : translateText(lang, e.code)))
    .join(', ');
}

/** True when the value is a GS1 or EAN code that the backend should read (a plain SKU is not). */
export function isReadable(result: ScanParseResult): boolean {
  return result.scan.kind !== 'Other';
}
