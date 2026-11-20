import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

@Component({
  selector: 'app-integration-hub',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .int-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .int-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #dfc282; border-bottom: 1px solid rgba(201, 169, 97, 0.22); background: rgba(0, 0, 0, 0.2); }
    .int-table td { padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); color: #f0ece1; }
    .int-table tr:hover td { background: rgba(201, 169, 97, 0.04); }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Enterprise Connectors</div>
        <h1 class="pp-title">{{ 'pg.integration-hub.1' | t }}</h1>
        <p class="pp-sub">Manage webhooks, carrier APIs, ERP synchronization, and retry dead-letter queues.</p>
      </div>
      <div class="pp-actions">
        <button class="pp-btn pp-btn-primary">Replay Dead-Letter Queue</button>
      </div>
    </header>

    <div class="pp-panel" style="padding: 0; overflow-x: auto;">
      <div style="padding: 16px 20px; border-bottom: 1px solid rgba(201, 169, 97, 0.2); font-weight: 700; color: #dfc282;">
        {{ 'pg.integration-hub.2' | t }}
      </div>
      <table class="int-table">
        <thead>
          <tr>
            <th>Message ID</th>
            <th>Direction</th>
            <th>Type</th>
            <th>Status</th>
            <th>Retry Count</th>
            <th>Timestamp</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="font-family: ui-monospace, monospace; font-size: 12px; color: #dfc282;">msg_923849102834</td>
            <td>Inbound</td>
            <td style="font-weight: 600; color: #fff;">SalesOrder.Created</td>
            <td><span class="pp-badge pp-badge-success">Success</span></td>
            <td style="font-family: ui-monospace, monospace;">0/3</td>
            <td style="font-size: 12px; color: #959ba2;">2 mins ago</td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class IntegrationHubComponent {}
