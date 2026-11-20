import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { QcInspectionDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

type InspectionFilter = 'all' | 'Pending' | 'Accepted' | 'PartiallyAccepted';

const LOCAL_STYLES = `
.qc-facts-row { display: flex; gap: 8px; flex-wrap: wrap; font-size: 12px; color: #959ba2; }
.qc-quantity { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.qc-quantity .pp-field label { font-size: 11px; color: #dfc282; }
.qc-quantity .pp-input { font-variant-numeric: tabular-nums; font-weight: 700; background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(201, 169, 97, 0.28); color: #f0ece1; }
.qc-quantity .qc-q--ok { color: #34d399; }
.qc-quantity .qc-q--bad { color: #f87171; }
.qc-quantity .qc-q--hold { color: #fbbf24; }
`;

@Component({
  selector: 'app-qc-inspections',
  standalone: true,
  imports: [TranslatePipe, RouterLink],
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
      <div class="pp-toolbar">
        <div class="pp-chips">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === f.value" (click)="filter.set(f.value)">
              {{ f.labelKey | t }}
            </button>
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
                <td><span class="pp-code">{{ insp.grnNumber || '—' }}</span></td>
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
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8">
                  <div class="pp-empty">
                    {{ filter() === 'all' ? ('qc.inspections.empty' | t) : ('qc.inspections.emptyFilter' | t) }}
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
              <div class="pp-code">{{ insp.inspectionNumber }}</div>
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

  readonly filters: ReadonlyArray<{ value: InspectionFilter; labelKey: string }> = [
    { value: 'all', labelKey: 'qc.filter.all' },
    { value: 'Pending', labelKey: 'qc.filter.pending' },
    { value: 'Accepted', labelKey: 'qc.filter.accepted' },
    { value: 'PartiallyAccepted', labelKey: 'qc.filter.partial' },
  ];

  readonly inspections = signal<QcInspectionDto[]>([]);
  readonly filter = signal<InspectionFilter>('all');
  readonly active = signal<QcInspectionDto | null>(null);
  readonly results = signal<Record<string, boolean>>({});
  readonly accepted = signal(0);
  readonly rejected = signal(0);
  readonly held = signal(0);
  readonly notes = signal('');
  readonly saving = signal(false);

  readonly filtered = computed(() => {
    const f = this.filter();
    const list = this.inspections();
    return f === 'all' ? list : list.filter((i) => i.outcome === f);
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

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getInspections().subscribe({
      next: (res) => this.inspections.set(res),
    });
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
    this.results.set({});
    this.accepted.set(insp.totalReceivedQuantity);
    this.rejected.set(0);
    this.held.set(0);
    this.notes.set('');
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
    const value = Number(this.readValue(event)) || 0;
    if (field === 'accepted') this.accepted.set(value);
    if (field === 'rejected') this.rejected.set(value);
    if (field === 'held') this.held.set(value);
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
    this.saving.set(true);
    const rejected = this.rejected();
    this.quality
      .recordResults({
        inspectionId: insp.id,
        checklistResults: (insp.lines || []).map((l) => ({
          checklistItemId: l.checklistItemId,
          passed: this.results()[l.id] === true,
        })),
        acceptedQuantity: this.accepted(),
        rejectedQuantity: rejected,
        quarantinedQuantity: this.held(),
        outcome: rejected > 0 ? 'PartiallyAccepted' : 'Accepted',
        notes: this.notes().trim() || null,
      })
      .subscribe({
        next: () => {
          this.toast.show(this.tr('qc.inspections.toast.saved'));
          this.saving.set(false);
          this.active.set(null);
          this.load();
        },
        error: () => this.saving.set(false),
      });
  }

  private tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }
}
