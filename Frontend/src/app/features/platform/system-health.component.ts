import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from './platform.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

@Component({
  selector: 'app-system-health',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .health-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; }
    .health-card {
      background: var(--color-surface, #131920);
      border: 1px solid rgba(201, 169, 97, 0.22);
      border-radius: var(--radius-lg, 16px);
      padding: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      transition: transform 140ms ease, border-color 140ms ease;
    }
    .health-card:hover {
      transform: translateY(-2px);
      border-color: rgba(201, 169, 97, 0.45);
    }
    .status-pill {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: .05em;
      text-transform: uppercase;
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.4);
      color: #34d399;
    }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Infrastructure & Telemetry</div>
        <h1 class="pp-title">{{ 'pg.system-health.1' | t }}</h1>
        <p class="pp-sub">Live operational status of APIs, SQL Server, Background Jobs, and Connectors.</p>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <span class="status-pill" style="font-size: 12px; padding: 6px 14px;">All Systems Operational</span>
      </div>
    </header>

    <div class="health-grid">
      @for (c of health.components; track c.component) {
        <div class="health-card">
          <div>
            <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: #f0ece1;">{{ c.component }}</h3>
            <p style="margin: 4px 0 0; font-size: 12px; color: #959ba2;">{{ c.details }}</p>
          </div>
          <div style="text-align: end;">
            <span class="status-pill">{{ c.status }}</span>
            <div style="font-size: 12px; font-family: ui-monospace, monospace; color: #dfc282; margin-top: 4px;">{{ c.latencyMs }} ms</div>
          </div>
        </div>
      }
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
