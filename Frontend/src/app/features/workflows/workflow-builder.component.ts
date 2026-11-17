import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-workflow-builder',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <h1 class="text-2xl font-bold">Workflow Builder & States</h1>
        <button class="px-4 py-2 bg-blue-600 text-white rounded">New Definition</button>
      </div>
      <div class="grid grid-cols-3 gap-6">
        <div class="col-span-1 bg-white p-4 rounded shadow border">
          <h2 class="font-semibold mb-2">Workflow Definitions</h2>
          <ul class="space-y-2 text-sm">
            <li class="p-2 bg-blue-50 border-l-4 border-blue-600 rounded">Stock Adjustment Approval (v2)</li>
            <li class="p-2 hover:bg-gray-50 border rounded">Decanting Loss Exception (v1)</li>
            <li class="p-2 hover:bg-gray-50 border rounded">Batch Quarantine Release (v3)</li>
          </ul>
        </div>
        <div class="col-span-2 bg-white p-4 rounded shadow border">
          <h2 class="font-semibold mb-2">State Transition Diagram & Conditions</h2>
          <div class="p-6 border-2 border-dashed rounded text-center text-gray-500">
            [Draft] ➔ [Supervisor Review] ➔ [Manager Sign-off] ➔ [Posted]
          </div>
        </div>
      </div>
    </div>
  `
})
export class WorkflowBuilderComponent {}
