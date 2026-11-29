import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { LanguageService } from '../../../core/i18n/language.service';
import { ScanParseResult, scanErrorText } from '../../../shared/scanning/scan-parse.service';
import { MobileScanPage } from './mobile-scan.page';

const API = environment.apiBaseUrl;

function read(overrides: Partial<ScanParseResult['scan']> = {}, item: ScanParseResult['item'] = null): ScanParseResult {
  return {
    scan: { kind: 'GS1', isValid: true, elements: [], errors: [], gtin: null, batch: null, expiry: null, ...overrides },
    item,
  };
}

describe('MobileScanPage (tasks20 T113)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(LanguageService).set('en');
  });

  it('sends a typed code to the parse endpoint and shows the item, batch and expiry', () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MobileScanPage);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('[data-testid=scan-input]') as HTMLInputElement;
    input.value = '(01)06291041500244(17)270630(10)LOT42';
    fixture.componentInstance.readTyped();

    const request = http.expectOne(`${API}/barcodes/parse`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ value: '(01)06291041500244(17)270630(10)LOT42' });
    request.flush(
      read({ gtin: '06291041500244', batch: 'LOT42', expiry: '2027-06-30' }, {
        entityType: 'Item', entityId: 'i-1', sku: 'PF-OUD-100', name: 'Oud Royal 100 ml', status: 'Active',
      }),
    );
    fixture.detectChanges();

    const text = (fixture.nativeElement.querySelector('[data-testid=scan-result]') as HTMLElement).textContent ?? '';
    expect(text).toContain('PF-OUD-100');
    expect(text).toContain('LOT42');
    expect(text).toContain('2027-06-30');
    expect(input.value).toBe('');
    http.verify();
  });

  it('shows the reasons for a refused code and says when the server did not answer', () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MobileScanPage);
    fixture.detectChanges();

    fixture.componentInstance.read('6291041500245');
    http.expectOne(`${API}/barcodes/parse`).flush(read({ kind: 'GTIN', isValid: false, errors: [{ code: 'scan.checkDigit', ai: '01' }] }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid=scan-result]').textContent).toContain('check digit wrong (AI 01)');

    fixture.componentInstance.read('X');
    http.expectOne(`${API}/barcodes/parse`).flush(null, { status: 503, statusText: 'down' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid=scan-result]').textContent).toContain('server did not answer');
    http.verify();
  });

  it('writes the refusal reasons in Arabic too', () => {
    expect(scanErrorText('ar', [{ code: 'scan.date', ai: '17' }])).toBe('تاريخ غير صالح (AI 17)');
  });
});
