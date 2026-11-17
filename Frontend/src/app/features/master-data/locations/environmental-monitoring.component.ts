import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-environmental-monitoring',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Environmental Monitoring (Sensors & QC)</h1>
          <p style="margin:4px 0 0;color:#64748b">Real-time temperature and humidity tracking for perfumes and cosmetics cold-storage compliance.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Log Sensor Reading</button>
      </header>

      <!-- Readings Table -->
      <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;text-align:left">
              <th style="padding:12px">Location</th>
              <th>Metric</th>
              <th>Value</th>
              <th>Safe Thresholds</th>
              <th>Recorded At</th>
              <th>Alert Status</th>
              <th>Corrective Action</th>
            </tr>
          </thead>
          <tbody>
            @for(r of readings();track r.id){
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-family:monospace;font-weight:700">{{r.locationCode || 'LOC-COLD-01'}}</td>
                <td>{{r.readingType}}</td>
                <td style="font-weight:700;font-size:15px">{{r.value}} {{r.readingType==='Temperature'?'°C':'%'}}</td>
                <td style="color:#64748b">{{r.minThreshold}} - {{r.maxThreshold}}</td>
                <td>{{r.recordedAt | slice:0:16}}</td>
                <td>
                  <span [style.background]="r.isAlert?'#fee2e2':'#dcfce7'" [style.color]="r.isAlert?'#991b1b':'#166534'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
                    {{r.isAlert ? 'OUT OF SPEC' : 'NORMAL'}}
                  </span>
                </td>
                <td>
                  @if(r.correctiveAction){
                    <span style="font-size:12px;color:#1e3a8a">{{r.correctiveAction}}</span>
                  }@else if(r.isAlert){
                    <button mat-button color="warn" (click)="promptAction(r)">Log Action</button>
                  }
                </td>
              </tr>
            }@empty{
              <tr><td colspan="7" style="padding:24px;text-align:center;color:#94a3b8">No readings logged.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Log Reading Modal -->
      @if(showModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:50;display:grid;place-items:center">
          <form [formGroup]="form" (ngSubmit)="save()" style="background:white;padding:24px;border-radius:12px;width:520px;max-width:92vw">
            <h2 style="margin:0 0 16px">Log Environmental Reading</h2>
            <div style="display:flex;flex-direction:column;gap:12px">
              <mat-form-field appearance="outline"><mat-label>Location ID (GUID)</mat-label><input matInput formControlName="locationId"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Metric</mat-label><mat-select formControlName="readingType"><mat-option value="Temperature">Temperature (°C)</mat-option><mat-option value="Humidity">Humidity (%)</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Value</mat-label><input matInput type="number" formControlName="value"></mat-form-field>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                <mat-form-field appearance="outline"><mat-label>Min Threshold</mat-label><input matInput type="number" formControlName="minThreshold"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Max Threshold</mat-label><input matInput type="number" formControlName="maxThreshold"></mat-form-field>
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary">Submit Reading</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class EnvironmentalMonitoringComponent {
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  readings = signal<any[]>([]);
  showModal = signal(false);

  form = this.fb.group({
    locationId: ['00000000-0000-0000-0000-000000000001', Validators.required],
    readingType: ['Temperature', Validators.required],
    value: [21.5, Validators.required],
    minThreshold: [15],
    maxThreshold: [25]
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.listEnvironmentalReadings({}).subscribe(res => this.readings.set(res));
  }

  save() {
    if (this.form.invalid) return;
    this.api.recordEnvironmentalReading(this.form.getRawValue()).subscribe(() => {
      this.showModal.set(false);
      this.load();
    });
  }

  promptAction(r: any) {
    const action = prompt(`Enter corrective action for location ${r.locationCode}:`);
    if (action) {
      this.api.submitCorrectiveAction(r.id, action).subscribe(() => this.load());
    }
  }
}
