import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { KittingTemplateDto, OutboundService } from "../services/outbound.service";
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: "app-kitting",
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Kitting & Gift Set Assembly</h1>
          <p class="text-sm text-gray-500">Assemble perfume gift sets, check component availability, and generate kit barcodes.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="bg-white p-4 rounded-lg shadow-sm border space-y-3">
          <h2 class="font-semibold text-sm">Select Kitting Template</h2>
          <div *ngFor="let t of templates()" class="p-3 border rounded-lg cursor-pointer hover:bg-white" [ngClass]="{'border-slate-600 bg-white': selectedTemplate()?.id === t.id}" (click)="selectTemplate(t)">
            <p class="font-bold text-sm">{{ t.name }}</p>
            <p class="text-xs font-mono text-gray-500">{{ t.templateCode }}</p>
            <p class="text-xs text-slate-700 mt-1">Produces: {{ t.outputItemSku }}</p>
          </div>
        </div>

        <div class="bg-white p-4 rounded-lg shadow-sm border md:col-span-2 space-y-4">
          <div *ngIf="selectedTemplate() as t">
            <h2 class="font-bold text-base mb-1">{{ t.name }} - BOM Components</h2>
            <p class="text-xs text-gray-500 mb-4">{{ t.assemblyInstructions || 'Follow standard packaging checklist' }}</p>

            <table class="w-full text-left text-sm mb-4">
              <thead class="bg-gray-100 text-xs text-gray-700 uppercase">
                <tr>
                  <th class="p-2">Component SKU</th>
                  <th class="p-2">Name</th>
                  <th class="p-2">Quantity Per Kit</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let c of t.components" class="border-b">
                  <td class="p-2 font-mono font-medium">{{ c.componentItemSku }}</td>
                  <td class="p-2">{{ c.componentItemName }}</td>
                  <td class="p-2 font-bold">{{ c.quantity }}</td>
                </tr>
              </tbody>
            </table>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 border-t pt-4">
              <div>
                <label class="block text-xs font-medium text-gray-700 mb-1">Warehouse ID</label>
                <input type="text" [(ngModel)]="warehouseId" placeholder="Warehouse GUID..." class="w-full border rounded px-3 py-2 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-700 mb-1">Source Location ID</label>
                <input type="text" [(ngModel)]="sourceLocId" placeholder="Source Location GUID..." class="w-full border rounded px-3 py-2 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-700 mb-1">Target Location ID</label>
                <input type="text" [(ngModel)]="targetLocId" placeholder="Target Location GUID..." class="w-full border rounded px-3 py-2 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-700 mb-1">Quantity to Produce</label>
                <input type="number" [(ngModel)]="produceQty" class="w-full border rounded px-3 py-2 text-sm" />
              </div>
            </div>

            <div class="pt-4">
              <button mat-flat-button color="primary" (click)="executeAssembly()">Execute Kitting Assembly</button>
            </div>
          </div>
          <div *ngIf="!selectedTemplate()" class="text-center py-12 text-gray-400 text-sm">
            Select a kitting template on the left to review components and execute assembly.
          </div>
        </div>
      </div>
    </div>
  `,
})
export class KittingComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly outboundService = inject(OutboundService);

  templates = signal<KittingTemplateDto[]>([]);
  selectedTemplate = signal<KittingTemplateDto | null>(null);

  warehouseId = "";
  sourceLocId = "";
  targetLocId = "";
  produceQty = 10;

  ngOnInit(): void {
    this.outboundService.getKittingTemplates().subscribe((list) => {
      this.templates.set(list);
    });
  }

  selectTemplate(t: KittingTemplateDto): void {
    this.selectedTemplate.set(t);
  }

  executeAssembly(): void {
    const t = this.selectedTemplate();
    if (!t || !this.warehouseId || !this.sourceLocId || !this.targetLocId) return;

    this.outboundService.executeKitting({
      kittingTemplateId: t.id,
      warehouseId: this.warehouseId,
      sourceLocationId: this.sourceLocId,
      targetLocationId: this.targetLocId,
      quantityToProduce: Number(this.produceQty)
    }).subscribe(() => {
      this.toast.show("Kitting assembly executed successfully! Kit barcode generated.");
    });
  }
}
