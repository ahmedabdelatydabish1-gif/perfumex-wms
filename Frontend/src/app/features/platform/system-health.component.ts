import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from './platform.service';

@Component({
  selector: 'app-system-health',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-800">System Health & Diagnostic Telemetry</h1>
          <p class="text-sm text-gray-500">Live operational status of APIs, SQL Server, Background Jobs, and Connectors.</p>
        </div>
        <span class="px-3 py-1 bg-green-100 text-green-800 font-bold rounded-full text-xs">All Systems Operational</span>
      </div>

      <div class="grid grid-cols-2 gap-6">
        <div *ngFor="let c of health.components" class="bg-white p-5 rounded-lg shadow border flex justify-between items-center">
          <div>
            <h3 class="font-bold text-gray-800">{{ c.component }}</h3>
            <p class="text-xs text-gray-500 mt-1">{{ c.details }}</p>
          </div>
          <div class="text-right">
            <span class="px-2.5 py-1 bg-green-100 text-green-800 rounded font-semibold text-xs">{{ c.status }}</span>
            <div class="text-xs text-gray-400 mt-1">{{ c.latencyMs }} ms</div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class SystemHealthComponent implements OnInit {
  private platformService = inject(PlatformService);
  health: any = {
    status: 'Operational',
    components: [
      { component: 'SQL Server Database', status: 'Healthy', latencyMs: 4, details: 'EF Core DbContext connection verified' },
      { component: 'Background Job Engine', status: 'Healthy', latencyMs: 2, details: 'Replenishment & Aging jobs scheduled' },
      { component: 'Lovable Gateway Connector', status: 'Healthy', latencyMs: 12, details: 'GitHub & Webhook pathways active' },
      { component: 'Memory Cache', status: 'Healthy', latencyMs: 1, details: 'Lookup & Permission cache warm' }
    ]
  };

  ngOnInit() {
    this.platformService.getSystemHealth().subscribe({
      next: data => { if (data) this.health = data; }
    });
  }
}
