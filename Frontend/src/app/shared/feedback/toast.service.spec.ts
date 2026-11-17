import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  beforeEach(() => {
    jasmine.clock().install();
    TestBed.configureTestingModule({});
  });

  afterEach(() => jasmine.clock().uninstall());

  it('removes a success toast after its lifetime', () => {
    const toasts = TestBed.inject(ToastService);
    toasts.success('form.loading');
    expect(toasts.toasts().length).toBe(1);
    jasmine.clock().tick(3500);
    expect(toasts.toasts().length).toBe(0);
  });

  it('keeps an error toast a little longer than a success toast', () => {
    const toasts = TestBed.inject(ToastService);
    toasts.error('form.loadFailed');
    jasmine.clock().tick(3500);
    expect(toasts.toasts().length).toBe(1);
    jasmine.clock().tick(2500);
    expect(toasts.toasts().length).toBe(0);
  });
});
