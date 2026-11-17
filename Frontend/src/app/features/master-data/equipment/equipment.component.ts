import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-equipment',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Warehouse Equipment & Maintenance</h1>
          <p style="margin:4px 0 0;color:#64748b">Forklifts, Hand Pallet Trucks, Barcode Scanners, and scheduled maintenance tracking.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Register Equipment</button>
      </header>

      <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;text-align:left">
              <th style="padding:12px">Code</th>
              <th>Name</th>
              <th>Type</th>
              <th>Status</th>
              <th>Next Maintenance</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for(e of items();track e.id){
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-family:monospace;font-weight:700">{{e.code}}</td>
                <td>{{e.name}}</td>
                <td><span style="padding:2px 8px;background:#f1f5f9;border-radius:12px;font-size:12px">{{e.type}}</span></td>
                <td>
                  <span [style.background]="e.status==='Operational'?'#dcfce7':'#fee2e2'" [style.color]="e.status==='Operational'?'#166534':'#991b1b'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
                    {{e.status}}
                  </span>
                </td>
                <td>{{e.nextMaintenanceAt ? (e.nextMaintenanceAt | slice:0:10) : 'Not Scheduled'}}</td>
                <td>
                  <button mat-button color="warn" (click)="reportFault(e)">Log Fault</button>
                </td>
              </tr>
            }@empty{
              <tr><td colspan="6" style="padding:24px;text-align:center;color:#94a3b8">No equipment registered.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Register Modal -->
      @if(showModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:50;display:grid;place-items:center">
          <form [formGroup]="form" (ngSubmit)="save()" style="background:white;padding:24px;border-radius:12px;width:520px;max-width:92vw">
            <h2 style="margin:0 0 16px">Register New Equipment</h2>
            <div style="display:flex;flex-direction:column;gap:12px">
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
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="form.invalid">Register</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class EquipmentComponent {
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
    const desc = prompt(`Log fault for equipment ${e.code}:`);
    if (desc) {
      this.api.logEquipmentFault(e.id, desc).subscribe(() => {
        this.toast.show('Fault logged and maintenance ticket created.');
        this.load();
      });
    }
  }
}
