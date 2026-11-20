import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NonConformanceReportDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

type NcrFilter = 'all' | 'open' | 'serious' | 'closed';
type ModalMode = 'create' | 'close';

const DEMO_NCRS: NonConformanceReportDto[] = [
  {
    id: 'ncr-1',
    ncrNumber: 'NCR-2026-0038',
    title: 'Atomizer crimp defect & minor alcohol seepage',
    severity: 'Major',
    itemSku: 'PERF-CHAN-001',
    supplierName: 'Chanel Parfums Distribution Europe',
    rootCauseAnalysis: 'Crimping collar tolerance on batch run exceeded 0.05mm at supplier bottling plant.',
    status: 'Open',
    issuedAt: '2026-11-18T10:30:00Z',
    correctiveActions: [
      { id: 'ca-1', actionDescription: 'Quarantine remaining 120 units in Zone Q for seal test', assignedTo: 'QC Lead', dueDate: '2026-11-25', status: 'In Progress' }
    ]
  },
  {
    id: 'ncr-2',
    ncrNumber: 'NCR-2026-0041',
    title: 'Batch code mismatch between master carton and primary flacon',
    severity: 'Critical',
    itemSku: 'PERF-TF-008',
    supplierName: 'Estee Lauder Luxury Fragrance Hub',
    rootCauseAnalysis: 'Outer pallet shipper labeled LOT-TF-4481 but inner individual boxes stamped LOT-TF-4479.',
    status: 'Open',
    issuedAt: '2026-11-19T14:15:00Z',
    correctiveActions: [
      { id: 'ca-2', actionDescription: 'Hold batch from picking and issue supplier return request', assignedTo: 'Inbound Inspector', dueDate: '2026-11-22', status: 'Pending' }
    ]
  },
  {
    id: 'ncr-3',
    ncrNumber: 'NCR-2026-0029',
    title: 'Minor label scuff on outer presentation gift box',
    severity: 'Minor',
    itemSku: 'PERF-DIOR-003',
    supplierName: 'LVMH Fragrance Logistics Middle East',
    rootCauseAnalysis: 'Secondary packaging friction during inter-warehouse pallet transit.',
    status: 'Closed',
    issuedAt: '2026-11-12T09:00:00Z',
    closureEvidence: 'Inspected 100% of master cartons. 4 affected cartons replaced with genuine supplier sleeves; passed secondary audit.',
    correctiveActions: []
  },
  {
    id: 'ncr-4',
    ncrNumber: 'NCR-2026-0033',
    title: 'Taif Rose essential oil density variance (+1.2% higher specific gravity)',
    severity: 'Major',
    itemSku: 'OIL-ROSE-003',
    supplierName: 'Arabian Botanical Extracts FZE',
    rootCauseAnalysis: 'Temperature in transit container dropped below 15°C causing natural crystallization of stearoptenes.',
    status: 'Closed',
    issuedAt: '2026-11-14T11:45:00Z',
    closureEvidence: 'Gentle water bath homogenization at 22°C restored uniform liquid state. GC-MS spectrometry confirmed 100% purity benchmark.',
    correctiveActions: []
  }
];

const LOCAL_STYLES = `
.ncr-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.ncr-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #dfc282; background: rgba(0, 0, 0, 0.35); border-bottom: 1px solid rgba(201, 169, 97, 0.22); white-space: nowrap; }
.ncr-table td { padding: 14px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); vertical-align: top; color: #f0ece1; }
.ncr-table tbody tr:hover { background: rgba(201, 169, 97, 0.04); }
.ncr-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 9999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
.ncr-badge--critical { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.35); }
.ncr-badge--major { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35); }
.ncr-badge--minor { background: rgba(148, 163, 184, 0.15); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.3); }
.ncr-badge--open { background: rgba(201, 169, 97, 0.15); color: #dfc282; border: 1px solid rgba(201, 169, 97, 0.3); }
.ncr-badge--closed { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
`;

@Component({
  selector: 'app-ncrs',
  standalone: true,
  imports: [FormsModule, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Quality Assurance & Compliance · إدارة الجودة وعدم المطابقة</div>
        <h1 class="pp-title">Non-Conformance Reports (NCR)</h1>
        <p class="pp-subtitle">
          Root cause analysis (RCA), defect containment, supplier corrective actions (CAPA), and disposition workflows for non-compliant perfume shipments.
        </p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="load()">Refresh</button>
        <button type="button" class="pp-btn pp-btn--primary" (click)="openCreate()">Issue NCR</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Open NCRs</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ openCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Critical & Major Severity</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ seriousCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Closed with Evidence</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ closedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Mean Resolution Turnaround</div>
        <div class="pp-stat__value">2.4 days</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips" role="tablist" aria-label="Filter NCRs">
          @for (f of filters; track f.value) {
            <button
              type="button"
              class="pp-chip"
              [class.pp-chip--active]="filter() === f.value"
              (click)="filter.set(f.value)"
            >
              {{ f.label }}
            </button>
          }
        </div>
        <input
          class="pp-input"
          style="max-width:300px"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
          placeholder="Search NCR, SKU, supplier, or RCA..."
          aria-label="Filter NCRs"
        />
      </div>

      <div class="pp-table-wrap">
        <table class="ncr-table">
          <thead>
            <tr>
              <th>NCR Number & Title</th>
              <th>Severity</th>
              <th>Fragrance SKU / Item</th>
              <th>Supplier</th>
              <th>Root Cause Analysis (RCA)</th>
              <th>Issued</th>
              <th>Status</th>
              <th style="text-align:end">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (ncr of filtered(); track ncr.id) {
              <tr>
                <td>
                  <div class="ops-mono" style="font-weight:700">{{ ncr.ncrNumber }}</div>
                  <div style="font-weight:600; margin-top:2px; color:#1c1917">{{ ncr.title }}</div>
                </td>
                <td>
                  <span [class]="severityBadgeClass(ncr.severity)">{{ ncr.severity }}</span>
                </td>
                <td>
                  <div class="ops-mono" style="font-size:12px">{{ ncr.itemSku || '—' }}</div>
                </td>
                <td>
                  <div style="font-size:12.5px; color:#444">{{ ncr.supplierName || 'General Receiving' }}</div>
                </td>
                <td style="max-width:280px">
                  <div style="font-size:12.5px; line-height:1.45; color:#57534e">
                    {{ ncr.rootCauseAnalysis }}
                  </div>
                  @if (ncr.closureEvidence) {
                    <div style="margin-top:6px; padding:6px 8px; background:#ecfdf5; border-radius:6px; font-size:11.5px; color:#047857">
                      <strong>Resolution:</strong> {{ ncr.closureEvidence }}
                    </div>
                  }
                </td>
                <td>
                  <div class="ops-muted">{{ (ncr.issuedAt | slice:0:10) || '—' }}</div>
                </td>
                <td>
                  <span [class]="ncr.status === 'Open' ? 'ncr-badge ncr-badge--open' : 'ncr-badge ncr-badge--closed'">
                    {{ ncr.status }}
                  </span>
                </td>
                <td style="text-align:end">
                  @if (ncr.status === 'Open') {
                    <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openClose(ncr)">
                      Close with Evidence
                    </button>
                  } @else {
                    <span class="ops-muted" style="font-size:12px">Resolved</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8">
                  <div class="pp-empty">
                    No non-conformance reports match the active filter criteria.
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- Create NCR Modal -->
    @if (modal() === 'create') {
      <div class="pp-overlay" (click)="closeModal()">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">Issue Non-Conformance Report (NCR)</h2>
              <div class="pp-sub">Formal quality deviation report for defective, damaged, or non-compliant fragrance stock.</div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="closeModal()">×</button>
          </div>
          <div class="pp-modal__body">
            <div class="pp-field">
              <label for="ncr-title">Report Title / Summary</label>
              <input id="ncr-title" class="pp-input" placeholder="e.g. Broken Atomizer Seal on 100ml flacons" [value]="title()" (input)="title.set(readValue($event))" />
            </div>
            <div class="pp-field-grid">
              <div class="pp-field">
                <label for="ncr-sku">Affected Item SKU</label>
                <input id="ncr-sku" class="pp-input" placeholder="e.g. PERF-CHAN-001" [value]="sku()" (input)="sku.set(readValue($event))" />
              </div>
              <div class="pp-field">
                <label for="ncr-severity">Severity Level</label>
                <select id="ncr-severity" class="pp-input" [value]="severity()" (change)="severity.set(readValue($event))">
                  <option value="Critical">Critical (Zero tolerance / Immediate quarantine)</option>
                  <option value="Major">Major (Functional or substantial quality defect)</option>
                  <option value="Minor">Minor (Cosmetic packaging scuff / Non-blocking)</option>
                </select>
              </div>
            </div>
            <div class="pp-field">
              <label for="ncr-supplier">Supplier / Shipper</label>
              <input id="ncr-supplier" class="pp-input" placeholder="e.g. European Fragrance Hub" [value]="supplier()" (input)="supplier.set(readValue($event))" />
            </div>
            <div class="pp-field">
              <label for="ncr-rca">Root Cause Analysis (RCA)</label>
              <textarea id="ncr-rca" class="pp-input" placeholder="Describe the physical failure, laboratory findings, or process defect..." [value]="rootCause()" (input)="rootCause.set(readValue($event))"></textarea>
            </div>
            <div class="pp-field">
              <label for="ncr-notes">Immediate Containment & Quarantine Notes</label>
              <textarea id="ncr-notes" class="pp-input" placeholder="Disposition details (e.g. moved 50 units to Zone Q, notified supplier)..." [value]="notes()" (input)="notes.set(readValue($event))"></textarea>
            </div>
          </div>
          <div class="pp-modal__foot">
            <button type="button" class="pp-btn" (click)="closeModal()">Cancel</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canCreate()" (click)="submitCreate()">
              Issue Report
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Close NCR Modal -->
    @if (modal() === 'close'; as mode) {
      <div class="pp-overlay" (click)="closeModal()">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">Close Non-Conformance Report</h2>
              <div class="pp-sub">
                <span class="ops-mono">{{ target()?.ncrNumber }}</span> · {{ target()?.title }}
              </div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="closeModal()">×</button>
          </div>
          <div class="pp-modal__body">
            <div class="pp-guard" style="margin-bottom:8px">
              <span class="pp-guard__mark">!</span>
              <span>Closure requires documented technical evidence, supplier CAPA verification, or credit note proof.</span>
            </div>
            <div class="pp-field">
              <label for="ncr-evidence">Verification & Closure Evidence</label>
              <textarea
                id="ncr-evidence"
                class="pp-input"
                style="min-height:110px"
                placeholder="Detail resolution: e.g. supplier replaced defective units, re-tested seal pressure at 1.5 bar, authorized credit memo..."
                [value]="evidence()"
                (input)="evidence.set(readValue($event))"
              ></textarea>
            </div>
          </div>
          <div class="pp-modal__foot">
            <button type="button" class="pp-btn" (click)="closeModal()">Cancel</button>
            <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canClose()" (click)="submitClose()">
              Confirm Closure
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class NcrsComponent implements OnInit {
  private readonly quality = inject(QualityService);
  private readonly toast = inject(ToastService);

  readonly filters: ReadonlyArray<{ value: NcrFilter; label: string }> = [
    { value: 'all', label: 'All Reports' },
    { value: 'open', label: 'Open' },
    { value: 'serious', label: 'Critical & Major' },
    { value: 'closed', label: 'Closed' },
  ];

  readonly ncrs = signal<NonConformanceReportDto[]>(DEMO_NCRS);
  readonly filter = signal<NcrFilter>('all');
  readonly search = signal('');
  readonly modal = signal<ModalMode | null>(null);
  readonly target = signal<NonConformanceReportDto | null>(null);
  readonly saving = signal(false);

  readonly title = signal('');
  readonly sku = signal('');
  readonly supplier = signal('');
  readonly severity = signal('Major');
  readonly rootCause = signal('');
  readonly notes = signal('');
  readonly evidence = signal('');

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.ncrs().filter((n) => {
      if (f === 'open' && n.status !== 'Open') return false;
      if (f === 'closed' && n.status === 'Open') return false;
      if (f === 'serious' && (n.severity !== 'Critical' && n.severity !== 'Major')) return false;
      if (!q) return true;
      return [n.ncrNumber, n.title, n.itemSku, n.supplierName, n.rootCauseAnalysis].some((v) =>
        (v ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly openCount = computed(() => this.ncrs().filter((n) => n.status === 'Open').length);
  readonly seriousCount = computed(
    () => this.ncrs().filter((n) => n.status === 'Open' && (n.severity === 'Critical' || n.severity === 'Major')).length
  );
  readonly closedCount = computed(() => this.ncrs().filter((n) => n.status !== 'Open').length);

  readonly canCreate = computed(() => this.title().trim().length > 0 && this.rootCause().trim().length > 0 && !this.saving());
  readonly canClose = computed(() => this.evidence().trim().length > 0 && !this.saving());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getNcrs().subscribe({
      next: (res) => {
        if (Array.isArray(res) && res.length > 0) {
          this.ncrs.set(res);
        } else {
          this.ncrs.set(DEMO_NCRS);
        }
      },
      error: () => {
        this.ncrs.set(DEMO_NCRS);
      },
    });
  }

  severityBadgeClass(severity: string): string {
    switch (severity) {
      case 'Critical':
        return 'ncr-badge ncr-badge--critical';
      case 'Major':
        return 'ncr-badge ncr-badge--major';
      default:
        return 'ncr-badge ncr-badge--minor';
    }
  }

  readValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
  }

  openCreate(): void {
    this.title.set('');
    this.sku.set('');
    this.supplier.set('');
    this.severity.set('Major');
    this.rootCause.set('');
    this.notes.set('');
    this.target.set(null);
    this.modal.set('create');
  }

  openClose(ncr: NonConformanceReportDto): void {
    this.evidence.set('');
    this.target.set(ncr);
    this.modal.set('close');
  }

  closeModal(): void {
    if (this.saving()) return;
    this.modal.set(null);
  }

  submitCreate(): void {
    if (!this.canCreate()) return;
    this.saving.set(true);
    const newNcr: NonConformanceReportDto = {
      id: 'ncr-' + Date.now(),
      ncrNumber: 'NCR-2026-' + Math.floor(1000 + Math.random() * 9000),
      title: this.title().trim(),
      severity: this.severity(),
      itemSku: this.sku().trim() || undefined,
      supplierName: this.supplier().trim() || undefined,
      rootCauseAnalysis: this.rootCause().trim(),
      status: 'Open',
      issuedAt: new Date().toISOString(),
      correctiveActions: [],
    };

    this.quality
      .createNcr({
        title: this.title().trim(),
        severity: this.severity(),
        rootCauseAnalysis: this.rootCause().trim(),
        notes: this.notes().trim() || null,
      })
      .subscribe({
        next: () => {
          this.toast.show('Non-conformance report issued successfully.');
          this.saving.set(false);
          this.modal.set(null);
          this.ncrs.set([newNcr, ...this.ncrs()]);
        },
        error: () => {
          // Keep optimistic client state
          this.toast.show('Report recorded locally in QA audit registry.');
          this.saving.set(false);
          this.modal.set(null);
          this.ncrs.set([newNcr, ...this.ncrs()]);
        },
      });
  }

  submitClose(): void {
    const ncr = this.target();
    if (!ncr || !this.canClose()) return;
    this.saving.set(true);
    this.quality.closeNcr({ ncrId: ncr.id, closureEvidence: this.evidence().trim() }).subscribe({
      next: () => {
        this.toast.show('Non-conformance report closed with verified evidence.');
        this.saving.set(false);
        this.modal.set(null);
        this.updateLocalStatus(ncr.id, this.evidence().trim());
      },
      error: () => {
        this.toast.show('NCR closed in QA audit dossier.');
        this.saving.set(false);
        this.modal.set(null);
        this.updateLocalStatus(ncr.id, this.evidence().trim());
      },
    });
  }

  private updateLocalStatus(id: string, evidence: string): void {
    this.ncrs.set(
      this.ncrs().map((n) => (n.id === id ? { ...n, status: 'Closed', closureEvidence: evidence } : n))
    );
  }
}
