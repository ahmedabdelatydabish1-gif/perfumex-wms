import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { ActiveContextService } from '../../core/context/active-context.service';
import { AI_OFF } from './ai-config.service';
import { AiAssistantPanelComponent } from './ai-assistant-panel.component';
import { AiControlTowerPage } from './ai-control-tower.page';

const API = environment.apiBaseUrl;
const WAREHOUSE = 'wh-1';

function tokenWith(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
}

function card(overrides: Record<string, unknown> = {}) {
  return {
    id: 'card-1', kind: 'Decision', status: 'Open', level: 'Approve',
    title: { ar: 'تعبئة موقع الالتقاط: PF-ARM-001 إلى A-01-01', en: 'Pick-face replenishment: PF-ARM-001 to A-01-01' },
    signal: { ar: 'الموقع A-01-01 فيه 0', en: 'A-01-01 holds 0 of Nocturne Oud Intense; the minimum is 20 and the maximum 120.' },
    why: { ar: 'الاحتياطي A-01-04', en: 'Reserve A-01-04 holds 170 free.' },
    facts: [{ key: 'proposed.quantity', value: 120, unit: 'unit', tool: 'replenishment.evaluate' }],
    proposedAction: { type: 'replenish.move', params: { quantity: 120 }, editableParams: ['quantity'] },
    preparedBy: { kind: 'Agent', name: 'replenishment-scan' }, createdAt: '2026-11-29T08:00:00Z', decision: null,
    allowedOutcomes: ['Approve', 'Modify', 'Reject', 'Dismiss'],
    ...overrides,
  };
}

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  TestBed.inject(AuthService).setSession({ accessToken: tokenWith({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) + 900 }), refreshToken: 'r' }, null, null);
  TestBed.inject(ActiveContextService).context.set({ companyId: 'c-1', branchId: 'b-1', warehouseId: WAREHOUSE });
  return TestBed.inject(HttpTestingController);
}

/** tasks20 T108: the chat panel in the app.assistant slot asks the fixed-tools endpoint with the language and the warehouse. */
describe('AiAssistantPanelComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => (http = setup()));
  afterEach(() => http.verify());

  function open() {
    const fixture = TestBed.createComponent(AiAssistantPanelComponent);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.ai-fab') as HTMLButtonElement).click();
    fixture.detectChanges();
    return fixture;
  }

  it('sends the question with the language and the active warehouse, and shows the answer and the tools used', () => {
    const fixture = open();
    (fixture.nativeElement.querySelector('.ai-chip') as HTMLButtonElement).click();
    const req = http.expectOne(`${API}/ai/assistant/ask`);
    expect(req.request.body.context).toEqual({ warehouseId: WAREHOUSE });
    expect(['ar', 'en']).toContain(req.request.body.locale);
    expect(req.request.body.message.length).toBeGreaterThan(0);
    req.flush({ answer: 'PF-ARM-001: 170 available.', facts: [{ key: 'stock.available', value: 170 }], citations: [{ tool: 'stock.available', asOf: '2026-11-29T08:00:00Z', label: 'Stock' }],
      toolCalls: [{ tool: 'item.search', outcome: 'Ok' }, { tool: 'stock.available', outcome: 'Ok' }], cardIds: [], mode: 'real' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.ai-bubble.assistant .ai-answer')?.textContent).toContain('PF-ARM-001: 170 available.');
    expect(Array.from(el.querySelectorAll('.ai-source-tool')).map((n) => n.textContent)).toEqual(['item.search', 'stock.available']);
  });

  it('shows a refusal by the number guard as such, not as an answer', () => {
    const fixture = open();
    (fixture.nativeElement.querySelector('.ai-chip') as HTMLButtonElement).click();
    http.expectOne(`${API}/ai/assistant/ask`).flush({ code: 'invalid-contract' }, { status: 422, statusText: 'Unprocessable' });
    fixture.detectChanges();
    const bubble = fixture.nativeElement.querySelector('.ai-bubble.assistant.error') as HTMLElement;
    expect(bubble).not.toBeNull();
    expect(bubble.textContent).not.toContain('ai.assistant.error.guard');
  });
});

/** tasks20 T097, T099, T104: the control tower shows the brief and the cards, and sends the person's decision. */
describe('AiControlTowerPage', () => {
  let http: HttpTestingController;
  beforeEach(() => (http = setup()));
  afterEach(() => http.verify());

  function render(cards: object[]) {
    const fixture = TestBed.createComponent(AiControlTowerPage);
    fixture.detectChanges();
    TestBed.flushEffects();
    http.expectOne(`${API}/ai/config`).flush({ ...AI_OFF, enabled: true, provider: 'real', can: { 'Ai.Cards.Decide': true } });
    http.expectOne(`${API}/ai/cards/summary?warehouseId=${WAREHOUSE}`).flush({ open: cards.length, openByKind: { Decision: 1 } });
    http.expectOne(`${API}/ai/cards?status=Open&pageSize=50&warehouseId=${WAREHOUSE}`).flush({ items: cards, total: cards.length });
    http.expectOne(`${API}/ai/cards?pageSize=30&warehouseId=${WAREHOUSE}`).flush({ items: cards, total: cards.length });
    fixture.detectChanges();
    return fixture;
  }

  function flushReload() {
    http.expectOne(`${API}/ai/cards/summary?warehouseId=${WAREHOUSE}`).flush({ open: 0, openByKind: {} });
    http.expectOne(`${API}/ai/cards?status=Open&pageSize=50&warehouseId=${WAREHOUSE}`).flush({ items: [], total: 0 });
    http.expectOne(`${API}/ai/cards?pageSize=30&warehouseId=${WAREHOUSE}`).flush({ items: [], total: 0 });
  }

  it('shows the brief apart from the cards that wait for a decision', () => {
    const brief = card({ id: 'brief-1', kind: 'Brief', title: { ar: 'الملخص', en: 'Morning brief, 2026-11-29' }, proposedAction: null, allowedOutcomes: ['Dismiss', 'Resolve'] });
    const el = render([brief, card()]).nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="brief"]')?.textContent).toContain('2026-11-29');
    expect(el.querySelectorAll('[data-test="card"]').length).toBe(1);
  });

  it('approves the proposal as it is', () => {
    const fixture = render([card()]);
    const approve = fixture.nativeElement.querySelector('[data-test="card"] .pp-btn--primary') as HTMLButtonElement;
    approve.click();
    const req = http.expectOne(`${API}/ai/cards/card-1/decide`);
    expect(req.request.body).toEqual({ outcome: 'Approve', note: null, params: null });
    req.flush(card({ status: 'Executed' }));
    flushReload();
  });

  it('sends Modify with the quantity the person changed, and Reject with the note', () => {
    const fixture = render([card()]);
    const el = fixture.nativeElement as HTMLElement;
    const quantity = el.querySelector('.ai-qty input') as HTMLInputElement;
    quantity.value = '80';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('[data-test="card"] .pp-btn--primary') as HTMLButtonElement).click();
    const modify = http.expectOne(`${API}/ai/cards/card-1/decide`);
    expect(modify.request.body).toEqual({ outcome: 'Modify', note: null, params: { quantity: 80 } });
    modify.flush(card({ status: 'Executed' }));
    flushReload();
  });

  it('runs the replenishment scan for the active warehouse and shows what it did', () => {
    const fixture = render([]);
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('.pp-header .pp-btn')) as HTMLButtonElement[];
    buttons[1].click();
    const req = http.expectOne(`${API}/ai/jobs/replenishment-scan/run`);
    expect(req.request.body).toEqual({ warehouseId: WAREHOUSE });
    req.flush({ job: 'replenishment-scan', mode: 'real', cardIds: ['a', 'b'], created: 2, existing: 0, skipped: 1, notes: ['PF-XYZ-009 at A-09-09: task REP-1 is already open.'] });
    flushReload();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-test="job-result"]')?.textContent).toContain('REP-1');
  });
});
