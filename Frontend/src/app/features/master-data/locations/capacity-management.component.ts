import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MasterDataApi } from '../master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-capacity-management',
  standalone: true,
  imports: [TranslatePipe, CommonModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.capacity-management.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Real-time location occupancy percentages, weight load tracking, and >85% threshold alerts.</p>
        </div>
        <button mat-stroked-button (click)="load()">Refresh Data</button>
      </header>

      <div class="ui-s-a7cdec92">
        @for(loc of items();track loc.locationId){
          <div class="ui-s-bb93da1f">
            <div class="ui-s-fbf92c22">
              <span class="ui-s-1faeddfc">{{loc.locationCode}}</span>
              @if(loc.isAlertTriggered){
                <span class="ui-s-c286f4d3">ALERT: HIGH OCCUPANCY</span>
              }
            </div>
            <div class="ui-s-f3a4e58e">{{loc.warehouseName}} | Zone: {{loc.zoneName}}</div>

            <div class="ui-s-fa3e1c7d">
              <div class="ui-s-94feedf8">
                <span>Volume Occupancy</span>
                <strong>{{loc.occupancyPercent}}% ({{loc.usedCapacity}} / {{loc.capacity}} m³)</strong>
              </div>
              <div class="ui-s-06b723f1">
                <div class="h-full" [style.width.%]="loc.occupancyPercent" [style.background]="loc.occupancyPercent>85?'#ef4444':loc.occupancyPercent>60?'#f59e0b':'#10b981'"></div>
              </div>
            </div>

            <div class="ui-s-0a781b8e">
              <span>Weight: {{loc.usedWeight}} / {{loc.maxWeight}} kg</span>
              <span>Available: {{loc.availableCapacity}} m³</span>
            </div>
          </div>
        }@empty{
          <p class="ui-s-8cd4ae71">No capacity metrics available.</p>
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
