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
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-warehouses',
  standalone: true,
  imports: [TranslatePipe, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.warehouses.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Company, Branch, Warehouse hierarchy with manager assignment and storage capacity.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Add Warehouse</button>
      </header>

      <div class="ui-s-6cde60af">
        <table class="ui-s-778eabe3">
          <thead>
            <tr class="ui-s-f5990321">
              <th class="ui-s-176884ac">Code</th>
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
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-df90185d">{{w.code}}</td>
                <td>{{w.name}}</td>
                <td><span class="ui-s-d8091d5b">{{w.type}}</span></td>
                <td>Branch ID: {{w.branchId | slice:0:8}}...</td>
                <td>{{w.managerUserId ? (w.managerUserId | slice:0:8) : 'Not Assigned'}}</td>
                <td>{{w.capacity ? (w.capacity | number) + ' m³' : 'Unlimited'}}</td>
                <td>
                  <span class="ui-s-cfcba830" [style.background]="w.isActive?'#dcfce7':'#fee2e2'" [style.color]="w.isActive?'#166534':'#991b1b'">
                    {{w.isActive ? 'Active' : 'Inactive'}}
                  </span>
                </td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="7">No warehouses found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add Warehouse Modal -->
      @if(showModal()){
        <div class="ui-s-76f55ef9">
          <form class="ui-s-445332e1" [formGroup]="form" (ngSubmit)="save()">
            <h2 class="ui-s-d3747de8">{{ 'pg.warehouses.2' | t }}</h2>
            <div class="ui-s-bbc0178b">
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
              <div class="ui-s-35e6307a">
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
              <div class="ui-s-35e6307a">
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
            <div class="ui-s-fd4168fe">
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
