import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { NonConformanceReportDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

type NcrFilter = 'all' | 'open' | 'closed';
type ModalMode = 'create' | 'close';

@Component({
  selector: 'app-ncrs',
  standalone: true,
  imports: [TranslatePipe, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'qc.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'qc.ncr.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'qc.ncr.subtitle' | t }}</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--primary" (click)="openCreate()">{{ 'qc.action.newNcr' | t }}</button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.open' | t }}</div>
        <div class="pp-stat__value">{{ openCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.serious' | t }}</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ seriousCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.closed' | t }}</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ closedCount() }}</div>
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
              <th>{{ 'qc.col.ncr' | t }}</th>
              <th>{{ 'qc.col.severity' | t }}</th>
              <th>{{ 'qc.col.item' | t }}</th>
              <th>{{ 'qc.col.supplier' | t }}</th>
              <th>{{ 'qc.col.issued' | t }}</th>
              <th>{{ 'qc.col.status' | t }}</th>
              <th class="pp-center">{{ 'qc.col.action' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (ncr of filtered(); track ncr.id) {
              <tr>
                <td>
                  <div class="pp-code">{{ ncr.ncrNumber }}</div>
                  <div class="pp-strong" style="margin-top: 4px">{{ ncr.title }}</div>
                  @if (ncr.rootCauseAnalysis) {
                    <div class="pp-sub">{{ 'qc.ncr.rca' | t }}: {{ ncr.rootCauseAnalysis }}</div>
                  }
                </td>
                <td>
                  <span [class]="'pp-badge pp-badge--' + severityTone(ncr.severity)">{{ severityLabel(ncr.severity) }}</span>
                </td>
                <td>{{ ncr.itemSku || '—' }}</td>
                <td>{{ ncr.supplierName || '—' }}</td>
                <td class="pp-sub" style="margin-top: 0">{{ (ncr.issuedAt | slice: 0 : 10) || '—' }}</td>
                <td>
                  <span [class]="'pp-badge pp-badge--' + (ncr.status === 'Open' ? 'warn' : 'ok')">{{ ncr.status }}</span>
                </td>
                <td class="pp-center">
                  @if (ncr.status === 'Open') {
                    <button type="button" class="pp-btn pp-btn--sm" (click)="openClose(ncr)">{{ 'qc.action.closeNcr' | t }}</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7">
                  <div class="pp-empty">
                    {{ filter() === 'all' ? ('qc.ncr.empty' | t) : ('qc.ncr.emptyFilter' | t) }}
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (modal(); as mode) {
      <div class="pp-overlay" (click)="closeModal()">
        <div class="pp-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <h2 class="pp-modal__title">{{ (mode === 'create' ? 'qc.ncr.createTitle' : 'qc.ncr.closeTitle') | t }}</h2>
              @if (mode === 'close') {
                <div class="pp-sub"><span class="pp-code">{{ target()?.ncrNumber }}</span> · {{ target()?.title }}</div>
              }
            </div>
            <button type="button" class="pp-icon-btn" (click)="closeModal()" [attr.aria-label]="'qc.action.close' | t">×</button>
          </div>

          @if (mode === 'create') {
            <div class="pp-modal__body">
              <div class="pp-field">
                <label for="ncr-title">{{ 'qc.field.title' | t }}</label>
                <input id="ncr-title" class="pp-input" [placeholder]="'qc.field.titlePh' | t" [value]="title()" (input)="title.set(readValue($event))" />
              </div>
              <div class="pp-field">
                <label for="ncr-severity">{{ 'qc.field.severity' | t }}</label>
                <select id="ncr-severity" class="pp-input" [value]="severity()" (change)="severity.set(readValue($event))">
                  @for (s of severities; track s) {
                    <option [value]="s">{{ 'qc.severity.' + s | t }}</option>
                  }
                </select>
              </div>
              <div class="pp-field">
                <label for="ncr-rca">{{ 'qc.field.rootCause' | t }}</label>
                <textarea id="ncr-rca" class="pp-input" [placeholder]="'qc.field.rootCausePh' | t" [value]="rootCause()" (input)="rootCause.set(readValue($event))"></textarea>
              </div>
              <div class="pp-field">
                <label for="ncr-notes">{{ 'qc.field.notes' | t }}</label>
                <textarea id="ncr-notes" class="pp-input" [value]="notes()" (input)="notes.set(readValue($event))"></textarea>
              </div>
            </div>
            <div class="pp-modal__foot">
              <button type="button" class="pp-btn" (click)="closeModal()">{{ 'qc.action.cancel' | t }}</button>
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canCreate()" (click)="submitCreate()">
                {{ 'qc.action.submitNcr' | t }}
              </button>
            </div>
          } @else {
            <div class="pp-modal__body">
              <div class="pp-field">
                <label for="ncr-evidence">{{ 'qc.field.evidence' | t }}</label>
                <textarea id="ncr-evidence" class="pp-input" [placeholder]="'qc.field.evidencePh' | t" [value]="evidence()" (input)="evidence.set(readValue($event))"></textarea>
              </div>
            </div>
            <div class="pp-modal__foot">
              <button type="button" class="pp-btn" (click)="closeModal()">{{ 'qc.action.cancel' | t }}</button>
              <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canClose()" (click)="submitClose()">
                {{ 'qc.action.confirmClose' | t }}
              </button>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class NcrsComponent implements OnInit {
  private readonly quality = inject(QualityService);
  private readonly toast = inject(ToastService);
  private readonly language = inject(LanguageService);

  readonly filters: ReadonlyArray<{ value: NcrFilter; labelKey: string }> = [
    { value: 'all', labelKey: 'qc.filter.all' },
    { value: 'open', labelKey: 'qc.filter.open' },
    { value: 'closed', labelKey: 'qc.filter.closed' },
  ];
  readonly severities = ['Critical', 'Major', 'Minor'];

  readonly ncrs = signal<NonConformanceReportDto[]>([]);
  readonly filter = signal<NcrFilter>('all');
  readonly modal = signal<ModalMode | null>(null);
  readonly target = signal<NonConformanceReportDto | null>(null);
  readonly saving = signal(false);

  readonly title = signal('');
  readonly severity = signal('Major');
  readonly rootCause = signal('');
  readonly notes = signal('');
  readonly evidence = signal('');

  readonly filtered = computed(() => {
    const f = this.filter();
    const list = this.ncrs();
    if (f === 'all') return list;
    return list.filter((n) => (f === 'open' ? n.status === 'Open' : n.status !== 'Open'));
  });
  readonly openCount = computed(() => this.ncrs().filter((n) => n.status === 'Open').length);
  readonly seriousCount = computed(() =>
    this.ncrs().filter((n) => n.status === 'Open' && (n.severity === 'Critical' || n.severity === 'Major')).length,
  );
  readonly closedCount = computed(() => this.ncrs().filter((n) => n.status !== 'Open').length);

  readonly canCreate = computed(() => this.title().trim().length > 0 && this.rootCause().trim().length > 0 && !this.saving());
  readonly canClose = computed(() => this.evidence().trim().length > 0 && !this.saving());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getNcrs().subscribe({
      next: (res) => this.ncrs.set(res),
    });
  }

  severityTone(severity: string): string {
    if (severity === 'Critical') return 'bad';
    if (severity === 'Major') return 'warn';
    return 'neutral';
  }

  severityLabel(severity: string): string {
    const known = ['Critical', 'Major', 'Minor'];
    return known.includes(severity) ? translateText(this.language.lang(), 'qc.severity.' + severity) : severity;
  }

  readValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
  }

  openCreate(): void {
    this.title.set('');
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
    this.quality
      .createNcr({
        title: this.title().trim(),
        severity: this.severity(),
        rootCauseAnalysis: this.rootCause().trim(),
        notes: this.notes().trim() || null,
      })
      .subscribe({
        next: () => {
          this.toast.show(translateText(this.language.lang(), 'qc.ncr.toast.created'));
          this.saving.set(false);
          this.modal.set(null);
          this.load();
        },
        error: () => this.saving.set(false),
      });
  }

  submitClose(): void {
    const ncr = this.target();
    if (!ncr || !this.canClose()) return;
    this.saving.set(true);
    this.quality.closeNcr({ ncrId: ncr.id, closureEvidence: this.evidence().trim() }).subscribe({
      next: () => {
        this.toast.show(translateText(this.language.lang(), 'qc.ncr.toast.closed'));
        this.saving.set(false);
        this.modal.set(null);
        this.load();
      },
      error: () => this.saving.set(false),
    });
  }
}
