import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-document-center',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <h1 class="page-title">{{ 'pg.document-center.1' | t }}</h1>
        <button class="px-4 py-2 bg-slate-600 text-white rounded">Upload Secure Document</button>
      </div>
      <div class="bg-white p-4 rounded shadow border">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b text-gray-600">
              <th class="py-2">Document Title</th>
              <th>Type</th>
              <th>Scope</th>
              <th>Version</th>
              <th>Expiry</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b hover:bg-gray-50">
              <td class="py-2">Amber Fragrance Oil SDS 2026</td>
              <td><span class="px-2 py-1 bg-slate-50 text-slate-800 rounded text-xs">SDS</span></td>
              <td>Public</td>
              <td>v2.1</td>
              <td>2027-12-31</td>
              <td><button class="text-slate-600 underline">Download</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class DocumentCenterComponent {}
