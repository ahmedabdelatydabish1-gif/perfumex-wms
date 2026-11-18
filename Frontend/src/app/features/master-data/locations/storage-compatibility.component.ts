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
  selector: 'app-storage-compatibility',
  standalone: true,
  imports: [TranslatePipe, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.storage-compatibility.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Category separation rules, flammable hazmat isolation, and putaway validation exceptions.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Add Compatibility Rule</button>
      </header>

      <!-- Rules Table -->
      <div class="ui-s-d0076bab">
        <table class="ui-s-778eabe3">
          <thead>
            <tr class="ui-s-f5990321">
              <th class="ui-s-176884ac">Category</th>
              <th>Storage Type</th>
              <th>Hazard Class</th>
              <th>Compatibility</th>
              <th>Enforcement Reason</th>
            </tr>
          </thead>
          <tbody>
            @for(r of rules();track r.id){
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-df90185d">{{r.categoryId}}</td>
                <td>{{r.storageType}}</td>
                <td>{{r.hazardClass || 'Standard'}}</td>
                <td>
                  <span class="ui-s-cfcba830" [style.background]="r.isCompatible?'#dcfce7':'#fee2e2'" [style.color]="r.isCompatible?'#166534':'#991b1b'">
                    {{r.isCompatible ? 'Permitted' : 'Strictly Restricted'}}
                  </span>
                </td>
                <td class="ui-s-d2abea56">{{r.reason}}</td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="5">No compatibility rules defined.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add Rule Modal -->
      @if(showModal()){
        <div class="ui-s-76f55ef9">
          <form class="ui-s-81c5bc8c" [formGroup]="form" (ngSubmit)="save()">
            <h2 class="ui-s-d3747de8">{{ 'pg.storage-compatibility.2' | t }}</h2>
            <div class="ui-s-bbc0178b">
              <mat-form-field appearance="outline"><mat-label>Product Category</mat-label><mat-select formControlName="categoryId"><mat-option value="Perfume Concentrates">Perfume Concentrates</mat-option><mat-option value="Alcohol / Solvents">Alcohol / Solvents</mat-option><mat-option value="Aerosols / Deodorants">Aerosols / Deodorants</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Storage Type</mat-label><mat-select formControlName="storageType"><mat-option value="Ambient">Ambient</mat-option><mat-option value="Cold Storage">Cold Storage</mat-option><mat-option value="Flammable / Hazmat">Flammable / Hazmat</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Hazard Class</mat-label><mat-select formControlName="hazardClass"><mat-option value="Class 3 - Flammable Liquid">Class 3 - Flammable Liquid</mat-option><mat-option value="Class 2.1 - Flammable Gas">Class 2.1 - Flammable Gas</mat-option><mat-option value="None">None</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Enforcement Reason</mat-label><input matInput formControlName="reason" placeholder="e.g. Explosion proof containment required"></mat-form-field>
            </div>
            <div class="ui-s-fd4168fe">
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
