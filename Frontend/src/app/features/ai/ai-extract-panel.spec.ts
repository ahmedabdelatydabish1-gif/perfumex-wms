import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { LanguageService } from '../../core/i18n/language.service';
import { AiExtractPanelComponent } from './ai-extract-panel.component';

const API = environment.apiBaseUrl;

function extraction(overrides: Record<string, unknown> = {}) {
  return {
    extractionId: 'x-1', kind: 'sales-order', documentId: null, mode: 'real', source: 'text', confidence: 0.5, needsConfirmation: true,
    notes: [], expiresAt: '2026-11-29T20:00:00Z',
    draft: {
      customerId: 'c-1', warehouseId: 'wh-1', orderDate: null, requestedDeliveryDate: '2026-12-14T00:00:00+00:00', priority: null, externalReference: 'KFH-5521',
      batchRequirement: null, requiredBatchNumber: null, minRemainingShelfLifeDays: null, shippingInstructions: null, deliveryAddress: null, carrier: null, notes: null,
      lines: [
        { itemId: 'i-1', quantity: 24, uomId: 'u-1', productVariantId: null, specificBatchNumber: null, minRemainingShelfLifeDays: null, notes: null },
        { itemId: null, quantity: 60, uomId: null, productVariantId: null, specificBatchNumber: null, minRemainingShelfLifeDays: null, notes: null },
      ],
    },
    fields: [
      { path: 'customerId', read: 'orders@kw-fragrance.example', value: 'c-1', confidence: 0.95, evidence: 'From: …', matchedName: 'Kuwait Fragrance House', note: 'matched by the sender\'s email' },
      { path: 'lines[1].itemId', read: 'Body Lotion', value: null, confidence: 0, evidence: '60 bottles of Body Lotion', matchedName: null, note: 'several items match this name' },
    ],
    ...overrides,
  };
}

describe('AiExtractPanelComponent (tasks20 T117 to T120)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(LanguageService).set('en');
    TestBed.inject(ActiveContextService).context.set({ companyId: 'c', branchId: 'b', warehouseId: 'wh-1' });
  });

  function create() {
    const fixture = TestBed.createComponent(AiExtractPanelComponent);
    fixture.componentRef.setInput('kind', 'sales-order');
    fixture.detectChanges();
    return fixture;
  }

  it('sends a pasted message with the active warehouse and marks the values below 80%', () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = create();
    const component = fixture.componentInstance as unknown as { pasted: string; read(): void };
    component.pasted = 'From: Kuwait Fragrance House <orders@kw-fragrance.example>';
    component.read();

    const request = http.expectOne(`${API}/ai/extract`);
    expect(request.request.body).toEqual(jasmine.objectContaining({ kind: 'sales-order', text: component.pasted, documentId: null, warehouseId: 'wh-1', locale: 'en' }));
    request.flush(extraction());
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-test=extract-confidence]')?.textContent).toContain('50%');
    expect(element.querySelectorAll('.ax__row--low').length).toBe(1);
    expect(element.textContent).toContain('several items match this name');
    // Below 0.8 the person must confirm before saving.
    expect((element.querySelector('[data-test=extract-save]') as HTMLButtonElement).disabled).toBeTrue();
    http.verify();
  });

  it('saves only after confirming, sending the v1 create shape with an unchosen item left empty for the backend to refuse', () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = create();
    const component = fixture.componentInstance as unknown as { pasted: string; confirmed: boolean; read(): void; save(): void };
    component.pasted = 'x';
    component.read();
    http.expectOne(`${API}/ai/extract`).flush(extraction());
    component.confirmed = true;
    component.save();

    const save = http.expectOne(`${API}/ai/extract/save/sales-order`);
    expect(save.request.body.extractionId).toBe('x-1');
    expect(save.request.body.confirmedByPerson).toBeTrue();
    expect(save.request.body.order.lines[1].itemId).toBe('00000000-0000-0000-0000-000000000000');
    save.flush(
      { errors: [{ field: 'order.lines[1].itemId', message: 'Choose the item.' }], code: 'draft-reference-missing' },
      { status: 422, statusText: 'Unprocessable' },
    );
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).querySelector('[data-test=extract-error]')?.textContent ?? '';
    expect(text).toContain('Choose a value for:');
    expect(text).toContain('order.lines[1].itemId');
    http.verify();
  });
});
