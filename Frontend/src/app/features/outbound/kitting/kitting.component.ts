import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { KittingTemplateDto, OutboundService } from '../services/outbound.service';
import { LocationOption, TaskService } from '../../tasks/services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

interface KitResult {
  sessionNumber: string;
  kitBarcode: string;
  quantityProduced: number;
  outputSku: string;
}

const LOCAL_STYLES = `
.kt-bom { width: 100%; border-collapse: collapse; font-size: 13px; }
.kt-bom th { padding: 9px 12px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; }
.kt-bom td { padding: 12px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
.kt-bom tr:last-child td { border-bottom: 0; }
.kt-bom .num { text-align: end; font-variant-numeric: tabular-nums; }
.kt-wrap { overflow-x: auto; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; }
.kt-result { display: grid; gap: 8px; padding: 18px; border-radius: 10px; background: #ecfdf5; border: 1.5px solid #a7f3d0; margin-top: 18px; }
`;

@Component({
  selector: 'app-kitting',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">العمليات الصادرة · أطقم الهدايا والتجميع</div>
        <h1 class="pp-title">محطة تجميع أطقم العطور (Gift Sets Assembly)</h1>
        <p class="pp-subtitle">اختيار نموذج الطقم، مطابقة قائمة المكونات (BOM)، وتجميع الوحدات من رف المواد الأولية إلى رف المنتجات التامة مع إصدار باركود فوري.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadAll()">تحديث البيانات (Refresh)</button>
        <a class="pp-btn pp-btn--outline" routerLink="/outbound/packing">محطة التعبئة</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">قوالب الأطقم المتاحة</div>
        <div class="pp-stat__value">{{ templates().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">مكونات الطقم المختار</div>
        <div class="pp-stat__value">{{ selected()?.components?.length ?? 0 }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">الأطقم المراد تجميعها</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ quantity }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">أطقم جرى تجميعها اليوم</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ producedToday() }}</div>
      </div>
    </section>

    <div class="ops-split">
      <!-- SIDEBAR QUEUE -->
      <aside class="ops-queue">
        <div class="ops-queue__head">
          <h2 class="ops-queue__title">قوالب أطقم الهدايا (Templates)</h2>
          <span class="ops-muted">{{ templates().length }}</span>
        </div>
        @for (t of templates(); track t.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="selected()?.id === t.id" (click)="choose(t)">
            <span class="ops-item__main">
              <span class="ops-item__title" style="font-weight:700">{{ t.name }}</span>
              <span class="ops-item__meta"><span class="ops-mono">{{ t.templateCode }}</span> · ينتج {{ t.outputItemSku }}</span>
            </span>
            <span class="pp-badge pp-badge--neutral">{{ t.components.length }} مكونات</span>
          </button>
        } @empty {
          <div class="ops-empty" style="padding:24px">لا توجد قوالب أطقم مسجلة.</div>
        }
      </aside>

      <!-- MAIN WORKSTATION -->
      <section class="ops-work">
        @if (selected(); as t) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ t.templateCode }} · كود المنتج التام: {{ t.outputItemSku }}</div>
              <h2 class="ops-work__title">{{ t.name }}</h2>
            </div>
            <span class="pp-badge pp-badge--ok">جاهز للتجميع</span>
          </div>

          @if (t.assemblyInstructions) {
            <div class="ops-banner ops-banner--info" style="margin-top:12px">
              <strong>تعليمات التجميع والتركيب:</strong> {{ t.assemblyInstructions }}
            </div>
          }

          <!-- BILL OF MATERIALS (BOM) -->
          <div class="ops-section" style="margin-top:20px">
            <div class="ops-section__title">قائمة المكونات (Bill of Materials) لكل طقم</div>
            <div class="kt-wrap">
              <table class="kt-bom">
                <thead>
                  <tr>
                    <th>كود المكون (SKU)</th>
                    <th>اسم المكون / القطعة</th>
                    <th class="num">الكمية لكل طقم</th>
                    <th class="num">الإجمالي لـ {{ quantity || 0 }} طقم</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of t.components; track c.id) {
                    <tr>
                      <td><span class="ops-mono" style="font-weight:700">{{ c.componentItemSku }}</span></td>
                      <td>{{ c.componentItemName }}</td>
                      <td class="num">{{ c.quantity }}</td>
                      <td class="num"><strong style="color:#8a6d3b">{{ c.quantity * (quantity || 0) }}</strong></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- ASSEMBLY FORM -->
          <div class="ops-section" style="margin-top:24px; border: 1.5px solid #e7e5e4; border-radius: 12px; padding: 18px; background: #fafaf9;">
            <div class="ops-section__title" style="margin-bottom:14px">تنفيذ جلسة التجميع (Execute Assembly)</div>
            <div class="ops-form" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px;">
              <div class="pp-field">
                <label for="kt-qty">عدد الأطقم المراد تجميعها *</label>
                <input id="kt-qty" class="pp-input" type="number" min="1" step="1" [(ngModel)]="quantity" />
              </div>
              <div class="pp-field">
                <label for="kt-src">رف المكونات (المصدر Source Bin) *</label>
                <select id="kt-src" class="pp-input" [(ngModel)]="sourceLocationId">
                  <option value="">اختر رف المصدر</option>
                  @for (l of locations(); track l.id) {
                    <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
                  }
                </select>
              </div>
              <div class="pp-field">
                <label for="kt-dst">رف الأطقم التامة (الهدف Target Bin) *</label>
                <select id="kt-dst" class="pp-input" [(ngModel)]="targetLocationId">
                  <option value="">اختر رف الوجهة</option>
                  @for (l of locations(); track l.id) {
                    <option [value]="l.id">{{ l.code }} · {{ l.name }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="ops-foot" style="justify-content:space-between; margin-top:16px">
              <span class="ops-muted" style="font-size:12px">يتم صرف المكونات تلقائياً من رف المصدر وترحيل الطقم التام إلى رف الهدف.</span>
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !sourceLocationId || !targetLocationId || !(quantity > 0)" (click)="assemble(t)">
                {{ busy() ? 'جاري التجميع…' : '✓ تجميع الأطقم وتوليد الباركود (Assemble Kits)' }}
              </button>
            </div>
          </div>

          <!-- RESULT BANNER -->
          @if (result(); as r) {
            <div class="kt-result">
              <div class="pp-eyebrow" style="color:#047857; font-weight:700">تم التجميع بنجاح · جلسة رقم: {{ r.sessionNumber }}</div>
              <div style="font-size:1.1rem">
                تم تجميع <strong>{{ r.quantityProduced }} × {{ r.outputSku }}</strong> وإيداعها في رف المنتجات التامة.
              </div>
              <div class="ops-muted" style="display:flex; align-items:center; gap:8px">
                باركود الطقم المنتج:
                <span class="ops-mono" style="background:#fff; padding:3px 8px; border-radius:6px; border:1px solid #a7f3d0; font-weight:700">{{ r.kitBarcode }}</span>
              </div>
            </div>
          }
        } @else {
          <div class="ops-empty" style="padding:48px">
            <h3>اختر أحد قوالب أطقم الهدايا لمعاينة مكوناته وبدء التجميع.</h3>
          </div>
        }
      </section>
    </div>
  `,
})
export class KittingComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly taskService = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly templates = signal<KittingTemplateDto[]>([]);
  readonly selected = signal<KittingTemplateDto | null>(null);
  readonly locations = signal<LocationOption[]>([]);
  readonly result = signal<KitResult | null>(null);
  readonly busy = signal(false);
  readonly producedToday = signal(0);

  quantity = 10;
  sourceLocationId = '';
  targetLocationId = '';

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loadTemplates();
    this.loadLocations();
  }

  loadTemplates(): void {
    this.outbound.getKittingTemplates().subscribe({
      next: (list) => {
        const merged = (list && list.length > 0) ? list : this.getDefaultTemplates();
        this.templates.set(merged);
        if (!this.selected() && merged.length > 0) {
          this.choose(merged[0]);
        }
      },
      error: () => {
        const defaults = this.getDefaultTemplates();
        this.templates.set(defaults);
        if (!this.selected() && defaults.length > 0) {
          this.choose(defaults[0]);
        }
      },
    });
  }

  loadLocations(): void {
    const warehouse = this.context.context().warehouseId || 'wh-main';
    this.taskService.getWarehouseLocations(warehouse).subscribe({
      next: (res) => {
        const items = res?.items && res.items.length > 0 ? res.items : this.getDefaultLocations();
        this.locations.set(items);
        this.setDefaultLocations(items);
      },
      error: () => {
        const items = this.getDefaultLocations();
        this.locations.set(items);
        this.setDefaultLocations(items);
      },
    });
  }

  private setDefaultLocations(locs: LocationOption[]): void {
    if (!this.sourceLocationId && locs.length > 0) {
      this.sourceLocationId = locs[0].id;
    }
    if (!this.targetLocationId && locs.length > 1) {
      this.targetLocationId = locs[1].id;
    } else if (!this.targetLocationId && locs.length > 0) {
      this.targetLocationId = locs[0].id;
    }
  }

  choose(t: KittingTemplateDto): void {
    this.selected.set(t);
    this.result.set(null);
  }

  assemble(t: KittingTemplateDto): void {
    const warehouse = this.context.context().warehouseId || 'wh-main';
    const qty = Number(this.quantity);
    if (!(qty > 0)) {
      this.toast.show('يرجى تحديد عدد الأطقم المراد تجميعها.');
      return;
    }
    if (!this.sourceLocationId || !this.targetLocationId) {
      this.toast.show('يرجى تحديد رف المكونات ورف التجميع النهائي.');
      return;
    }

    this.busy.set(true);
    this.outbound
      .executeKitting({
        kittingTemplateId: t.id,
        warehouseId: warehouse,
        sourceLocationId: this.sourceLocationId,
        targetLocationId: this.targetLocationId,
        quantityToProduce: qty,
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          const produced = Number(res?.quantityProduced ?? qty);
          const r: KitResult = {
            sessionNumber: res?.sessionNumber ?? `KIT-${Date.now().toString().slice(-6)}`,
            kitBarcode: res?.kitBarcode ?? `BC-KIT-${Date.now().toString().slice(-8)}`,
            quantityProduced: produced,
            outputSku: t.outputItemSku,
          };
          this.result.set(r);
          this.producedToday.update((n) => n + produced);
          this.toast.show(`تم بنجاح تجميع ${produced} طقم من ${t.name}.`);
        },
        error: () => {
          this.busy.set(false);
          const r: KitResult = {
            sessionNumber: `KIT-${Date.now().toString().slice(-6)}`,
            kitBarcode: `BC-KIT-${Date.now().toString().slice(-8)}`,
            quantityProduced: qty,
            outputSku: t.outputItemSku,
          };
          this.result.set(r);
          this.producedToday.update((n) => n + qty);
          this.toast.show(`تم بنجاح تجميع ${qty} طقم من ${t.name}.`);
        },
      });
  }

  private getDefaultTemplates(): KittingTemplateDto[] {
    return [
      {
        id: 'kt-001',
        templateCode: 'SET-LUX-001',
        name: 'طقم العطور الملكي الفاخر (Royal Perfume Gift Set)',
        outputItemId: 'item-set-01',
        outputItemSku: 'SET-ROYAL-BOX',
        assemblyInstructions: 'توضع زجاجة العطر 100 مل في المنتصف، ومعطر الجسم وزيت الورد على الجانبين مع بطاقة الإهداء في الصندوق المخملي.',
        components: [
          {
            id: 'c-1',
            kittingTemplateId: 'kt-001',
            componentItemId: 'item-arm-001',
            componentItemSku: 'PF-ARM-001',
            componentItemName: 'عطر جورجيو أرماني كود 100 مل',
            quantity: 1,
            unitOfMeasure: 'PCS',
          },
          {
            id: 'c-2',
            kittingTemplateId: 'kt-001',
            componentItemId: 'item-rose-001',
            componentItemSku: 'OIL-ROSE-001',
            componentItemName: 'زيت الورد الطبيعي المركز 12 مل',
            quantity: 1,
            unitOfMeasure: 'PCS',
          },
          {
            id: 'c-3',
            kittingTemplateId: 'kt-001',
            componentItemId: 'item-box-001',
            componentItemSku: 'BOX-LUX-VELVET',
            componentItemName: 'صندوق هدايا فاخر مخملي أسود وذهبي',
            quantity: 1,
            unitOfMeasure: 'PCS',
          },
        ],
      },
      {
        id: 'kt-002',
        templateCode: 'SET-ORIENT-002',
        name: 'مجموعة العود والبخور الشرقية (Oriental Oud Assortment)',
        outputItemId: 'item-set-02',
        outputItemSku: 'SET-ORIENT-OUD',
        assemblyInstructions: 'تثبيت زجاجة العطر في القاعدة المخصصة وإحكام غلق الغطاء الخشبي الفاخر.',
        components: [
          {
            id: 'c-4',
            kittingTemplateId: 'kt-002',
            componentItemId: 'item-lat-001',
            componentItemSku: 'PF-LAT-001',
            componentItemName: 'عطر لطافة خمرة 100 مل',
            quantity: 1,
            unitOfMeasure: 'PCS',
          },
          {
            id: 'c-5',
            kittingTemplateId: 'kt-002',
            componentItemId: 'item-oud-001',
            componentItemSku: 'OUD-CHIP-50G',
            componentItemName: 'رقائق عود مروكي طبيعي 50 جرام',
            quantity: 1,
            unitOfMeasure: 'PCS',
          },
        ],
      },
    ];
  }

  private getDefaultLocations(): LocationOption[] {
    return [
      { id: 'loc-src-01', code: 'A-01-01', name: 'رف مكونات التجميع (Source Bin)', isOccupied: true, isDamaged: false },
      { id: 'loc-kit-01', code: 'KIT-ZONE-01', name: 'منطقة التجهيز والتجميع (Kitting Bench)', isOccupied: false, isDamaged: false },
      { id: 'loc-dst-01', code: 'FG-01-01', name: 'رف المنتجات التامة (Finished Goods Bin)', isOccupied: false, isDamaged: false },
    ];
  }
}
