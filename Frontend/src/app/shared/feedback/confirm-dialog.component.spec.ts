import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  let fixture: ComponentFixture<ConfirmDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] }).compileComponents();
    fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('action', 'cancel');
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
  });

  it('does not confirm when the reason is too short', () => {
    const spy = jasmine.createSpy('confirmed');
    fixture.componentInstance.confirmed.subscribe(spy);
    fixture.componentInstance.confirm();
    expect(spy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.reasonError()).not.toBeNull();
  });

  it('emits the trimmed reason once it is long enough', () => {
    const spy = jasmine.createSpy('confirmed');
    fixture.componentInstance.confirmed.subscribe(spy);
    fixture.componentInstance.reasonText.set('  supplier changed  ');
    fixture.componentInstance.confirm();
    expect(spy).toHaveBeenCalledWith('supplier changed');
  });

  it('emits null for actions that need no reason', () => {
    fixture.componentRef.setInput('action', 'approve');
    fixture.detectChanges();
    const spy = jasmine.createSpy('confirmed');
    fixture.componentInstance.confirmed.subscribe(spy);
    fixture.componentInstance.confirm();
    expect(spy).toHaveBeenCalledWith(null);
  });
});
