import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { LookupPage } from './lookup.models';
import { LookupService } from './lookup.service';

/**
 * Contract test for the server-side paging behind the searchable selects: each request asks for one
 * page, so a lookup with 10,000 records never downloads more than the page on screen.
 */
describe('Searchable select paging', () => {
  let service: LookupService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(LookupService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for one page of 20 records at a time', () => {
    service.search('warehouses', { page: 1, pageSize: 20 }).subscribe();
    const req = http.expectOne((r) => r.url === `${environment.apiBaseUrl}/lookups/warehouses`);
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('20');
    req.flush({ items: [], total: 10000, hasMore: true } as unknown as LookupPage);
  });

  it('requests the next page only when it is asked for', () => {
    service.search('warehouses', { page: 2, pageSize: 20 }).subscribe();
    const req = http.expectOne((r) => r.params.get('page') === '2');
    expect(req.request.params.get('pageSize')).toBe('20');
    req.flush({ items: [], total: 10000, hasMore: true } as unknown as LookupPage);
  });
});
