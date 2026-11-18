import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { QualityService, QcInspectionTemplateDto } from '../services/quality.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-qc-templates',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.qc-templates.1' | t }}</h1>
          <p class="page-subtitle">Configured checklists for Perfume & Cosmetics, checkpoint evidence rules, and sampling policies.</p>
        </div>
        <div class="flex gap-2">
          <button mat-stroked-button (click)="seedDefaults()">Seed Default Checklists</button>
          <a routerLink="/quality/inspections" mat-flat-button color="primary">View Inspections</a>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        @for (t of templates(); track t.id) {
          <div class="bg-white border rounded-lg p-6 shadow-sm space-y-4">
            <div class="flex justify-between items-start">
              <div>
                <h2 class="text-lg font-bold">{{ t.name }}</h2>
                <p class="text-xs font-mono text-gray-500">{{ t.code }} (v{{ t.version }}) — {{ t.targetType }}</p>
              </div>
              <span class="px-2 py-0.5 rounded text-xs bg-green-100 text-green-800 font-semibold">{{ t.approvalStatus }}</span>
            </div>

            <div class="space-y-3">
              @for (sec of t.checklists; track sec.id) {
                <div class="bg-gray-50 p-3 rounded">
                  <h3 class="text-xs font-bold uppercase text-gray-700 mb-2">{{ sec.sectionName }}</h3>
                  <ul class="text-xs space-y-1">
                    @for (item of sec.items; track item.id) {
                      <li class="flex items-center justify-between text-gray-700">
                        <span>• {{ item.checkpointName }}</span>
                        <div class="flex gap-1">
                          @if (item.isMandatory) { <span class="text-red-600 font-bold">Mandatory</span> }
                          @if (item.evidenceRequired) { <span class="text-slate-600 font-semibold">(Evidence Req.)</span> }
                        </div>
                      </li>
                    }
                  </ul>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class QcTemplatesComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);
  readonly templates = signal<QcInspectionTemplateDto[]>([]);

  ngOnInit(): void {
    this.loadTemplates();
  }

  loadTemplates(): void {
    this.quality.getTemplates().subscribe({
      next: (res) => this.templates.set(res)
    });
  }

  seedDefaults(): void {
    this.quality.seedDefaultTemplates().subscribe({
      next: () => {
        this.toast.show('Perfume and Cosmetics default checklists seeded successfully.');
        this.loadTemplates();
      }
    });
  }
}
