import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-capacity-management',
  standalone: true,
  imports: [CommonModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Capacity Management & Threshold Alerts</h1>
          <p style="margin:4px 0 0;color:#64748b">Real-time location occupancy percentages, weight load tracking, and >85% threshold alerts.</p>
        </div>
        <button mat-stroked-button (click)="load()">Refresh Data</button>
      </header>

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(320px, 1fr));gap:16px">
        @for(loc of items();track loc.locationId){
          <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;padding:16px;box-shadow:0 1px 3px #0001">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <span style="font-family:monospace;font-weight:700;font-size:16px">{{loc.locationCode}}</span>
              @if(loc.isAlertTriggered){
                <span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:12px;font-size:11px;font-weight:700">ALERT: HIGH OCCUPANCY</span>
              }
            </div>
            <div style="color:#64748b;font-size:12px;margin-bottom:12px">{{loc.warehouseName}} | Zone: {{loc.zoneName}}</div>

            <div style="margin-bottom:12px">
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                <span>Volume Occupancy</span>
                <strong>{{loc.occupancyPercent}}% ({{loc.usedCapacity}} / {{loc.capacity}} m³)</strong>
              </div>
              <div style="width:100%;height:10px;background:#e2e8f0;border-radius:5px;overflow:hidden">
                <div [style.width.%]="loc.occupancyPercent" [style.background]="loc.occupancyPercent>85?'#ef4444':loc.occupancyPercent>60?'#f59e0b':'#10b981'" style="height:100%"></div>
              </div>
            </div>

            <div style="font-size:12px;color:#475569;display:flex;justify-content:space-between">
              <span>Weight: {{loc.usedWeight}} / {{loc.maxWeight}} kg</span>
              <span>Available: {{loc.availableCapacity}} m³</span>
            </div>
          </div>
        }@empty{
          <p style="color:#94a3b8">No capacity metrics available.</p>
        }
      </div>
    </section>
  `
})
export class CapacityManagementComponent {
  private api = inject(MasterDataApi);
  items = signal<any[]>([]);

  constructor() {
    this.load();
  }

  load() {
    this.api.getLocationCapacityStatus().subscribe(res => this.items.set(res));
  }
}
