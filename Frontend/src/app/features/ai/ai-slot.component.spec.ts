import { Component, input } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { AI_OFF, AiConfigService } from './ai-config.service';
import { AiSlotComponent } from './ai-slot.component';
import { AI_SLOT_COMPONENTS, AI_SLOT_IDS } from './ai-slots';

@Component({ selector: 'app-test-slot-content', standalone: true, template: '<p class="slot-content">AI here</p>' })
class SlotContentComponent {
  readonly context = input<Record<string, unknown> | null>(null);
}

function tokenWith(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
}

/** tasks20 T089 and T091: the slot renders nothing when AI is off or the user may not use it. */
describe('AiSlotComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AiSlotComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).setSession({ accessToken: tokenWith({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) + 900 }), refreshToken: 'r' }, null, null);
    AI_SLOT_COMPONENTS['inbound.asn.create'] = SlotContentComponent;
  });

  afterEach(() => {
    delete AI_SLOT_COMPONENTS['inbound.asn.create'];
    http.verify();
  });

  function render(config: object | 'error') {
    const fixture = TestBed.createComponent(AiSlotComponent);
    fixture.componentRef.setInput('slotId', 'inbound.asn.create');
    fixture.detectChanges();
    const req = http.expectOne(`${environment.apiBaseUrl}/ai/config`);
    if (config === 'error') req.flush({}, { status: 500, statusText: 'error' });
    else req.flush(config);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the slot component when AI is on and the slot is allowed', () => {
    const el = render({ ...AI_OFF, enabled: true, slots: { 'inbound.asn.create': true } });
    expect(el.querySelector('.slot-content')).not.toBeNull();
  });

  it('renders nothing when AI is off', () => {
    const el = render({ ...AI_OFF, enabled: false, slots: { 'inbound.asn.create': true } });
    expect(el.querySelector('.slot-content')).toBeNull();
  });

  it('renders nothing when the user may not use the slot', () => {
    const el = render({ ...AI_OFF, enabled: true, slots: { 'inbound.asn.create': false } });
    expect(el.querySelector('.slot-content')).toBeNull();
  });

  it('renders nothing when the config cannot be read', () => {
    const el = render('error');
    expect(el.querySelector('.slot-content')).toBeNull();
    expect(TestBed.inject(AiConfigService).enabled()).toBeFalse();
  });

  it('knows the eight slot ids of docs/AI_HOOKUP.md', () => {
    expect([...AI_SLOT_IDS]).toEqual([
      'app.assistant', 'inbound.asn.create', 'sales.order.create', 'receiving.scan', 'outbound.pack', 'shipping.load', 'warehouse.map', 'entity.ai-panel',
    ]);
  });
});
