import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-restricted-locations',
  standalone: true,
  imports: [TranslatePipe, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.restricted-locations.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">High-value perfume vaults and quarantine zones requiring supervisor approval and audit logs.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Add Location Restriction</button>
      </header>

      <div class="ui-s-6cde60af">
        <table class="ui-s-778eabe3">
          <thead>
            <tr class="ui-s-f5990321">
              <th class="ui-s-176884ac">Location</th>
              <th>Security Level</th>
              <th>Allowed Roles</th>
              <th>Allowed Users</th>
              <th>Approval Required</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for(r of items();track r.id){
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-66171906">{{r.locationCode || 'VAULT-01'}}</td>
                <td><span class="ui-s-b43e4a84">{{r.securityLevel}}</span></td>
                <td>{{r.allowedRoles.join(', ') || 'SuperAdmin'}}</td>
                <td>{{r.allowedUsers.join(', ') || 'All Assigned'}}</td>
                <td>{{r.approvalRequired ? 'Yes (Supervisor OTP)' : 'No'}}</td>
                <td><span class="ui-s-b1b6fc44">Active Enforcement</span></td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="6">No restricted locations.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add Restriction Modal -->
      @if(showModal()){
        <div class="ui-s-76f55ef9">
          <form class="ui-s-81c5bc8c" [formGroup]="form" (ngSubmit)="save()">
            <h2 class="ui-s-d3747de8">{{ 'pg.restricted-locations.2' | t }}</h2>
            <div class="ui-s-bbc0178b">
              <mat-form-field appearance="outline"><mat-label>Location ID (GUID)</mat-label><input matInput formControlName="locationId"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Security Level</mat-label><mat-select formControlName="securityLevel"><mat-option value="High Value Vault">High Value Vault</mat-option><mat-option value="Quarantine Isolation">Quarantine Isolation</mat-option><mat-option value="Hazardous Storage">Hazardous Storage</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Allowed Roles (comma separated)</mat-label><input matInput formControlName="allowedRoles" placeholder="e.g. WarehouseManager, QCLead"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Allowed Users (comma separated)</mat-label><input matInput formControlName="allowedUsers" placeholder="e.g. user-01, user-02"></mat-form-field>
            </div>
            <div class="ui-s-fd4168fe">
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
