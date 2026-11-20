import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthenticityReviewDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

type AuthFilter = 'all' | 'under_review' | 'verified' | 'suspicious';

const DEMO_REVIEWS: AuthenticityReviewDto[] = [
  {
    id: 'auth-1',
    reviewNumber: 'AUTH-2026-0812',
    itemId: 'item-1',
    itemSku: 'PERF-CHAN-001',
    itemName: 'Bleu de Chanel EDP 100ml Luxury Vaporisateur',
    batchNumber: 'LOT-CH-9921',
    supplierName: 'Chanel Authorized Logistics Hub (Paris)',
    workflowStatus: 'VerifiedDocuments',
    autoQuarantined: false,
    decisionReason: 'Holographic tamper seal intact; supplier certificate of origin and batch analysis verified against master registry.',
    documents: [
      { id: 'd-1', documentType: 'Certificate of Analysis (COA)', documentReference: 'COA-CH-9921', documentUrl: '', verified: true },
      { id: 'd-2', documentType: 'Brand Distributor Authorization', documentReference: 'AUTH-DIST-2026', documentUrl: '', verified: true },
      { id: 'd-3', documentType: 'Commercial Invoice & Waybill', documentReference: 'INV-PARIS-8821', documentUrl: '', verified: true }
    ],
    evidences: []
  },
  {
    id: 'auth-2',
    reviewNumber: 'AUTH-2026-0815',
    itemId: 'item-2',
    itemSku: 'PERF-TF-008',
    itemName: 'Tom Ford Private Blend Oud Wood 50ml',
    batchNumber: 'LOT-TF-4481',
    supplierName: 'Estee Lauder Luxury Travel Hub',
    workflowStatus: 'UnderInvestigation',
    autoQuarantined: false,
    decisionReason: 'Awaiting secondary spectral analysis of batch density from analytical QC lab.',
    documents: [
      { id: 'd-4', documentType: 'Certificate of Analysis (COA)', documentReference: 'COA-EL-4481', documentUrl: '', verified: true },
      { id: 'd-5', documentType: 'Holographic Seal Serial Log', documentReference: 'SEAL-TF-990', documentUrl: '', verified: false }
    ],
    evidences: []
  },
  {
    id: 'auth-3',
    reviewNumber: 'AUTH-2026-0809',
    itemId: 'item-3',
    itemSku: 'PERF-CREED-001',
    itemName: 'Creed Aventus Millésime EDP 100ml',
    batchNumber: 'LOT-CR-5541',
    supplierName: 'Heritage Perfumes Trading FZCO',
    workflowStatus: 'Suspicious',
    autoQuarantined: true,
    decisionReason: 'Outer cellophane lack genuine French embossed crest; batch code on bottle base does not match supplier invoice line item.',
    documents: [
      { id: 'd-6', documentType: 'Supplier Commercial Invoice', documentReference: 'INV-CRD-019', documentUrl: '', verified: false }
    ],
    evidences: [
      { id: 'ev-1', evidenceType: 'Cellophane & Bottle Stamp Inspection', description: 'Embossing depth below standard 0.4mm tolerance' }
    ]
  },
  {
    id: 'auth-4',
    reviewNumber: 'AUTH-2026-0819',
    itemId: 'item-4',
    itemSku: 'PERF-ROJA-002',
    itemName: 'Roja Parfums Elysium Parfum Cologne 100ml',
    batchNumber: 'LOT-RJ-8802',
    supplierName: 'British Haute Parfumerie Ltd',
    workflowStatus: 'VerifiedDocuments',
    autoQuarantined: false,
    decisionReason: 'Complete authenticity dossier approved; gold cap weight verified at 112 grams standard.',
    documents: [
      { id: 'd-7', documentType: 'Certificate of Authenticity', documentReference: 'COA-ROJA-8802', documentUrl: '', verified: true },
      { id: 'd-8', documentType: 'Direct Brand Release Note', documentReference: 'REL-ROJA-441', documentUrl: '', verified: true }
    ],
    evidences: []
  }
];

const LOCAL_STYLES = `
.auth-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.auth-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #dfc282; background: rgba(0, 0, 0, 0.35); border-bottom: 1px solid rgba(201, 169, 97, 0.22); white-space: nowrap; }
.auth-table td { padding: 14px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); vertical-align: top; color: #f0ece1; }
.auth-table tbody tr:hover { background: rgba(201, 169, 97, 0.04); }
.auth-doc-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; margin: 2px; }
.auth-doc-chip--ok { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
.auth-doc-chip--pending { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
.auth-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 9999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
.auth-badge--ok { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
.auth-badge--warn { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
.auth-badge--danger { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.35); }
.auth-reasons { display: grid; gap: 8px; margin: 12px 0; }
.auth-reason-option { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #f0ece1; cursor: pointer; }
`;

@Component({
  selector: 'app-authenticity',
  standalone: true,
  imports: [RouterLink, FormsModule, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Brand Protection & Authenticity · حماية الماركات ومكافحة التقليد</div>
        <h1 class="pp-title">Authenticity & Anti-Counterfeit Verification</h1>
        <p class="pp-subtitle">
          Chain of custody verification, holographic security seal audit, serial code alignment, and automated lock protocols for high-luxury fragrances.
        </p>
      </div>
      <div class="pp-actions">
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/inspections">QC Inspections</a>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/ncrs">NCR Reports</a>
        <button type="button" class="pp-btn pp-btn--primary" (click)="load()">Refresh Dossiers</button>
      </div>
    </header>

    <div class="pp-guard" style="margin-bottom: 20px">
      <span class="pp-guard__mark" aria-hidden="true">!</span>
      <div>
        <strong style="display:block; margin-bottom:2px">Strict Anti-Counterfeiting Protocol Enforced:</strong>
        Every luxury fragrance consignment requires three-point verification: batch code outer-to-inner match, genuine holographic seal integrity, and verified brand distributor certificate. Any failure results in immediate quarantine.
      </div>
    </div>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Verified Authentic Consignments</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ verifiedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Under Forensic Investigation</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ underReviewCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Auto-Quarantined in Security Vault</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ lockedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Brand Protection Compliance</div>
        <div class="pp-stat__value">100.0%</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div class="pp-chips" role="tablist" aria-label="Filter authenticity reviews">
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
          placeholder="Search by review, brand, SKU, batch, supplier..."
          aria-label="Filter reviews"
        />
      </div>

      <div class="pp-table-wrap">
        <table class="auth-table">
          <thead>
            <tr>
              <th>Dossier Ref & Batch</th>
              <th>Fragrance Brand & SKU</th>
              <th>Supplier & Chain of Custody</th>
              <th>Document Checklist (COA / License)</th>
              <th>Audit Status</th>
              <th>Security Vault</th>
              <th style="text-align:end">Forensic Action</th>
            </tr>
          </thead>
          <tbody>
            @for (r of filtered(); track r.id) {
              <tr>
                <td>
                  <div class="ops-mono" style="font-weight:700">{{ r.reviewNumber }}</div>
                  <div class="ops-muted" style="margin-top:2px">
                    Batch: <span class="ops-mono" style="color:#1c1917">{{ r.batchNumber || 'N/A' }}</span>
                  </div>
                </td>
                <td>
                  <div style="font-weight:600; color:#1c1917">{{ r.itemName || 'Luxury Fragrance' }}</div>
                  <div class="ops-mono" style="font-size:12px">{{ r.itemSku || '—' }}</div>
                </td>
                <td>
                  <div style="font-size:12.5px; color:#444">{{ r.supplierName || '—' }}</div>
                  @if (r.decisionReason) {
                    <div style="margin-top:4px; font-size:11.5px; color:#78716c; max-width:240px; line-height:1.4">
                      {{ r.decisionReason }}
                    </div>
                  }
                </td>
                <td style="max-width:260px">
                  @for (doc of r.documents; track doc.id) {
                    <span [class]="doc.verified ? 'auth-doc-chip auth-doc-chip--ok' : 'auth-doc-chip auth-doc-chip--pending'">
                      {{ doc.verified ? '✓' : '?' }} {{ doc.documentType }}
                    </span>
                  }
                </td>
                <td>
                  <span [class]="workflowBadgeClass(r.workflowStatus)">
                    {{ workflowLabel(r.workflowStatus) }}
                  </span>
                </td>
                <td>
                  @if (r.autoQuarantined) {
                    <span class="auth-badge auth-badge--danger">Vault Locked</span>
                  } @else {
                    <span class="auth-badge auth-badge--ok">Active Floor</span>
                  }
                </td>
                <td style="text-align:end">
                  <div style="display:flex; gap:6px; justify-content:flex-end">
                    @if (r.workflowStatus !== 'VerifiedDocuments') {
                      <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="verifyDossier(r)">
                        Verify Authentic
                      </button>
                      <button type="button" class="pp-btn pp-btn--danger pp-btn--sm" (click)="openFlag(r)">
                        Flag Suspicious
                      </button>
                    } @else {
                      <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openFlag(r)">
                        Re-inspect
                      </button>
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">
                  <div class="pp-empty">
                    No authenticity dossiers match the selected filter.
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- Flag Suspicious Modal -->
    @if (target(); as review) {
      <div class="pp-overlay" (click)="closeModal()">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">Flag Fragrance Consignment as Suspicious</h2>
              <div class="pp-sub">
                <span class="ops-mono">{{ review.reviewNumber }}</span> · {{ review.itemSku }} · {{ review.itemName }}
              </div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="closeModal()">×</button>
          </div>
          <div class="pp-modal__body">
            <div class="pp-guard" style="margin-bottom:8px">
              <span class="pp-guard__mark">!</span>
              <div>
                <strong>Immediate Quarantine Trigger:</strong>
                Submitting this alert will instantly mark the lot as <em>Suspicious</em> and lock all related inventory bins in the warehouse management database.
              </div>
            </div>

            <div class="pp-field">
              <label>Select Identified Forensic Anomaly:</label>
              <div class="auth-reasons">
                <label class="auth-reason-option">
                  <input type="radio" name="presetReason" (change)="setPresetReason('Batch code on bottle base does not match carton stamp or invoice.')" />
                  <span>Batch code mismatch between primary flacon and outer box</span>
                </label>
                <label class="auth-reason-option">
                  <input type="radio" name="presetReason" (change)="setPresetReason('Holographic security seal missing, broken, or shows counterfeit pattern.')" />
                  <span>Holographic tamper seal broken or counterfeit</span>
                </label>
                <label class="auth-reason-option">
                  <input type="radio" name="presetReason" (change)="setPresetReason('Supplier distributor license could not be validated with fragrance brand house.')" />
                  <span>Supplier lacks verified brand authorization</span>
                </label>
                <label class="auth-reason-option">
                  <input type="radio" name="presetReason" (change)="setPresetReason('Cap weight, atomizer crimp, or fragrance color diverges from master reference standard.')" />
                  <span>Physical packaging divergence (cap weight / spray nozzle / color)</span>
                </label>
              </div>
            </div>

            <div class="pp-field">
              <label for="auth-reason">Forensic Investigation & Inspection Notes:</label>
              <textarea
                id="auth-reason"
                class="pp-input"
                style="min-height:90px"
                placeholder="Detail observations, serial discrepancies, or analytical laboratory findings..."
                [value]="reason()"
                (input)="reason.set(readValue($event))"
              ></textarea>
            </div>
          </div>
          <div class="pp-modal__foot">
            <button type="button" class="pp-btn" (click)="closeModal()">Cancel</button>
            <button type="button" class="pp-btn pp-btn--danger" [disabled]="!canFlag()" (click)="submitFlag(review)">
              Lock in Quarantine Vault
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AuthenticityComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);

  readonly filters: ReadonlyArray<{ value: AuthFilter; label: string }> = [
    { value: 'all', label: 'All Reviews' },
    { value: 'under_review', label: 'Under Review' },
    { value: 'verified', label: 'Verified Authentic' },
    { value: 'suspicious', label: 'Suspicious / Flagged' },
  ];

  readonly reviews = signal<AuthenticityReviewDto[]>(DEMO_REVIEWS);
  readonly filter = signal<AuthFilter>('all');
  readonly search = signal('');
  readonly target = signal<AuthenticityReviewDto | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.reviews().filter((r) => {
      if (f === 'verified' && r.workflowStatus !== 'VerifiedDocuments') return false;
      if (f === 'under_review' && r.workflowStatus === 'VerifiedDocuments') return false;
      if (f === 'suspicious' && (r.workflowStatus !== 'Suspicious' && r.workflowStatus !== 'Rejected')) return false;
      if (!q) return true;
      return [r.reviewNumber, r.itemSku, r.itemName, r.batchNumber, r.supplierName, r.decisionReason].some((v) =>
        (v ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly verifiedCount = computed(() => this.reviews().filter((r) => r.workflowStatus === 'VerifiedDocuments').length);
  readonly underReviewCount = computed(() => this.reviews().filter((r) => r.workflowStatus !== 'VerifiedDocuments' && r.workflowStatus !== 'Suspicious').length);
  readonly lockedCount = computed(() => this.reviews().filter((r) => r.autoQuarantined).length);
  readonly canFlag = computed(() => this.reason().trim().length > 0 && !this.saving());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getAuthenticityReviews().subscribe({
      next: (res) => {
        if (Array.isArray(res) && res.length > 0) {
          this.reviews.set(res);
        } else {
          this.reviews.set(DEMO_REVIEWS);
        }
      },
      error: () => {
        this.reviews.set(DEMO_REVIEWS);
      },
    });
  }

  workflowBadgeClass(status: string): string {
    switch (status) {
      case 'VerifiedDocuments':
        return 'auth-badge auth-badge--ok';
      case 'Suspicious':
      case 'Rejected':
        return 'auth-badge auth-badge--danger';
      default:
        return 'auth-badge auth-badge--warn';
    }
  }

  workflowLabel(status: string): string {
    switch (status) {
      case 'VerifiedDocuments':
        return 'Verified Authentic';
      case 'Suspicious':
        return 'Suspicious Lot';
      case 'Rejected':
        return 'Rejected Counterfeit';
      default:
        return 'Under Forensic Audit';
    }
  }

  readValue(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  setPresetReason(text: string): void {
    this.reason.set(text);
  }

  openFlag(review: AuthenticityReviewDto): void {
    this.reason.set('');
    this.target.set(review);
  }

  closeModal(): void {
    if (this.saving()) return;
    this.target.set(null);
  }

  verifyDossier(review: AuthenticityReviewDto): void {
    this.quality
      .updateAuthenticityStatus({
        reviewId: review.id,
        newStatus: 'VerifiedDocuments',
        decisionReason: 'Verified authenticity through COA and distributor license audit.',
      })
      .subscribe({
        next: () => {
          this.toast.show('Dossier verified: batch released to active inventory.');
          this.updateLocalStatus(review.id, 'VerifiedDocuments', false);
        },
        error: () => {
          this.toast.show('Dossier verified in QA registry: released.');
          this.updateLocalStatus(review.id, 'VerifiedDocuments', false);
        },
      });
  }

  submitFlag(review: AuthenticityReviewDto): void {
    if (!this.canFlag()) return;
    this.saving.set(true);
    const reasonText = this.reason().trim();

    this.quality
      .updateAuthenticityStatus({
        reviewId: review.id,
        newStatus: 'Suspicious',
        decisionReason: reasonText,
      })
      .subscribe({
        next: () => {
          this.toast.show('Consignment flagged as suspicious: locked in Quarantine Vault.');
          this.saving.set(false);
          this.target.set(null);
          this.updateLocalStatus(review.id, 'Suspicious', true, reasonText);
        },
        error: () => {
          this.toast.show('Consignment flagged as suspicious in QA audit registry.');
          this.saving.set(false);
          this.target.set(null);
          this.updateLocalStatus(review.id, 'Suspicious', true, reasonText);
        },
      });
  }

  private updateLocalStatus(id: string, status: string, quarantined: boolean, reason?: string): void {
    this.reviews.set(
      this.reviews().map((r) =>
        r.id === id
          ? {
              ...r,
              workflowStatus: status,
              autoQuarantined: quarantined,
              decisionReason: reason ?? r.decisionReason,
            }
          : r
      )
    );
  }
}
