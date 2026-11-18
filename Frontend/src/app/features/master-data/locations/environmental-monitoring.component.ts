import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-environmental-monitoring',
  standalone: true,
  imports: [TranslatePipe, ConfirmDialogComponent, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.environmental-monitoring.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Real-time temperature and humidity tracking for perfumes and cosmetics cold-storage compliance.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showModal.set(true)">Log Sensor Reading</button>
      </header>

      <!-- Readings Table -->
      <div class="ui-s-6cde60af">
        <table class="ui-s-778eabe3">
          <thead>
            <tr class="ui-s-f5990321">
              <th class="ui-s-176884ac">Location</th>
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
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-66171906">{{r.locationCode || 'LOC-COLD-01'}}</td>
                <td>{{r.readingType}}</td>
                <td class="ui-s-6bd33ad2">{{r.value}} {{r.readingType==='Temperature'?'°C':'%'}}</td>
                <td class="ui-s-d2abea56">{{r.minThreshold}} - {{r.maxThreshold}}</td>
                <td>{{r.recordedAt | slice:0:16}}</td>
                <td>
                  <span class="ui-s-cfcba830" [style.background]="r.isAlert?'#fee2e2':'#dcfce7'" [style.color]="r.isAlert?'#991b1b':'#166534'">
                    {{r.isAlert ? 'OUT OF SPEC' : 'NORMAL'}}
                  </span>
                </td>
                <td>
                  @if(r.correctiveAction){
                    <span class="ui-s-de020168">{{r.correctiveAction}}</span>
                  }@else if(r.isAlert){
                    <button mat-button color="warn" (click)="promptAction(r)">Log Action</button>
                  }
                </td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="7">No readings logged.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Log Reading Modal -->
      @if(showModal()){
        <div class="ui-s-76f55ef9">
          <form class="ui-s-81c5bc8c" [formGroup]="form" (ngSubmit)="save()">
            <h2 class="ui-s-d3747de8">{{ 'pg.environmental-monitoring.2' | t }}</h2>
            <div class="ui-s-bbc0178b">
              <mat-form-field appearance="outline"><mat-label>Location ID (GUID)</mat-label><input matInput formControlName="locationId"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Metric</mat-label><mat-select formControlName="readingType"><mat-option value="Temperature">Temperature (°C)</mat-option><mat-option value="Humidity">Humidity (%)</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Value</mat-label><input matInput type="number" formControlName="value"></mat-form-field>
              <div class="ui-s-35e6307a">
                <mat-form-field appearance="outline"><mat-label>Min Threshold</mat-label><input matInput type="number" formControlName="minThreshold"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Max Threshold</mat-label><input matInput type="number" formControlName="maxThreshold"></mat-form-field>
              </div>
            </div>
            <div class="ui-s-fd4168fe">
              <button mat-button type="button" (click)="showModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary">Submit Reading</button>
            </div>
          </form>
        </div>
      }
    </section>

    <app-confirm-dialog
      [open]="pendingAction() !== null"
      [action]="'correct'"
      (confirmed)="confirmAction($event)"
      (cancelled)="pendingAction.set(null)"
    />
  `
})
export class EnvironmentalMonitoringComponent {
  readonly pendingAction = signal<any | null>(null);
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
    this.pendingAction.set(r);
  }

  confirmAction(action: string | null): void {
    const r = this.pendingAction();
    this.pendingAction.set(null);
    if (!r || !action) return;
    this.api.submitCorrectiveAction(r.id, action).subscribe(() => this.load());
  }
}
