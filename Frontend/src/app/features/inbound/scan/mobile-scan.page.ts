import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { CameraScannerComponent } from '../../../shared/forms/camera-scanner.component';
import { ScanParseResult, ScanParseService, scanErrorText } from '../../../shared/scanning/scan-parse.service';

interface ScanRow {
  value: string;
  at: Date;
  result: ScanParseResult | null;
  /** Set when the backend could not be reached or refused the call. */
  failed: boolean;
}

/**
 * Phone scanning screen (tasks20 T113, F02): the phone camera reads the code (BarcodeDetector: GS1 DataMatrix, EAN, GS1-128,
 * QR); a field takes a keyboard scanner or typed code when the camera is not available. The backend reads the code
 * (`POST /api/v1/barcodes/parse`) and names the item, batch, expiry, serial or SSCC. It only reads: nothing is posted.
 */
@Component({
  selector: 'app-mobile-scan-page',
  imports: [TranslatePipe, CameraScannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ms">
      <header class="ms__head">
        <h1>{{ 'scan.page.title' | t }}</h1>
        <p>{{ 'scan.page.hint' | t }}</p>
      </header>

      <div class="ms__capture">
        <app-camera-scanner (scanned)="read($event)" />
        <form class="ms__manual" (submit)="$event.preventDefault(); readTyped()">
          <label for="ms-code">{{ 'scan.page.manual' | t }}</label>
          <div class="ms__row">
            <input
              #code
              id="ms-code"
              type="text"
              autocomplete="off"
              spellcheck="false"
              enterkeyhint="go"
              [placeholder]="'scan.page.placeholder' | t"
              data-testid="scan-input"
            />
            <button type="submit" [disabled]="busy()">{{ 'scan.page.read' | t }}</button>
          </div>
        </form>
      </div>

      @if (current(); as row) {
        <article class="ms__result" [class.ms__result--bad]="row.failed || (row.result && !row.result.scan.isValid && row.result.scan.kind !== 'Other')" data-testid="scan-result" aria-live="polite">
          @if (row.failed) {
            <p class="ms__error">{{ 'scan.page.failed' | t }}</p>
          } @else {
          @if (row.result; as r) {
            <div class="ms__kind">
              <span class="ms__badge">{{ 'scan.kind.' + r.scan.kind | t }}</span>
              <code class="ms__raw">{{ row.value }}</code>
            </div>
            @if (r.scan.kind !== 'Other' && !r.scan.isValid) {
              <p class="ms__error">{{ 'scan.invalid' | t: { reason: errorText(r) } }}</p>
            } @else {
              <dl class="ms__facts">
                @if (r.item) {
                  <div><dt>{{ 'scan.page.item' | t }}</dt><dd>{{ r.item.sku }} · {{ r.item.name }}</dd></div>
                } @else if (r.scan.gtin || r.scan.kind === 'Other') {
                  <div><dt>{{ 'scan.page.item' | t }}</dt><dd class="ms__warn">{{ 'scan.page.noItem' | t }}</dd></div>
                }
                @if (r.scan.gtin) {
                  <div><dt>GTIN</dt><dd>{{ r.scan.gtin }}</dd></div>
                }
                @if (r.scan.batch) {
                  <div><dt>{{ 'scan.page.batch' | t }}</dt><dd>{{ r.scan.batch }}</dd></div>
                }
                @if (r.scan.expiry) {
                  <div>
                    <dt>{{ 'scan.page.expiry' | t }}</dt>
                    <dd [class.ms__warn]="isPast(r.scan.expiry)">
                      {{ r.scan.expiry }}@if (isPast(r.scan.expiry)) { · {{ 'scan.page.expired' | t }} }
                    </dd>
                  </div>
                }
                @if (r.scan.productionDate) {
                  <div><dt>{{ 'scan.page.produced' | t }}</dt><dd>{{ r.scan.productionDate }}</dd></div>
                }
                @if (r.scan.serial) {
                  <div><dt>{{ 'scan.page.serial' | t }}</dt><dd>{{ r.scan.serial }}</dd></div>
                }
                @if (r.scan.sscc) {
                  <div><dt>SSCC</dt><dd>{{ r.scan.sscc }}</dd></div>
                }
                @if (r.scan.quantity) {
                  <div><dt>{{ 'scan.page.count' | t }}</dt><dd>{{ r.scan.quantity }}</dd></div>
                }
              </dl>
            }
          }
          }
        </article>
      }

      @if (history().length > 1) {
        <section class="ms__history">
          <h2>{{ 'scan.page.history' | t }}</h2>
          <ol>
            @for (row of history().slice(1); track row.at) {
              <li>
                <code>{{ row.value }}</code>
                <span>{{ row.result?.item?.sku ?? (row.result ? ('scan.kind.' + row.result.scan.kind | t) : '—') }}</span>
              </li>
            }
          </ol>
        </section>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .ms {
        display: flex;
        flex-direction: column;
        gap: 16px;
        max-width: 640px;
        margin-inline: auto;
      }
      .ms__head h1 {
        margin: 0 0 4px;
        font-size: 1.4rem;
        color: #0f172a;
      }
      .ms__head p {
        margin: 0;
        color: #475569;
        font-size: 0.9rem;
      }
      .ms__capture,
      .ms__result,
      .ms__history {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 16px;
      }
      .ms__capture {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .ms__manual label {
        display: block;
        font-size: 0.85rem;
        font-weight: 600;
        color: #334155;
        margin-bottom: 6px;
      }
      .ms__row {
        display: flex;
        gap: 8px;
      }
      .ms__row input {
        flex: 1;
        min-width: 0;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        font: inherit;
        font-family: ui-monospace, monospace;
        direction: ltr;
      }
      .ms__row button {
        min-height: 44px;
        padding: 0 18px;
        border: 0;
        border-radius: 8px;
        background: #0f172a;
        color: #fff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .ms__row button:disabled {
        opacity: 0.5;
      }
      .ms__result--bad {
        border-color: #fca5a5;
        background: #fef2f2;
      }
      .ms__kind {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }
      .ms__badge {
        padding: 2px 10px;
        border-radius: 999px;
        background: #e0e7ff;
        color: #3730a3;
        font-size: 0.8rem;
        font-weight: 700;
      }
      .ms__raw,
      .ms__history code {
        direction: ltr;
        unicode-bidi: isolate;
        font-size: 0.8rem;
        color: #475569;
        overflow-wrap: anywhere;
      }
      .ms__facts {
        display: grid;
        gap: 8px;
        margin: 0;
      }
      .ms__facts div {
        display: grid;
        grid-template-columns: 110px 1fr;
        gap: 8px;
      }
      .ms__facts dt {
        color: #64748b;
        font-size: 0.85rem;
      }
      .ms__facts dd {
        margin: 0;
        color: #0f172a;
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ms__warn {
        color: #b45309 !important;
      }
      .ms__error {
        margin: 0;
        color: #b91c1c;
        font-weight: 600;
      }
      .ms__history h2 {
        margin: 0 0 8px;
        font-size: 1rem;
        color: #0f172a;
      }
      .ms__history ol {
        margin: 0;
        padding-inline-start: 20px;
        display: grid;
        gap: 6px;
      }
      .ms__history li span {
        margin-inline-start: 8px;
        color: #0f172a;
        font-size: 0.85rem;
      }
    `,
  ],
})
export class MobileScanPage {
  private readonly scans = inject(ScanParseService);
  private readonly language = inject(LanguageService);
  private readonly code = viewChild<ElementRef<HTMLInputElement>>('code');

  readonly busy = signal(false);
  /** Newest first; kept on this screen only. */
  readonly history = signal<ScanRow[]>([]);
  readonly current = () => this.history()[0] ?? null;

  readTyped(): void {
    const input = this.code()?.nativeElement;
    if (!input) return;
    this.read(input.value);
    input.value = '';
    input.focus();
  }

  read(value: string): void {
    const trimmed = value.trim();
    if (!trimmed) return;
    this.busy.set(true);
    const add = (row: ScanRow) => this.history.update((rows) => [row, ...rows].slice(0, 10));
    this.scans.parse(trimmed).subscribe({
      next: (result) => {
        add({ value: trimmed, at: new Date(), result, failed: false });
        this.busy.set(false);
      },
      error: () => {
        add({ value: trimmed, at: new Date(), result: null, failed: true });
        this.busy.set(false);
      },
    });
  }

  errorText(result: ScanParseResult): string {
    return scanErrorText(this.language.lang(), result.scan.errors);
  }

  isPast(date: string): boolean {
    return date < new Date().toISOString().slice(0, 10);
  }
}
