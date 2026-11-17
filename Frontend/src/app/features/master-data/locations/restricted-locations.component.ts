import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-restricted-locations',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Restricted Locations & Access Security</h1>
          <p style="margin:4px 0 0;color:#64748b">High-value perfume vaults and quarantine zones requiring supervisor approval and audit logs.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Add Location Restriction</button>
      </header>

      <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;text-align:left">
              <th style="padding:12px">Location</th>
              <th>Security Level</th>
              <th>Allowed Roles</th>
              <th>Allowed Users</th>
              <th>Approval Required</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for(r of items();track r.id){
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-family:monospace;font-weight:700">{{r.locationCode || 'VAULT-01'}}</td>
                <td><span style="padding:2px 8px;background:#fef3c7;color:#92400e;border-radius:12px;font-size:12px;font-weight:600">{{r.securityLevel}}</span></td>
                <td>{{r.allowedRoles.join(', ') || 'SuperAdmin'}}</td>
                <td>{{r.allowedUsers.join(', ') || 'All Assigned'}}</td>
                <td>{{r.approvalRequired ? 'Yes (Supervisor OTP)' : 'No'}}</td>
                <td><span style="color:#166534;font-weight:600">Active Enforcement</span></td>
              </tr>
            }@empty{
              <tr><td colspan="6" style="padding:24px;text-align:center;color:#94a3b8">No restricted locations.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add Restriction Modal -->
      @if(showModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:50;display:grid;place-items:center">
          <form [formGroup]="form" (ngSubmit)="save()" style="background:white;padding:24px;border-radius:12px;width:520px;max-width:92vw">
            <h2 style="margin:0 0 16px">Configure Restricted Location</h2>
            <div style="display:flex;flex-direction:column;gap:12px">
              <mat-form-field appearance="outline"><mat-label>Location ID (GUID)</mat-label><input matInput formControlName="locationId"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Security Level</mat-label><mat-select formControlName="securityLevel"><mat-option value="High Value Vault">High Value Vault</mat-option><mat-option value="Quarantine Isolation">Quarantine Isolation</mat-option><mat-option value="Hazardous Storage">Hazardous Storage</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Allowed Roles (comma separated)</mat-label><input matInput formControlName="allowedRoles" placeholder="e.g. WarehouseManager, QCLead"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Allowed Users (comma separated)</mat-label><input matInput formControlName="allowedUsers" placeholder="e.g. user-01, user-02"></mat-form-field>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary">Save Restriction</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class RestrictedLocationsComponent {
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  items = signal<any[]>([]);
  showModal = signal(false);

  form = this.fb.group({
    locationId: ['00000000-0000-0000-0000-000000000001', Validators.required],
    securityLevel: ['High Value Vault', Validators.required],
    allowedRoles: ['WarehouseManager,QCLead'],
    allowedUsers: ['admin'],
    approvalRequired: [true]
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.listRestrictedLocations().subscribe(res => this.items.set(res));
  }

  save() {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.api.createRestrictedLocation({
      locationId: v.locationId,
      securityLevel: v.securityLevel,
      allowedRoles: v.allowedRoles?.split(',').map(s => s.trim()),
      allowedUsers: v.allowedUsers?.split(',').map(s => s.trim()),
      approvalRequired: v.approvalRequired
    }).subscribe(() => {
      this.showModal.set(false);
      this.load();
    });
  }
}
