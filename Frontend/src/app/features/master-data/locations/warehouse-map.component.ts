import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MasterDataApi } from '../master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-warehouse-map',
  standalone: true,
  imports: [TranslatePipe, CommonModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-aca4bc4d">
        <div>
          <h1 class="page-title">{{ 'pg.warehouse-map.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Visual 2D floor plan colored by status (Available, Occupied, Full, Blocked) with click-to-inspect.</p>
        </div>
        <button mat-stroked-button (click)="load()">Refresh Map</button>
      </header>

      <!-- Zones Grid -->
      <div class="ui-s-ac4e39d5">
        @for(z of zones();track z.zoneId){
          <div class="ui-s-09edac7d">
            <h3 class="ui-s-272d79ad">{{z.zoneCode}} - {{z.zoneName}} ({{z.type}})</h3>
            <div class="ui-s-11cf1b98">
              @for(node of z.locations;track node.locationId){
                <div class="ui-s-3ec6b8f1" (click)="selectNode.set(node)"
                     [style.background]="node.status==='Available'?'#f0fdf4':node.status==='Full'?'#fef2f2':'#fefce8'"
                     [style.border-color]="node.status==='Available'?'#86efac':node.status==='Full'?'#fca5a5':'#fde047'"
                    
                     onmouseover="this.style.transform='scale(1.03)'" onmouseout="this.style.transform='scale(1)'">
                  <div class="ui-s-840bc7b4">{{node.code}}</div>
                  <div class="ui-s-ec22e5ec">{{node.storageType}}</div>
                  <div class="ui-s-0645bdb7">{{node.occupancyPercent}}% Occ.</div>
                </div>
              }
            </div>
          </div>
        }@empty{
          <p class="ui-s-8cd4ae71">No warehouse layout map found.</p>
        }
      </div>

      <!-- Node Inspector Panel -->
      @if(selectNode()){
        <div class="ui-s-358de8b9">
          <div class="ui-s-fbf92c22">
            <h4 class="ui-s-e6bad503">{{selectNode().code}}</h4>
            <button class="ui-s-12807221" mat-button (click)="selectNode.set(null)">✕</button>
          </div>
          <div class="ui-s-39e71f47">
            <div><strong>Barcode:</strong> {{selectNode().barcode}}</div>
            <div><strong>Status:</strong> {{selectNode().status}}</div>
            <div><strong>Storage:</strong> {{selectNode().storageType}}</div>
            <div><strong>Occupancy:</strong> {{selectNode().occupancyPercent}}% ({{selectNode().usedCapacity}}/{{selectNode().capacity}})</div>
            <div><strong>Active Tasks:</strong> {{selectNode().activeTasksCount}} tasks</div>
          </div>
        </div>
      }
    </section>
  `
})
export class WarehouseMapComponent {
  private api = inject(MasterDataApi);

  zones = signal<any[]>([]);
  selectNode = signal<any|null>(null);

  constructor() {
    this.load();
  }

  load() {
    this.api.getWarehouseMapHeatmap('00000000-0000-0000-0000-000000000001').subscribe(res => {
      this.zones.set(res);
    });
  }
}
