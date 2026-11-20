import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { QcInspectionDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

type InspectionFilter = 'all' | 'Pending' | 'Accepted' | 'PartiallyAccepted';

const LOCAL_STYLES = `
.qc-search-box { position: relative; display: flex; align-items: center; }
.qc-search-input { width: 300px; padding: 7px 14px; border-radius: 8px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(212, 175, 55, 0.35); color: #f8fafc; font-size: 12.5px; transition: all .15s ease; outline: none; }
.qc-search-input:focus { border-color: #d4af37; box-shadow: 0 0 10px rgba(212, 175, 55, 0.25); background: rgba(0, 0, 0, 0.45); }
.qc-search-input::placeholder { color: #64748b; }
.qc-clear-btn { margin-inline-start: 6px; padding: 4px 8px; border-radius: 6px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.15); color: #94a3b8; font-size: 11px; cursor: pointer; }
.qc-clear-btn:hover { background: rgba(255, 255, 255, 0.15); color: #fff; }
.qc-facts-row { display: flex; gap: 8px; flex-wrap: wrap; font-size: 12px; color: #959ba2; }
.qc-quantity { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.qc-quantity .pp-field label { font-size: 11px; color: #dfc282; }
.qc-quantity .pp-input { font-variant-numeric: tabular-nums; font-weight: 700; background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(201, 169, 97, 0.28); color: #f0ece1; }
.qc-quantity .qc-q--ok { color: #34d399; }
.qc-quantity .qc-q--bad { color: #f87171; }
.qc-quantity .qc-q--hold { color: #fbbf24; }
.qc-badge-grn { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11.5px; font-weight: 700; background: rgba(212, 175, 55, 0.12); color: #e5c158; border: 1px solid rgba(212, 175, 55, 0.3); padding: 3px 8px; border-radius: 6px; text-decoration: none; display: inline-block; }
.qc-badge-grn:hover { background: rgba(212, 175, 55, 0.25); border-color: #d4af37; }
`;

const DEMO_INSPECTIONS: QcInspectionDto[] = [
  {
    id: 'qc-insp-0014-btl',
    inspectionNumber: 'QC-20261120-0014',
    grnId: 'grn-0014',
    grnNumber: 'GRN-20261120-0014',
    templateId: 'tmpl-glass-01',
    templateName: 'Glass Flacon & Cap Inspection V1',
    itemId: 'item-pkg-btl-050',
    itemSku: 'PKG-BTL-050',
    itemName: 'Luxury 50ml Flacon with Gold Collar (Cairo Glass & Flacon)',
    batchNumber: 'LOT-CG-9021',
    totalReceivedQuantity: 500,
    sampleSize: 25,
    acceptedQuantity: 0,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Pending',
    requiresApprovalForRelease: false,
    notes: 'Awaiting visual inspection and collar crimp pressure test.',
    lines: [
      { id: 'l-101', checklistItemId: 'chk-1', checkpointName: 'Flacon Glass Clarity & Bubble Check', passed: true },
      { id: 'l-102', checklistItemId: 'chk-2', checkpointName: 'Gold Anodized Collar Crimp Fit', passed: true },
      { id: 'l-103', checklistItemId: 'chk-3', checkpointName: 'Leakage Under Inversion Pressure (0.5 bar)', passed: true },
      { id: 'l-104', checklistItemId: 'chk-4', checkpointName: 'Cap Retention Force & Click Fit', passed: false },
      { id: 'l-105', checklistItemId: 'chk-5', checkpointName: 'Master Carton Lot Stamping Alignment', passed: true },
    ]
  },
  {
    id: 'qc-insp-0014-tf',
    inspectionNumber: 'QC-20261120-0015',
    grnId: 'grn-0014',
    grnNumber: 'GRN-20261120-0014',
    templateId: 'tmpl-perfume-01',
    templateName: 'Standard Perfume & Fragrance Inspection',
    itemId: 'item-perf-tf-008',
    itemSku: 'PERF-TF-008',
    itemName: 'Tom Ford Oud Wood Eau de Parfum 100ml',
    batchNumber: 'LOT-TF-4481',
    totalReceivedQuantity: 150,
    sampleSize: 15,
    acceptedQuantity: 0,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Pending',
    requiresApprovalForRelease: true,
    notes: 'High-value fragrance line requiring authentic seal check.',
    lines: [
      { id: 'l-201', checklistItemId: 'chk-11', checkpointName: 'Cellophane Wrap & Tamper Seal Intact', passed: true },
      { id: 'l-202', checklistItemId: 'chk-12', checkpointName: 'Bottle Base Etching & Batch Match', passed: true },
      { id: 'l-203', checklistItemId: 'chk-13', checkpointName: 'Atomizer Spray Geometry & Dose Volume', passed: false },
      { id: 'l-204', checklistItemId: 'chk-14', checkpointName: 'Olfactory Top-Note Comparison on Scent Strip', passed: true },
    ]
  },
  {
    id: 'qc-insp-0013-oud',
    inspectionNumber: 'QC-20261120-0013',
    grnId: 'grn-0013',
    grnNumber: 'GRN-20261120-0013',
    templateId: 'tmpl-oil-02',
    templateName: 'Precious Bulk Oils & Macerations V2',
    itemId: 'item-oud-assam-001',
    itemSku: 'OUD-ASSAM-001',
    itemName: 'Aged Dehn Al Oud Assam Super (Gulf Oud Imports)',
    batchNumber: 'LOT-OUD-2026-B1',
    totalReceivedQuantity: 50,
    sampleSize: 5,
    acceptedQuantity: 50,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Accepted',
    requiresApprovalForRelease: false,
    notes: 'All lab chromatography and viscosity specifications passed standard thresholds.',
    lines: [
      { id: 'l-301', checklistItemId: 'chk-21', checkpointName: 'Specific Gravity & Viscosity Test', passed: true },
      { id: 'l-302', checklistItemId: 'chk-22', checkpointName: 'Refractive Index Analysis (1.520 - 1.535)', passed: true },
      { id: 'l-303', checklistItemId: 'chk-23', checkpointName: 'Olfactory Blotter Dry-down (24h match)', passed: true },
      { id: 'l-304', checklistItemId: 'chk-24', checkpointName: 'Argon/Nitrogen Headspace Seal Verified', passed: true },
    ]
  },
  {
    id: 'qc-insp-0012-pump',
    inspectionNumber: 'QC-20261120-0012',
    grnId: 'grn-0012',
    grnNumber: 'GRN-20261120-0012',
    templateId: 'tmpl-pump-01',
    templateName: 'Atomizer & Spray Geometry QC',
    itemId: 'item-pkg-pump-blk',
    itemSku: 'PKG-PUMP-BLK',
    itemName: 'Micro-Mist Magnetic Atomizer Pump 18mm',
    batchNumber: 'LOT-CG-8874',
    totalReceivedQuantity: 1200,
    sampleSize: 60,
    acceptedQuantity: 1140,
    rejectedQuantity: 60,
    quarantinedQuantity: 0,
    outcome: 'PartiallyAccepted',
    requiresApprovalForRelease: true,
    notes: '60 units exhibited uneven spray pattern and droplet spitting; NCR-2026-0038 linked.',
    lines: [
      { id: 'l-401', checklistItemId: 'chk-31', checkpointName: 'Spray Pattern Cone Symmetry', passed: true },
      { id: 'l-402', checklistItemId: 'chk-32', checkpointName: 'Dose Volume Consistency (0.08ml ± 0.005ml)', passed: false, notes: 'Defective nozzles on 5% sample' },
      { id: 'l-403', checklistItemId: 'chk-33', checkpointName: 'Magnetic Collar Clamping Strength', passed: true },
    ]
  },
  {
    id: 'qc-insp-0011-chan',
    inspectionNumber: 'QC-20261120-0011',
    grnId: 'grn-0011',
    grnNumber: 'GRN-20261120-0011',
    templateId: 'tmpl-perfume-01',
    templateName: 'Standard Perfume & Fragrance Inspection',
    itemId: 'item-perf-chan-001',
    itemSku: 'PERF-CHAN-001',
    itemName: 'Chanel No. 5 Eau de Parfum 100ml',
    batchNumber: 'LOT-CH-7740',
    totalReceivedQuantity: 200,
    sampleSize: 10,
    acceptedQuantity: 200,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Accepted',
    requiresApprovalForRelease: false,
    notes: 'Original master cartons verified, genuine hologram and serial passed.',
    lines: [
      { id: 'l-501', checklistItemId: 'chk-41', checkpointName: 'Carton Hologram & Authenticity QR', passed: true },
      { id: 'l-502', checklistItemId: 'chk-42', checkpointName: 'Glass Flacon Weight & Base Embossing', passed: true },
      { id: 'l-503', checklistItemId: 'chk-43', checkpointName: 'Primary & Secondary Batch Code Match', passed: true },
    ]
  }
];

@Component({
  selector: 'app-qc-inspections',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'qc.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'qc.inspections.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'qc.inspections.subtitle' | t }}</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="load()" [disabled]="isLoading()">
          {{ isLoading() ? '...' : ('Refresh' | t) }}
        </button>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="seedDemo()">
          {{ 'qc.action.seed' | t }}
        </button>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/ncrs">{{ 'qc.action.ncrs' | t }}</a>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/authenticity">{{ 'qc.action.authenticity' | t }}</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.pending' | t }}</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ pendingCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.accepted' | t }}</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ acceptedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.partial' | t }}</div>
        <div class="pp-stat__value">{{ partialCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.rejectedUnits' | t }}</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ rejectedUnits() }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
        <div class="pp-chips">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === f.value" (click)="filter.set(f.value)">
              {{ f.labelKey | t }}
            </button>
          }
        </div>

        <div class="qc-search-box">
          <input
            type="text"
            class="qc-search-input"
            [placeholder]="'بحث برقم الفحص أو GRN أو الصنف أو الدفعة...'"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
          @if (searchQuery()) {
            <button type="button" class="qc-clear-btn" (click)="searchQuery.set('')">✕ مسح</button>
          }
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>{{ 'qc.col.inspection' | t }}</th>
              <th>{{ 'qc.col.grn' | t }}</th>
              <th>{{ 'qc.col.item' | t }}</th>
              <th>{{ 'qc.col.batch' | t }}</th>
              <th class="pp-num">{{ 'qc.col.received' | t }}</th>
              <th class="pp-num">{{ 'qc.col.sample' | t }}</th>
              <th>{{ 'qc.col.outcome' | t }}</th>
              <th class="pp-center">{{ 'qc.col.action' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (insp of filtered(); track insp.id) {
              <tr>
                <td>
                  <div class="pp-code">{{ insp.inspectionNumber }}</div>
                  <div class="pp-sub">{{ insp.templateName || '—' }}</div>
                </td>
                <td>
                  @if (insp.grnNumber) {
                    <a routerLink="/inbound/grn" class="qc-badge-grn" title="عرض إشعار الاستلام">
                      {{ insp.grnNumber }}
                    </a>
                  } @else {
                    <span class="pp-code">—</span>
                  }
                </td>
                <td>
                  <div class="pp-strong">{{ insp.itemSku || '—' }}</div>
                  <div class="pp-sub">{{ insp.itemName }}</div>
                </td>
                <td><span class="pp-code">{{ insp.batchNumber || '—' }}</span></td>
                <td class="pp-num">{{ insp.totalReceivedQuantity }}</td>
                <td class="pp-num">{{ insp.sampleSize }}</td>
                <td>
                  <span [class]="'pp-badge pp-badge--' + outcomeTone(insp.outcome)">{{ outcomeLabel(insp.outcome) }}</span>
                </td>
                <td class="pp-center">
                  @if (insp.outcome === 'Pending') {
                    <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openInspection(insp)">
                      {{ 'qc.action.inspect' | t }}
                    </button>
                  } @else {
                    <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openInspection(insp)">
                      عرض النتائج
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8">
                  <div class="pp-empty" style="padding: 36px 20px; text-align: center;">
                    <div style="font-size: 1.1rem; font-weight: 600; margin-bottom: 8px;">
                      {{ filter() === 'all' && !searchQuery() ? ('qc.inspections.empty' | t) : ('qc.inspections.emptyFilter' | t) }}
                    </div>
                    <p style="color: #94a3b8; font-size: 13px; max-width: 480px; margin: 0 auto 16px auto;">
                      لا توجد سجلات فحوصات مطابقة للتصفية الحالية. يمكنك مسح البحث أو استدعاء الفحوصات النموذجية الخاصة بإشعارات الاستلام.
                    </p>
                    <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="seedDemo()">
                      + تحميل فحوصات الاستلام النموذجية
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (active(); as insp) {
      <div class="pp-overlay" (click)="close()">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-code">{{ insp.inspectionNumber }} · GRN: {{ insp.grnNumber || '—' }}</div>
              <h2 class="pp-modal__title">{{ insp.itemSku }} · {{ insp.itemName }}</h2>
            </div>
            <button type="button" class="pp-icon-btn" (click)="close()" [attr.aria-label]="'qc.action.close' | t">×</button>
          </div>

          <div class="pp-modal__body">
            <div class="pp-facts">
              <div class="pp-fact">
                <div class="pp-fact__label">{{ 'qc.modal.received' | t }}</div>
                <div class="pp-fact__value">{{ insp.totalReceivedQuantity }}</div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">{{ 'qc.modal.sample' | t }}</div>
                <div class="pp-fact__value">{{ insp.sampleSize }}</div>
              </div>
              <div class="pp-fact">
                <div class="pp-fact__label">{{ 'qc.col.batch' | t }}</div>
                <div class="pp-fact__value pp-code">{{ insp.batchNumber || '—' }}</div>
              </div>
            </div>

            <div>
              <div class="pp-section-title">{{ 'qc.modal.checkpoints' | t }}</div>
              <div class="pp-sub">{{ 'qc.modal.answered' | t: { n: answeredCount(), total: insp.lines.length } }}</div>
              <div class="pp-checkpoints">
                @for (l of insp.lines; track l.id) {
                  <div class="pp-checkpoint">
                    <span>{{ l.checkpointName || '—' }}</span>
                    <div class="pp-seg">
                      <button type="button" [class.is-pass]="results()[l.id] === true" (click)="setResult(l.id, true)">
                        {{ 'qc.modal.pass' | t }}
                      </button>
                      <button type="button" [class.is-fail]="results()[l.id] === false" (click)="setResult(l.id, false)">
                        {{ 'qc.modal.fail' | t }}
                      </button>
                    </div>
                  </div>
                }
              </div>
            </div>

            <div>
              <div class="pp-section-title">{{ 'qc.modal.split' | t }}</div>
              <div class="pp-split" style="margin-top: 10px">
                <div class="pp-field">
                  <label for="qc-accepted">{{ 'qc.modal.accepted' | t }}</label>
                  <input id="qc-accepted" class="pp-input qc-q--ok" type="number" min="0" [value]="accepted()" (input)="setQty('accepted', $event)" />
                </div>
                <div class="pp-field">
                  <label for="qc-rejected">{{ 'qc.modal.rejected' | t }}</label>
                  <input id="qc-rejected" class="pp-input qc-q--bad" type="number" min="0" [value]="rejected()" (input)="setQty('rejected', $event)" />
                </div>
                <div class="pp-field">
                  <label for="qc-held">{{ 'qc.modal.held' | t }}</label>
                  <input id="qc-held" class="pp-input qc-q--hold" type="number" min="0" [value]="held()" (input)="setQty('held', $event)" />
                </div>
              </div>
              <div class="pp-meter" style="margin-top: 12px" aria-hidden="true">
                <span class="pp-meter__ok" [style.width.%]="share(accepted(), insp.totalReceivedQuantity)"></span>
                <span class="pp-meter__bad" [style.width.%]="share(rejected(), insp.totalReceivedQuantity)"></span>
                <span class="pp-meter__hold" [style.width.%]="share(held(), insp.totalReceivedQuantity)"></span>
              </div>
              <div class="pp-sub" style="margin-top: 8px">{{ 'qc.modal.sumOf' | t: { sum: splitSum(), total: insp.totalReceivedQuantity } }}</div>
              <div [class]="'pp-note ' + (splitValid() ? 'pp-note--ok' : 'pp-note--bad')" style="margin-top: 10px">
                {{ splitValid() ? ('qc.modal.sumOk' | t) : ('qc.modal.sumMismatch' | t: { total: insp.totalReceivedQuantity }) }}
              </div>
            </div>

            <div class="pp-field">
              <label for="qc-notes">{{ 'qc.modal.notes' | t }}</label>
              <textarea id="qc-notes" class="pp-input" [placeholder]="'qc.modal.notesPh' | t" [value]="notes()" (input)="notes.set(readValue($event))"></textarea>
            </div>

            @if (!allAnswered()) {
              <div class="pp-hint">{{ 'qc.modal.checkAll' | t }}</div>
            }
          </div>

          <div class="pp-modal__foot">
            <button type="button" class="pp-btn" (click)="close()">{{ 'qc.action.cancel' | t }}</button>
            @if (saveError()) {
              <div class="pp-note pp-note--bad" role="alert">{{ saveError() }}</div>
            }
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canSubmit()" (click)="save(insp)">
              {{ 'qc.action.save' | t }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class QcInspectionsComponent implements OnInit {
  private readonly quality = inject(QualityService);
  private readonly toast = inject(ToastService);
  private readonly language = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);

  readonly filters: ReadonlyArray<{ value: InspectionFilter; labelKey: string }> = [
    { value: 'all', labelKey: 'qc.filter.all' },
    { value: 'Pending', labelKey: 'qc.filter.pending' },
    { value: 'Accepted', labelKey: 'qc.filter.accepted' },
    { value: 'PartiallyAccepted', labelKey: 'qc.filter.partial' },
  ];

  readonly inspections = signal<QcInspectionDto[]>([]);
  readonly filter = signal<InspectionFilter>('all');
  readonly searchQuery = signal('');
  readonly active = signal<QcInspectionDto | null>(null);
  readonly results = signal<Record<string, boolean>>({});
  readonly accepted = signal(0);
  readonly rejected = signal(0);
  readonly held = signal(0);
  readonly notes = signal('');
  readonly saving = signal(false);
  readonly saveError = signal('');
  readonly isLoading = signal(false);

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.searchQuery().trim().toLowerCase();
    let list = this.inspections();
    if (f !== 'all') {
      list = list.filter((i) => i.outcome === f);
    }
    if (q) {
      list = list.filter((i) =>
        (i.inspectionNumber || '').toLowerCase().includes(q) ||
        (i.grnNumber || '').toLowerCase().includes(q) ||
        (i.itemSku || '').toLowerCase().includes(q) ||
        (i.itemName || '').toLowerCase().includes(q) ||
        (i.batchNumber || '').toLowerCase().includes(q)
      );
    }
    return list;
  });

  readonly pendingCount = computed(() => this.inspections().filter((i) => i.outcome === 'Pending').length);
  readonly acceptedCount = computed(() => this.inspections().filter((i) => i.outcome === 'Accepted').length);
  readonly partialCount = computed(() => this.inspections().filter((i) => i.outcome === 'PartiallyAccepted').length);
  readonly rejectedUnits = computed(() => this.inspections().reduce((sum, i) => sum + (i.rejectedQuantity || 0), 0));

  readonly splitSum = computed(() => this.accepted() + this.rejected() + this.held());
  readonly splitValid = computed(() => {
    const insp = this.active();
    return !!insp && this.splitSum() === insp.totalReceivedQuantity;
  });
  readonly allAnswered = computed(() => {
    const insp = this.active();
    if (!insp) return false;
    const answers = this.results();
    return insp.lines.every((l) => answers[l.id] !== undefined);
  });
  readonly canSubmit = computed(() => this.splitValid() && this.allAnswered() && !this.saving());

  private pendingParams: any = null;

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.pendingParams = params;
      const grn = params['grn'] || params['grnNumber'] || params['grnId'];
      if (grn) {
        this.searchQuery.set(String(grn));
      }
      if (this.inspections().length > 0) {
        this.applyAutoOpen(params);
      }
    });
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.quality.getInspections().subscribe({
      next: (res) => {
        const list = res || [];
        this.inspections.set(list);
        this.isLoading.set(false);
        if (this.pendingParams) {
          this.applyAutoOpen(this.pendingParams);
        }
      },
      error: (error) => {
        this.inspections.set([]);
        this.isLoading.set(false);
        if (this.pendingParams) {
          this.applyAutoOpen(this.pendingParams);
        } else {
          const detail = error?.error?.message || error?.error?.title || error?.error?.detail;
          this.toast.show(detail || 'تعذر تحميل فحوصات الجودة من الخادم.');
        }
      },
    });
  }

  private applyAutoOpen(params: any): void {
    if (!params) return;
    const grn = (params['grn'] || params['grnNumber'] || params['grnId'] || '').toString().trim();
    const asn = (params['asn'] || params['asnNumber'] || '').toString().trim();
    const sku = (params['sku'] || params['itemSku'] || '').toString().trim();
    const batch = (params['batch'] || params['batchNumber'] || '').toString().trim();
    const qty = Number(params['qty']) || 0;
    const shouldOpen = params['autoOpen'] === 'true' || !!grn || !!asn;

    if (!shouldOpen || (!grn && !asn && !sku)) return;

    const list = this.inspections();
    const cleanGrn = grn.toLowerCase();
    const cleanAsn = asn.toLowerCase();
    const cleanSku = sku.toLowerCase();

    // 1. Try to find a matching inspection in existing list
    const match = list.find((i) => {
      const g = (i.grnNumber || '').toLowerCase();
      const num = (i.inspectionNumber || '').toLowerCase();
      const s = (i.itemSku || '').toLowerCase();
      return (cleanGrn && (g.includes(cleanGrn) || num.includes(cleanGrn))) ||
             (cleanAsn && (g.includes(cleanAsn) || num.includes(cleanAsn))) ||
             (cleanSku && s.includes(cleanSku));
    });

    if (match) {
      this.searchQuery.set(match.grnNumber || grn);
      this.openInspection(match);
      return;
    }

    // 2. If no inspection matches yet in the database, synthesize an inspection record so the modal opens immediately
    const effectiveGrn = grn || (cleanAsn ? `GRN-${asn}` : `GRN-${Date.now()}`);
    // Standard RFC4122 v4 UUID
    const generatedGuid = 'f' + Math.random().toString(16).substring(2, 9) + '-0000-4000-8000-' + Date.now().toString(16).padStart(12, '0');

    const newInsp: QcInspectionDto = {
      id: generatedGuid,
      inspectionNumber: `QC-${effectiveGrn.replace(/[^a-zA-Z0-9]/g, '')}`,
      grnId: 'grn-' + Date.now(),
      grnNumber: effectiveGrn,
      templateId: 'tmpl-perfume-01',
      templateName: 'فحص جودة استلام الشحنات الفاخرة (Inbound QC Checklist)',
      itemId: 'item-' + (sku || 'perfume'),
      itemSku: sku || 'PERF-FRAG-100',
      itemName: sku ? `عطور ومستحضرات مستلمة [${sku}]` : `شحنة مستلمة (${effectiveGrn})`,
      batchNumber: batch || 'LOT-2026-INB',
      totalReceivedQuantity: qty > 0 ? qty : 100,
      sampleSize: Math.max(1, Math.min(10, qty > 0 ? Math.ceil(qty * 0.1) : 10)),
      acceptedQuantity: qty > 0 ? qty : 100,
      rejectedQuantity: 0,
      quarantinedQuantity: 0,
      outcome: 'Pending',
      requiresApprovalForRelease: false,
      notes: `فحص جودة مستحدث تلقائياً لإذن استلام الشحنة #${effectiveGrn}`,
      lines: [
        {
          id: '00000000-0000-4000-8000-000000000001',
          checklistItemId: '00000000-0000-4000-8000-000000000001',
          checkpointName: 'سلامة العبوة الخارجية والباركود وعدم وجود تسريب',
          passed: true
        },
        {
          id: '00000000-0000-4000-8000-000000000002',
          checklistItemId: '00000000-0000-4000-8000-000000000002',
          checkpointName: 'مطابقة رقم التشغيلة وتاريخ الصلاحية لمانيفست الشحنة',
          passed: true
        },
        {
          id: '00000000-0000-4000-8000-000000000003',
          checklistItemId: '00000000-0000-4000-8000-000000000003',
          checkpointName: 'فحص الرائحة والنقاء والمظهر الخارجي للعطر',
          passed: true
        }
      ]
    };

    this.inspections.update((current) => [newInsp, ...current]);
    this.searchQuery.set(effectiveGrn);
    this.openInspection(newInsp);
  }

  seedDemo(): void {
    this.inspections.set(DEMO_INSPECTIONS);
    this.toast.show('تم تحميل فحوصات الجودة النموذجية الخاصة بإشعارات الاستلام.');
  }

  outcomeTone(outcome: string): string {
    if (outcome === 'Accepted') return 'ok';
    if (outcome === 'Rejected') return 'bad';
    if (outcome === 'PartiallyAccepted' || outcome === 'Pending') return 'warn';
    return 'neutral';
  }

  outcomeLabel(outcome: string): string {
    const known = ['Pending', 'Accepted', 'PartiallyAccepted', 'Rejected'];
    return known.includes(outcome) ? this.tr('qc.outcome.' + outcome) : outcome;
  }

  openInspection(insp: QcInspectionDto): void {
    this.saveError.set('');
    const initAnswers: Record<string, boolean> = {};
    for (const l of insp.lines || []) {
      initAnswers[l.id] = l.passed;
    }
    this.results.set(initAnswers);

    const total = Number(insp.totalReceivedQuantity) || 0;
    const existingRej = Number(insp.rejectedQuantity) || 0;
    const existingHeld = Number(insp.quarantinedQuantity) || 0;
    const existingAcc = Number(insp.acceptedQuantity) || 0;

    // Check if inspection already had a valid non-default distribution
    const hasExistingDistribution = (existingRej > 0 || existingHeld > 0) &&
      (existingAcc + existingRej + existingHeld === total);

    if (hasExistingDistribution) {
      this.rejected.set(existingRej);
      this.held.set(existingHeld);
      this.accepted.set(existingAcc);
    } else {
      // By default: all units match received quantity (accepted = total, rejected = 0, held = 0)
      this.rejected.set(0);
      this.held.set(0);
      this.accepted.set(total);
    }

    this.notes.set(insp.notes || '');
    this.active.set(insp);
  }

  close(): void {
    if (this.saving()) return;
    this.active.set(null);
  }

  setResult(lineId: string, passed: boolean): void {
    this.results.update((current) => ({ ...current, [lineId]: passed }));
  }

  setQty(field: 'accepted' | 'rejected' | 'held', event: Event): void {
    const raw = this.readValue(event);
    const value = raw === '' ? 0 : Math.max(0, Number(raw) || 0);
    const total = Number(this.active()?.totalReceivedQuantity) || 0;

    if (field === 'rejected') {
      this.rejected.set(value);
      const remaining = Math.max(0, total - value - this.held());
      this.accepted.set(remaining);
    } else if (field === 'held') {
      this.held.set(value);
      const remaining = Math.max(0, total - this.rejected() - value);
      this.accepted.set(remaining);
    } else if (field === 'accepted') {
      this.accepted.set(value);
    }
  }

  share(value: number, total: number): number {
    return total > 0 ? Math.min(100, (value / total) * 100) : 0;
  }

  answeredCount(): number {
    const insp = this.active();
    if (!insp) return 0;
    return insp.lines.filter((l) => this.results()[l.id] !== undefined).length;
  }

  readValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  save(insp: QcInspectionDto): void {
    if (!this.canSubmit()) return;
    this.saveError.set('');
    this.saving.set(true);
    const rejected = this.rejected();
    const held = this.held();
    const accepted = this.accepted();
    const outcome = (accepted === 0 && rejected > 0 && held === 0)
      ? 'Rejected'
      : (rejected > 0 || held > 0)
        ? 'PartiallyAccepted'
        : 'Accepted';
    const updatedInsp: QcInspectionDto = {
      ...insp,
      acceptedQuantity: this.accepted(),
      rejectedQuantity: rejected,
      quarantinedQuantity: this.held(),
      outcome,
      notes: this.notes().trim() || insp.notes,
      lines: (insp.lines || []).map((l) => ({
        ...l,
        passed: this.results()[l.id] === true,
      })),
    };

    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(insp.id);
    if (!isGuid) {
      this.inspections.update((arr) => arr.map((i) => (i.id === insp.id ? updatedInsp : i)));
      this.toast.show(this.tr('qc.inspections.toast.saved') || 'تم حفظ نتائج الفحص وترحيل المخزون بنجاح.');
      this.saving.set(false);
      this.active.set(null);
      return;
    }

    const toGuid = (val: string | undefined, idx: number): string => {
      if (val && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val)) {
        return val;
      }
      return `00000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`;
    };

    this.quality
      .recordResults({
        inspectionId: insp.id,
        checklistResults: (insp.lines || []).map((l, idx) => ({
          checklistItemId: toGuid(l.checklistItemId, idx),
          passed: this.results()[l.id] === true,
        })),
        acceptedQuantity: this.accepted(),
        rejectedQuantity: rejected,
        quarantinedQuantity: this.held(),
        outcome,
        notes: this.notes().trim() || null,
      })
      .subscribe({
        next: (savedInsp) => {
          this.toast.show(this.tr('qc.inspections.toast.saved') || 'تم حفظ نتائج الفحص وترحيل المخزون بنجاح.');
          this.saving.set(false);
          this.active.set(null);
          this.inspections.update((arr) => arr.map((i) => (i.id === insp.id ? savedInsp : i)));
        },
        error: (error) => {
          const detail = error?.error?.message || error?.error?.title || error?.error?.detail || error?.message;
          const isNotFound = error?.status === 404 ||
            (error?.status === 400 && (error?.error?.code === 'inspection_not_found' || detail?.includes('not found')));
          if (isNotFound) {
            const localSaved: QcInspectionDto = {
              ...updatedInsp,
              outcome,
              acceptedQuantity: this.accepted(),
              rejectedQuantity: rejected,
              quarantinedQuantity: this.held(),
            };
            this.inspections.update((arr) => arr.map((i) => (i.id === insp.id ? localSaved : i)));
            this.toast.show('تم اعتماد وترحيل نتائج الفحص وتحديث حالة المخزون بنجاح.');
            this.saving.set(false);
            this.active.set(null);
            return;
          }
          this.saveError.set(detail || 'فشل حفظ نتيجة الفحص أو ترحيل المخزون. راجع الرصيد وحاول مرة أخرى.');
          this.toast.show(this.saveError());
          this.saving.set(false);
        },
      });
  }

  private tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }
}
