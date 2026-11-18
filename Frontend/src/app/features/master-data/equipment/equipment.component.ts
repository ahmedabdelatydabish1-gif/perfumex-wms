import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-equipment',
  standalone: true,
  imports: [TranslatePipe, ConfirmDialogComponent, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.equipment.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Forklifts, Hand Pallet Trucks, Barcode Scanners, and scheduled maintenance tracking.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Register Equipment</button>
      </header>

      <div class="ui-s-6cde60af">
        <table class="ui-s-778eabe3">
          <thead>
            <tr class="ui-s-f5990321">
              <th class="ui-s-176884ac">Code</th>
              <th>Name</th>
              <th>Type</th>
              <th>Status</th>
              <th>Next Maintenance</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for(e of items();track e.id){
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-66171906">{{e.code}}</td>
                <td>{{e.name}}</td>
                <td><span class="ui-s-33afd5c6">{{e.type}}</span></td>
                <td>
                  <span class="ui-s-cfcba830" [style.background]="e.status==='Operational'?'#dcfce7':'#fee2e2'" [style.color]="e.status==='Operational'?'#166534':'#991b1b'">
                    {{e.status}}
                  </span>
                </td>
                <td>{{e.nextMaintenanceAt ? (e.nextMaintenanceAt | slice:0:10) : 'Not Scheduled'}}</td>
                <td>
                  <button mat-button color="warn" (click)="reportFault(e)">Log Fault</button>
                </td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="6">No equipment registered.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Register Modal -->
      @if(showModal()){
        <div class="ui-s-76f55ef9">
          <form class="ui-s-81c5bc8c" [formGroup]="form" (ngSubmit)="save()">
            <h2 class="ui-s-d3747de8">{{ 'pg.equipment.2' | t }}</h2>
            <div class="ui-s-bbc0178b">
              <mat-form-field appearance="outline"><mat-label>Code *</mat-label><input matInput formControlName="code" placeholder="e.g. FL-01"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Name *</mat-label><input matInput formControlName="name" placeholder="Electric Reach Truck"></mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Type *</mat-label>
                <mat-select formControlName="type">
                  <mat-option value="Forklift / Reach Truck">Forklift / Reach Truck</mat-option>
                  <mat-option value="Hand Pallet Truck">Hand Pallet Truck</mat-option>
                  <mat-option value="Order Picker">Order Picker</mat-option>
                  <mat-option value="RFID / Barcode Scanner">RFID / Barcode Scanner</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            <div class="ui-s-fd4168fe">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="form.invalid">Register</button>
            </div>
          </form>
        </div>
      }
    </section>

    <app-confirm-dialog
      [open]="pendingFault() !== null"
      [action]="'report'"
      (confirmed)="confirmFault($event)"
      (cancelled)="pendingFault.set(null)"
    />
  `
})
export class EquipmentComponent {
  readonly pendingFault = signal<any | null>(null);
  private readonly toast = inject(ToastService);
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  items = signal<any[]>([]);
  showModal = signal(false);

  form = this.fb.group({
    warehouseId: ['00000000-0000-0000-0000-000000000001'],
    code: ['', Validators.required],
    name: ['', Validators.required],
    type: ['Forklift / Reach Truck', Validators.required]
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.listEquipment().subscribe(res => this.items.set(res));
  }

  save() {
    if (this.form.invalid) return;
    this.api.createEquipment(this.form.getRawValue()).subscribe(() => {
      this.showModal.set(false);
      this.load();
    });
  }

  reportFault(e: any) {
    this.pendingFault.set(e);
  }

  confirmFault(desc: string | null): void {
    const e = this.pendingFault();
    this.pendingFault.set(null);
    if (!e || !desc) return;
    this.api.logEquipmentFault(e.id, desc).subscribe(() => {
      this.toast.show('Fault logged and maintenance ticket created.');
      this.load();
    });
  }
}
