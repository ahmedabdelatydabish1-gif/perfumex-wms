import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-storage-compatibility',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Storage Compatibility Engine</h1>
          <p style="margin:4px 0 0;color:#64748b">Category separation rules, flammable hazmat isolation, and putaway validation exceptions.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Add Compatibility Rule</button>
      </header>

      <!-- Rules Table -->
      <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:24px">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;text-align:left">
              <th style="padding:12px">Category</th>
              <th>Storage Type</th>
              <th>Hazard Class</th>
              <th>Compatibility</th>
              <th>Enforcement Reason</th>
            </tr>
          </thead>
          <tbody>
            @for(r of rules();track r.id){
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-weight:600">{{r.categoryId}}</td>
                <td>{{r.storageType}}</td>
                <td>{{r.hazardClass || 'Standard'}}</td>
                <td>
                  <span [style.background]="r.isCompatible?'#dcfce7':'#fee2e2'" [style.color]="r.isCompatible?'#166534':'#991b1b'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
                    {{r.isCompatible ? 'Permitted' : 'Strictly Restricted'}}
                  </span>
                </td>
                <td style="color:#64748b">{{r.reason}}</td>
              </tr>
            }@empty{
              <tr><td colspan="5" style="padding:24px;text-align:center;color:#94a3b8">No compatibility rules defined.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add Rule Modal -->
      @if(showModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:50;display:grid;place-items:center">
          <form [formGroup]="form" (ngSubmit)="save()" style="background:white;padding:24px;border-radius:12px;width:520px;max-width:92vw">
            <h2 style="margin:0 0 16px">New Storage Rule</h2>
            <div style="display:flex;flex-direction:column;gap:12px">
              <mat-form-field appearance="outline"><mat-label>Product Category</mat-label><mat-select formControlName="categoryId"><mat-option value="Perfume Concentrates">Perfume Concentrates</mat-option><mat-option value="Alcohol / Solvents">Alcohol / Solvents</mat-option><mat-option value="Aerosols / Deodorants">Aerosols / Deodorants</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Storage Type</mat-label><mat-select formControlName="storageType"><mat-option value="Ambient">Ambient</mat-option><mat-option value="Cold Storage">Cold Storage</mat-option><mat-option value="Flammable / Hazmat">Flammable / Hazmat</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Hazard Class</mat-label><mat-select formControlName="hazardClass"><mat-option value="Class 3 - Flammable Liquid">Class 3 - Flammable Liquid</mat-option><mat-option value="Class 2.1 - Flammable Gas">Class 2.1 - Flammable Gas</mat-option><mat-option value="None">None</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Enforcement Reason</mat-label><input matInput formControlName="reason" placeholder="e.g. Explosion proof containment required"></mat-form-field>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary">Save Rule</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class StorageCompatibilityComponent {
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  rules = signal<any[]>([]);
  showModal = signal(false);

  form = this.fb.group({
    categoryId: ['Alcohol / Solvents', Validators.required],
    storageType: ['Flammable / Hazmat', Validators.required],
    hazardClass: ['Class 3 - Flammable Liquid', Validators.required],
    isCompatible: [false, Validators.required],
    reason: ['Must not be co-located with oxidizing agents.']
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.listStorageCompatibilityRules().subscribe(r => this.rules.set(r));
  }

  save() {
    if (this.form.invalid) return;
    this.api.createStorageCompatibilityRule(this.form.getRawValue()).subscribe(() => {
      this.showModal.set(false);
      this.load();
    });
  }
}
