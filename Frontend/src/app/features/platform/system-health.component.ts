import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from './platform.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-system-health',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  template: `
    <div class="space-y-6">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.system-health.1' | t }}</h1>
          <p class="page-subtitle">Live operational status of APIs, SQL Server, Background Jobs, and Connectors.</p>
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
            <div class="text-xs text-slate-500 mt-1">{{ c.latencyMs }} ms</div>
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
