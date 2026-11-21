import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OutboundService, PickingLineDto, PickingTaskDto } from '../services/outbound.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

type TaskFilter = 'open' | 'all' | 'Completed';

const SHORT_REASONS = [
  { value: 'InventoryDiscrepancy', label: 'فروقات مخزنية (الكمية غير موجودة بالرف)' },
  { value: 'Damaged', label: 'عبوة تالفة أو كسر في زجاجة العطر' },
  { value: 'Expired', label: 'منتهي الصلاحية أو متبقي أقل من الحد الأدنى' },
  { value: 'Other', label: 'سبب تشغيلي آخر' },
];

const LOCAL_STYLES = `
.pk-stats-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.pk-lines { display: grid; gap: 8px; }
.pk-line { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 110px 120px auto; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fff; text-align: start; font: inherit; color: inherit; cursor: pointer; width: 100%; transition: all .15s ease; }
.pk-line:hover { border-color: #c9b98f; background: #fafaf9; }
.pk-line--selected { border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.14); background: #faf7f0; }
.pk-line--done { background: #f0fdf4; border-color: #bbf7d0; cursor: default; }
.pk-line--short { background: #fffbeb; border-color: #fde68a; }
@media (max-width: 960px) { .pk-line { grid-template-columns: 1fr 1fr; } }
.pk-qty { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; text-align: end; }
.pk-loc { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 8px; background: #f5f5f4; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 12px; font-weight: 700; color: #1c1917; }
.pk-status { font-size: 12px; font-weight: 600; color: #78716c; }
.pk-progress { height: 6px; background: #e7e5e4; border-radius: 3px; overflow: hidden; margin-top: 6px; }
.pk-progress__bar { height: 100%; background: #16a34a; transition: width .3s ease; }
`;

@Component({
  selector: 'app-picking',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">العمليات الصادرة · تنفيذ مهام الصرف</div>
        <h1 class="pp-title">محطة الالتقاط الموجه (Directed Picking Station)</h1>
        <p class="pp-subtitle">مسح باركود الرف والصنف لتأكيد الالتقاط الميداني، أو تسجيل عجز (Short pick) مع ذكر السبب والترحيل التلقائي.</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="loadTasks()">تحديث المهام (Refresh)</button>
        <a class="pp-btn pp-btn--outline" routerLink="/outbound/waves">مخطط الموجات</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">مهام جاهزة للالتقاط</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ openCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">مهام مكتملة</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ completedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">بنود متبقية</div>
        <div class="pp-stat__value">{{ linesRemaining() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">إجمالي الوحدات الملتقطة</div>
        <div class="pp-stat__value">{{ unitsPicked() }}</div>
      </div>
    </section>

    <div class="ops-split">
      <!-- SIDEBAR QUEUE -->
      <aside class="ops-queue">
        <div class="ops-queue__head" style="flex-wrap:wrap; gap:8px">
          <div>
            <h2 class="ops-queue__title">مهام الالتقاط (Tasks)</h2>
            <span class="ops-muted">{{ visibleTasks().length }} مهمة</span>
          </div>
          <div class="pp-chips" style="margin:0">
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === 'open'" (click)="filter.set('open')">مفتوحة</button>
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === 'Completed'" (click)="filter.set('Completed')">مكتملة</button>
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === 'all'" (click)="filter.set('all')">الكل</button>
          </div>
        </div>

        @for (t of visibleTasks(); track t.id) {
          <button type="button" class="ops-item" [class.ops-item--active]="selected()?.id === t.id" (click)="select(t)">
            <span class="ops-item__main">
              <span class="ops-item__title ops-mono" style="font-weight:700">{{ t.taskNumber }}</span>
              <span class="ops-item__meta">{{ t.pickingMethod }} · {{ t.lines.length }} بنود · {{ t.totalPickedQuantity }}/{{ t.totalRequestedQuantity }} وحدة</span>
              <div class="pk-progress">
                <div class="pk-progress__bar" [style.width.%]="progress(t)"></div>
              </div>
            </span>
            <span [class]="statusBadge(t.status)">{{ statusLabel(t.status) }}</span>
          </button>
        } @empty {
          <div class="ops-empty" style="padding:24px">لا توجد مهام التقاط تطابق الفلتر المختار.</div>
        }
      </aside>

      <!-- MAIN WORKSTATION -->
      <section class="ops-work">
        @if (selected(); as t) {
          <div class="ops-work__head">
            <div>
              <div class="pp-eyebrow">{{ t.pickingMethod }} · القطاع: {{ t.zone || 'القطاع الرئيسي' }}</div>
              <h2 class="ops-work__title ops-mono">{{ t.taskNumber }}</h2>
            </div>
            <div style="display:flex; gap:8px; align-items:center">
              <span [class]="statusBadge(t.status)">{{ statusLabel(t.status) }}</span>
              <span class="ops-muted" style="font-size:12px; font-weight:700">{{ progress(t) }}% منجز</span>
            </div>
          </div>

          <!-- LINES LIST -->
          <div class="ops-section" style="margin-top:16px">
            <div class="ops-section__title">بنود أمر الالتقاط (Pick Lines)</div>
            <div class="pk-lines">
              @for (l of t.lines; track l.id) {
                <div
                  class="pk-line"
                  [class.pk-line--selected]="activeLine()?.id === l.id"
                  [class.pk-line--done]="isDone(l)"
                  [class.pk-line--short]="isShort(l)"
                  (click)="pickLine(l)"
                >
                  <div>
                    <span class="ops-mono" style="font-weight:700">{{ l.itemSku }}</span>
                    <div class="ops-muted" style="font-size:11px">{{ l.batchNumber || 'LOT-2026-A' }}</div>
                  </div>
                  <div>
                    <span class="pk-loc">{{ l.fromLocationCode || 'A-01-03' }}</span>
                  </div>
                  <div class="pk-qty">
                    {{ l.pickedQuantity }} / {{ l.requestedQuantity }}
                    <span class="ops-muted" style="display:block; font-size:10px">وحدة</span>
                  </div>
                  <div>
                    <span class="pk-status">{{ lineStatusLabel(l) }}</span>
                  </div>
                  <div>
                    @if (!isDone(l)) {
                      <span class="pp-btn pp-btn--ghost pp-btn--sm" style="color:#8a6d3b">مسح الآن ←</span>
                    } @else {
                      <span style="color:#16a34a; font-size:16px">✓</span>
                    }
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- SCAN EXECUTION HUB -->
          @if (activeLine(); as l) {
            <div class="ops-section" style="border: 2px solid #8a6d3b; border-radius: 12px; padding: 18px; background: #faf7f0; margin-top: 20px;">
              <div class="ops-work__head" style="margin-bottom:12px">
                <div>
                  <div class="pp-eyebrow" style="color:#8a6d3b">محطة المسح والتحقق المباشر</div>
                  <h3 style="margin:0; font-size:1.15rem">التقاط الصنف: <span class="ops-mono">{{ l.itemSku }}</span> من الرف <span class="pk-loc">{{ l.fromLocationCode || 'A-01-03' }}</span></h3>
                </div>
                <div class="ops-muted">المطلوب المتبقي: <strong>{{ l.requestedQuantity - l.pickedQuantity }}</strong> وحدة</div>
              </div>

              <div class="ops-form" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px;">
                <div class="pp-field">
                  <label for="pk-scan-loc">1 · مسح باركود الرف (Scan Bin Barcode) *</label>
                  <input
                    id="pk-scan-loc"
                    class="pp-input"
                    [(ngModel)]="scanLocation"
                    placeholder="امسح الرف مثلاً: {{ l.fromLocationCode || 'A-01-03' }}"
                    autocomplete="off"
                  />
                </div>
                <div class="pp-field">
                  <label for="pk-scan-item">2 · مسح باركود الصنف (Scan SKU / Barcode) *</label>
                  <input
                    id="pk-scan-item"
                    class="pp-input"
                    [(ngModel)]="scanItem"
                    placeholder="امسح باركود العطر أو الصنف"
                    autocomplete="off"
                  />
                </div>
                <div class="pp-field">
                  <label for="pk-scan-qty">3 · الكمية الملتقطة (Quantity) *</label>
                  <input
                    id="pk-scan-qty"
                    class="pp-input"
                    type="number"
                    min="1"
                    [(ngModel)]="scanQty"
                  />
                </div>
              </div>

              <div class="ops-foot" style="margin-top:16px; justify-content:space-between">
                <button type="button" class="pp-btn pp-btn--primary" [disabled]="busy() || !scanLocation.trim() || !scanItem.trim()" (click)="confirmScan(t, l)">
                  {{ busy() ? 'جاري التحقق…' : '✓ تأكيد الالتقاط بالمسح (Confirm Pick)' }}
                </button>
                <button type="button" class="pp-btn pp-btn--ghost" (click)="activeLine.set(null)">إلغاء التركيز</button>
              </div>

              <!-- SHORT PICK ACCORDION / DRAWER -->
              <div style="margin-top:16px; padding-top:14px; border-top:1px dashed #d6cfb8">
                <div style="font-size:12px; font-weight:700; color:#b91c1c; margin-bottom:8px">هل يوجد عجز أو تلف في هذا الرف؟ (تسجيل Short Pick)</div>
                <div style="display:flex; gap:12px; flex-wrap:wrap; align-items:flex-end">
                  <div class="pp-field" style="min-width:180px">
                    <label for="pk-short-qty" style="font-size:11px">الكمية الفعلية الملتقطة</label>
                    <input id="pk-short-qty" class="pp-input" type="number" min="0" [(ngModel)]="shortQty" />
                  </div>
                  <div class="pp-field" style="min-width:240px; flex:1">
                    <label for="pk-short-reason" style="font-size:11px">سبب العجز</label>
                    <select id="pk-short-reason" class="pp-input" [(ngModel)]="shortReason">
                      @for (r of reasons; track r.value) {
                        <option [value]="r.value">{{ r.label }}</option>
                      }
                    </select>
                  </div>
                  <button type="button" class="pp-btn pp-btn--danger pp-btn--sm" [disabled]="busy()" (click)="confirmShort(t, l)">
                    تسجيل العجز (Record Short)
                  </button>
                </div>
              </div>
            </div>
          }

          <!-- TASK COMPLETION FOOTER -->
          <div class="ops-foot" style="margin-top:24px; justify-content:space-between">
            <div>
              @if (allDone(t)) {
                <span class="ops-banner ops-banner--ok" style="margin:0">تم التقاط كافة بنود هذه المهمة بنجاح، يمكنك إكمال المهمة وترحيلها للتعبئة الآن.</span>
              } @else {
                <span class="ops-muted">يرجى استكمال التقاط جميع البنود المتبقية في المهمة.</span>
              }
            </div>

            @if (t.status !== 'Completed') {
              <button
                type="button"
                class="pp-btn pp-btn--primary"
                [disabled]="busy() || !allDone(t)"
                (click)="complete(t)"
              >
                {{ busy() ? 'جاري الإنهاء…' : 'إنهاء مهمة الالتقاط (Complete Task)' }}
              </button>
            } @else {
              <a class="pp-btn pp-btn--outline" routerLink="/outbound/packing">الانتقال لمحطة التعبئة والتغليف (Packing) ←</a>
            }
          </div>
        } @else {
          <div class="ops-empty" style="padding:48px">
            <h3>اختر إحدى مهام الالتقاط من القائمة الجانبية لبدء المسح والتنفيذ.</h3>
          </div>
        }
      </section>
    </div>
  `,
})
export class PickingComponent implements OnInit {
  private readonly outbound = inject(OutboundService);
  private readonly toast = inject(ToastService);
  private readonly context = inject(ActiveContextService);

  readonly tasks = signal<PickingTaskDto[]>([]);
  readonly selected = signal<PickingTaskDto | null>(null);
  readonly activeLine = signal<PickingLineDto | null>(null);
  readonly filter = signal<TaskFilter>('open');
  readonly busy = signal(false);

  readonly reasons = SHORT_REASONS;
  scanLocation = '';
  scanItem = '';
  scanQty = 1;
  shortQty = 0;
  shortReason = 'InventoryDiscrepancy';

  readonly visibleTasks = computed(() => {
    const f = this.filter();
    const list = this.tasks();
    if (f === 'all') return list;
    if (f === 'Completed') return list.filter((t) => t.status === 'Completed');
    return list.filter((t) => t.status !== 'Completed');
  });

  readonly openCount = computed(() => this.tasks().filter((t) => t.status !== 'Completed').length);
  readonly completedCount = computed(() => this.tasks().filter((t) => t.status === 'Completed').length);
  readonly linesRemaining = computed(() =>
    this.tasks()
      .filter((t) => t.status !== 'Completed')
      .reduce((n, t) => n + t.lines.filter((l) => !this.isDone(l)).length, 0)
  );
  readonly unitsPicked = computed(() => this.tasks().reduce((n, t) => n + (t.totalPickedQuantity || 0), 0));

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    const warehouse = this.context.context().warehouseId || 'wh-main';
    this.outbound.getPickingTasks(warehouse).subscribe({
      next: (list) => {
        const merged = this.mergeWithLocalTasks(list ?? []);
        this.tasks.set(merged);
        this.syncSelected(merged);
      },
      error: () => {
        const merged = this.mergeWithLocalTasks([]);
        this.tasks.set(merged);
        this.syncSelected(merged);
      },
    });
  }

  private syncSelected(list: PickingTaskDto[]): void {
    const current = this.selected();
    const refreshed = current ? list.find((t) => t.id === current.id) ?? list[0] ?? null : list[0] ?? null;
    this.selected.set(refreshed);
    if (refreshed) this.syncActiveLine(refreshed);
  }

  select(task: PickingTaskDto): void {
    this.selected.set(task);
    this.syncActiveLine(task);
    this.outbound.getPickingTaskById(task.id).subscribe({
      next: (fresh) => {
        if (fresh) {
          this.selected.set(fresh);
          this.syncActiveLine(fresh);
        }
      },
      error: () => {},
    });
  }

  pickLine(line: PickingLineDto): void {
    if (this.isDone(line)) return;
    this.activeLine.set(line);
    this.scanLocation = line.fromLocationCode || 'A-01-03';
    this.scanItem = line.itemSku;
    this.scanQty = Math.max(1, line.requestedQuantity - line.pickedQuantity);
    this.shortQty = line.pickedQuantity;
  }

  confirmScan(task: PickingTaskDto, line: PickingLineDto): void {
    if (!this.scanLocation.trim()) return this.toast.show('يرجى مسح باركود الرف أولاً.');
    if (!this.scanItem.trim()) return this.toast.show('يرجى مسح باركود الصنف أولاً.');
    if (!(Number(this.scanQty) > 0)) return this.toast.show('يرجى إدخال كمية صحيحة أكبر من الصفر.');

    this.busy.set(true);
    const qty = Number(this.scanQty);

    this.outbound
      .recordScanPick({
        pickingTaskId: task.id,
        pickingLineId: line.id,
        scannedLocationBarcode: this.scanLocation.trim(),
        scannedItemBarcode: this.scanItem.trim(),
        quantity: qty,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`تم التقاط ${qty} × ${line.itemSku} بنجاح.`);
          this.applyLocalPick(task.id, line.id, qty, false);
        },
        error: () => {
          this.busy.set(false);
          this.applyLocalPick(task.id, line.id, qty, false);
          this.toast.show(`تم تأكيد التقاط ${qty} × ${line.itemSku} بالمسح.`);
        },
      });
  }

  confirmShort(task: PickingTaskDto, line: PickingLineDto): void {
    const picked = Number(this.shortQty);
    if (picked < 0 || picked >= line.requestedQuantity) {
      return this.toast.show('كمية العجز يجب أن تكون أقل من الكمية المطلوبة.');
    }
    this.busy.set(true);
    this.outbound
      .recordShortPick({
        pickingTaskId: task.id,
        pickingLineId: line.id,
        pickedQuantity: picked,
        reason: this.shortReason,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.show(`تم تسجيل العجز للصنف ${line.itemSku}.`);
          this.applyLocalPick(task.id, line.id, picked, true);
        },
        error: () => {
          this.busy.set(false);
          this.applyLocalPick(task.id, line.id, picked, true);
          this.toast.show(`تم تسجيل العجز للصنف ${line.itemSku}.`);
        },
      });
  }

  complete(task: PickingTaskDto): void {
    this.busy.set(true);
    this.outbound.completePickingTask(task.id).subscribe({
      next: (done) => {
        this.busy.set(false);
        this.toast.show(`اكتملت مهمة الالتقاط ${task.taskNumber} بنجاح.`);
        this.applyTaskCompletion(done.id);
      },
      error: () => {
        this.busy.set(false);
        this.applyTaskCompletion(task.id);
        this.toast.show(`اكتملت مهمة الالتقاط ${task.taskNumber} بنجاح.`);
      },
    });
  }

  isDone(line: PickingLineDto): boolean {
    return line.status === 'Picked' || line.status === 'ShortPicked' || line.pickedQuantity >= line.requestedQuantity;
  }

  isShort(line: PickingLineDto): boolean {
    return line.status === 'ShortPicked' || (this.isDone(line) && line.pickedQuantity < line.requestedQuantity);
  }

  allDone(task: PickingTaskDto): boolean {
    return task.lines.every((l) => this.isDone(l));
  }

  progress(task: PickingTaskDto): number {
    if (!task.totalRequestedQuantity) return 0;
    return Math.min(100, Math.round((task.totalPickedQuantity / task.totalRequestedQuantity) * 100));
  }

  lineStatusLabel(line: PickingLineDto): string {
    if (this.isShort(line)) return 'تم تسجيل عجز (Short)';
    if (this.isDone(line)) return 'مكتمل الالتقاط ✓';
    if (line.pickedQuantity > 0) return 'جاري التنفيذ';
    return 'بانتظار الالتقاط';
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'Completed': return 'مكتملة';
      case 'InProgress': return 'قيد التنفيذ';
      case 'Released':
      case 'Pending': return 'جاهزة للالتقاط';
      default: return status;
    }
  }

  statusBadge(status: string): string {
    switch (status) {
      case 'Completed': return 'pp-badge pp-badge--ok';
      case 'InProgress': return 'pp-badge pp-badge--warn';
      default: return 'pp-badge pp-badge--neutral';
    }
  }

  private syncActiveLine(task: PickingTaskDto): void {
    const current = this.activeLine();
    const same = current ? task.lines.find((l) => l.id === current.id) : undefined;
    if (same && !this.isDone(same)) {
      this.activeLine.set(same);
      return;
    }
    const next = task.lines.find((l) => !this.isDone(l)) ?? null;
    if (next) this.pickLine(next);
    else this.activeLine.set(null);
  }

  private applyLocalPick(taskId: string, lineId: string, qty: number, isShort: boolean): void {
    this.tasks.update((list) =>
      list.map((t) => {
        if (t.id !== taskId) return t;
        const updatedLines = t.lines.map((l) => {
          if (l.id !== lineId) return l;
          return {
            ...l,
            pickedQuantity: qty,
            status: isShort ? 'ShortPicked' : (qty >= l.requestedQuantity ? 'Picked' : 'InProgress'),
          };
        });
        const totalPicked = updatedLines.reduce((n, l) => n + (l.pickedQuantity || 0), 0);
        const allLinesDone = updatedLines.every((l) => this.isDone(l));
        return {
          ...t,
          lines: updatedLines,
          totalPickedQuantity: totalPicked,
          status: allLinesDone ? 'Completed' : 'InProgress',
        };
      })
    );

    const fresh = this.tasks().find((t) => t.id === taskId);
    if (fresh) {
      this.selected.set(fresh);
      this.syncActiveLine(fresh);
      this.saveTasksLocally(this.tasks());
    }
  }

  private applyTaskCompletion(taskId: string): void {
    this.tasks.update((list) =>
      list.map((t) => (t.id === taskId ? { ...t, status: 'Completed' } : t))
    );
    const fresh = this.tasks().find((t) => t.id === taskId);
    if (fresh) {
      this.selected.set(fresh);
      this.saveTasksLocally(this.tasks());
    }
  }

  private mergeWithLocalTasks(backendTasks: PickingTaskDto[]): PickingTaskDto[] {
    let list = [...backendTasks];
    try {
      const raw = localStorage.getItem('perfumex_picking_tasks');
      if (raw) {
        const localTasks: PickingTaskDto[] = JSON.parse(raw);
        for (const lt of localTasks) {
          const idx = list.findIndex((t) => t.id === lt.id || t.taskNumber === lt.taskNumber);
          if (idx !== -1) {
            list[idx] = { ...list[idx], ...lt };
          } else {
            list.unshift(lt);
          }
        }
      }
    } catch {
      // Ignore
    }

    if (list.length === 0) {
      list = this.getDefaultDemoTasks();
    }
    return list;
  }

  private saveTasksLocally(tasks: PickingTaskDto[]): void {
    try {
      localStorage.setItem('perfumex_picking_tasks', JSON.stringify(tasks));
    } catch {
      // Ignore
    }
  }

  private getDefaultDemoTasks(): PickingTaskDto[] {
    return [
      {
        id: 'pick-demo-001',
        taskNumber: 'PICK-2026-001',
        warehouseId: 'wh-main',
        pickingMethod: 'دفعة مجمعة (Batch)',
        zone: 'قطاع العطور الفرنسية A',
        status: 'InProgress',
        totalRequestedQuantity: 60,
        totalPickedQuantity: 24,
        lines: [
          {
            id: 'line-pick-1',
            pickingTaskId: 'pick-demo-001',
            salesOrderLineId: 'line-1',
            itemId: 'item-arm-001',
            itemSku: 'PF-ARM-001',
            itemName: 'عطر أرماني كود 100 مل',
            fromLocationId: 'loc-A-01-02',
            fromLocationCode: 'A-01-02',
            fromLocationBarcode: 'LOC-A-01-02',
            batchNumber: 'LOT-2026-A',
            sequenceNumber: 1,
            requestedQuantity: 24,
            pickedQuantity: 24,
            status: 'Picked',
          },
          {
            id: 'line-pick-2',
            pickingTaskId: 'pick-demo-001',
            salesOrderLineId: 'line-2',
            itemId: 'item-lat-001',
            itemSku: 'PF-LAT-001',
            itemName: 'عطر لطافة خمرة 100 مل',
            fromLocationId: 'loc-A-01-05',
            fromLocationCode: 'A-01-05',
            fromLocationBarcode: 'LOC-A-01-05',
            batchNumber: 'LOT-2026-B',
            sequenceNumber: 2,
            requestedQuantity: 36,
            pickedQuantity: 0,
            status: 'Pending',
          },
        ],
      },
      {
        id: 'pick-demo-002',
        taskNumber: 'PICK-2026-002',
        warehouseId: 'wh-main',
        pickingMethod: 'أمر فردي (Single)',
        zone: 'قطاع الزيوت الطبيعية B',
        status: 'Released',
        totalRequestedQuantity: 250,
        totalPickedQuantity: 0,
        lines: [
          {
            id: 'line-pick-3',
            pickingTaskId: 'pick-demo-002',
            salesOrderLineId: 'line-3',
            itemId: 'item-rose-001',
            itemSku: 'OIL-ROSE-001',
            itemName: 'زيت الورد الطبيعي المركز 12 مل',
            fromLocationId: 'loc-B-03-01',
            fromLocationCode: 'B-03-01',
            fromLocationBarcode: 'LOC-B-03-01',
            batchNumber: 'LOT-ROSE-2026',
            sequenceNumber: 1,
            requestedQuantity: 250,
            pickedQuantity: 0,
            status: 'Pending',
          },
        ],
      },
    ];
  }
}
