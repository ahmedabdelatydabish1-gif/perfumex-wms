import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-warehouses',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Warehouse Management</h1>
          <p style="margin:4px 0 0;color:#64748b">Company, Branch, Warehouse hierarchy with manager assignment and storage capacity.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Add Warehouse</button>
      </header>

      <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;text-align:left">
              <th style="padding:12px">Code</th>
              <th>Name</th>
              <th>Type</th>
              <th>Company / Branch</th>
              <th>Manager</th>
              <th>Capacity</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for(w of warehouses();track w.id){
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-weight:600">{{w.code}}</td>
                <td>{{w.name}}</td>
                <td><span style="padding:2px 8px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:12px;font-size:12px">{{w.type}}</span></td>
                <td>Branch ID: {{w.branchId | slice:0:8}}...</td>
                <td>{{w.managerUserId ? (w.managerUserId | slice:0:8) : 'Not Assigned'}}</td>
                <td>{{w.capacity ? (w.capacity | number) + ' m³' : 'Unlimited'}}</td>
                <td>
                  <span [style.background]="w.isActive?'#dcfce7':'#fee2e2'" [style.color]="w.isActive?'#166534':'#991b1b'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
                    {{w.isActive ? 'Active' : 'Inactive'}}
                  </span>
                </td>
              </tr>
            }@empty{
              <tr><td colspan="7" style="padding:24px;text-align:center;color:#94a3b8">No warehouses found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add Warehouse Modal -->
      @if(showModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:50;display:grid;place-items:center">
          <form [formGroup]="form" (ngSubmit)="save()" style="background:white;padding:24px;border-radius:12px;width:560px;max-width:92vw">
            <h2 style="margin:0 0 16px">Create New Warehouse</h2>
            <div style="display:flex;flex-direction:column;gap:12px">
              <mat-form-field appearance="outline"><mat-label>Code *</mat-label><input matInput formControlName="code" placeholder="e.g. WH-CAI-01"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Name *</mat-label><input matInput formControlName="name" placeholder="Cairo Central Distribution Hub"></mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Warehouse Type *</mat-label>
                <mat-select formControlName="type">
                  <mat-option value="Central Hub">Central Hub</mat-option>
                  <mat-option value="Regional DC">Regional DC</mat-option>
                  <mat-option value="Retail Store Backroom">Retail Store Backroom</mat-option>
                  <mat-option value="Bonded / Customs">Bonded / Customs</mat-option>
                  <mat-option value="Cold Storage">Cold Storage</mat-option>
                </mat-select>
              </mat-form-field>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                <mat-form-field appearance="outline">
                  <mat-label>Company *</mat-label>
                  <mat-select formControlName="companyId">
                    <mat-option value="11111111-1111-1111-1111-111111111111">Perfumex Group Egypt</mat-option>
                    <mat-option value="22222222-2222-2222-2222-222222222222">Perfumex Gulf UAE</mat-option>
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>Branch (Dependent) *</mat-label>
                  <mat-select formControlName="branchId">
                    <mat-option value="33333333-3333-3333-3333-333333333333">Cairo Main Branch</mat-option>
                    <mat-option value="44444444-4444-4444-4444-444444444444">Alexandria Logistics Branch</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                <mat-form-field appearance="outline">
                  <mat-label>Warehouse Manager</mat-label>
                  <mat-select formControlName="managerUserId">
                    <mat-option value="55555555-5555-5555-5555-555555555555">Ahmed Dabish (Head of Ops)</mat-option>
                    <mat-option value="66666666-6666-6666-6666-666666666666">Khaled Mansour (WH Lead)</mat-option>
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Total Capacity (m³)</mat-label><input matInput type="number" formControlName="capacity"></mat-form-field>
              </div>
              <mat-form-field appearance="outline"><mat-label>Address</mat-label><input matInput formControlName="address"></mat-form-field>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="form.invalid">Create Warehouse</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class WarehousesComponent {
  private readonly toast = inject(ToastService);
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private base = `${environment.apiBaseUrl}/warehouses`;

  warehouses = signal<any[]>([]);
  showModal = signal(false);

  form = this.fb.group({
    companyId: ['11111111-1111-1111-1111-111111111111', Validators.required],
    branchId: ['33333333-3333-3333-3333-333333333333', Validators.required],
    code: ['', Validators.required],
    name: ['', Validators.required],
    type: ['Central Hub', Validators.required],
    address: [''],
    managerUserId: ['55555555-5555-5555-5555-555555555555'],
    capacity: [5000]
  });

  constructor() {
    this.load();
  }

  load() {
    this.http.get<any>(this.base).subscribe(res => {
      this.warehouses.set(res.items || []);
    });
  }

  save() {
    if (this.form.invalid) return;
    this.http.post(this.base, this.form.getRawValue()).subscribe({
      next: () => {
        this.showModal.set(false);
        this.load();
      },
      error: err => this.toast.show(err.error?.error || 'Failed to create warehouse')
    });
  }
}
