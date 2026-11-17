import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-warehouse-map',
  standalone: true,
  imports: [CommonModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Interactive Warehouse Map & Heatmap</h1>
          <p style="margin:4px 0 0;color:#64748b">Visual 2D floor plan colored by status (Available, Occupied, Full, Blocked) with click-to-inspect.</p>
        </div>
        <button mat-stroked-button (click)="load()">Refresh Map</button>
      </header>

      <!-- Zones Grid -->
      <div style="display:flex;flex-direction:column;gap:24px">
        @for(z of zones();track z.zoneId){
          <div style="background:white;border:1px solid #e2e8f0;border-radius:12px;padding:20px">
            <h3 style="margin:0 0 16px;font-size:18px">{{z.zoneCode}} - {{z.zoneName}} ({{z.type}})</h3>
            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(130px, 1fr));gap:12px">
              @for(node of z.locations;track node.locationId){
                <div (click)="selectNode.set(node)"
                     [style.background]="node.status==='Available'?'#f0fdf4':node.status==='Full'?'#fef2f2':'#fefce8'"
                     [style.border-color]="node.status==='Available'?'#86efac':node.status==='Full'?'#fca5a5':'#fde047'"
                     style="border:2px solid;border-radius:8px;padding:12px;cursor:pointer;transition:transform 0.1s"
                     onmouseover="this.style.transform='scale(1.03)'" onmouseout="this.style.transform='scale(1)'">
                  <div style="font-family:monospace;font-weight:700;font-size:13px">{{node.code}}</div>
                  <div style="font-size:11px;color:#64748b;margin:4px 0">{{node.storageType}}</div>
                  <div style="font-size:12px;font-weight:600">{{node.occupancyPercent}}% Occ.</div>
                </div>
              }
            </div>
          </div>
        }@empty{
          <p style="color:#94a3b8">No warehouse layout map found.</p>
        }
      </div>

      <!-- Node Inspector Panel -->
      @if(selectNode()){
        <div style="position:fixed;bottom:24px;right:24px;background:white;border:1px solid var(--color-border);box-shadow:var(--shadow-lg);border-radius:12px;padding:20px;box-shadow:0 10px 15px -3px #0002;width:340px;z-index:40">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h4 style="margin:0;font-family:monospace;font-size:16px">{{selectNode().code}}</h4>
            <button mat-button (click)="selectNode.set(null)" style="min-width:32px;padding:0">✕</button>
          </div>
          <div style="font-size:13px;color:#475569;display:flex;flex-direction:column;gap:4px">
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
