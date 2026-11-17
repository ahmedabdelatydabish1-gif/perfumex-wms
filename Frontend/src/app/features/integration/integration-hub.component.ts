import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-integration-hub',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <h1 class="text-2xl font-bold">Integration Hub & Webhooks</h1>
        <button class="px-4 py-2 bg-slate-600 text-white rounded">Replay Dead-Letter Queue</button>
      </div>
      <div class="bg-white p-4 rounded shadow border">
        <h2 class="font-semibold mb-3">Integration Message Queue</h2>
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b text-gray-600">
              <th class="py-2">Message ID</th>
              <th>Direction</th>
              <th>Type</th>
              <th>Status</th>
              <th>Retry</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-2 font-mono text-xs">msg_923849102834</td>
              <td>Inbound</td>
              <td>SalesOrder.Created</td>
              <td><span class="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">Success</span></td>
              <td>0/3</td>
              <td class="text-xs">2 mins ago</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class IntegrationHubComponent {}
