import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { QcInspectionTemplateDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-qc-templates',
  standalone: true,
  imports: [TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'qc.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'qc.templates.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'qc.templates.subtitle' | t }}</p>
      </div>
      <div class="pp-actions">
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/inspections">{{ 'qc.action.inspections' | t }}</a>
        <button type="button" class="pp-btn pp-btn--primary" (click)="seedDefaults()" [disabled]="seeding()">
          {{ 'qc.action.seed' | t }}
        </button>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.templates' | t }}</div>
        <div class="pp-stat__value">{{ templates().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.checkpoints' | t }}</div>
        <div class="pp-stat__value">{{ checkpointTotal() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.mandatory' | t }}</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ mandatoryTotal() }}</div>
      </div>
    </section>

    @if (templates().length === 0) {
      <section class="pp-panel">
        <div class="pp-empty">{{ 'qc.templates.empty' | t }}</div>
      </section>
    } @else {
      <section class="pp-cards">
        @for (t of templates(); track t.id) {
          <article class="pp-card">
            <header class="pp-card__head">
              <div>
                <div class="pp-code">{{ t.code }}</div>
                <h2 class="pp-card__title">{{ t.name }}</h2>
                <div class="pp-sub">{{ 'qc.templates.version' | t: { v: t.version } }} · {{ t.targetType }}</div>
              </div>
              <span [class]="'pp-badge pp-badge--' + (t.approvalStatus === 'Approved' ? 'ok' : 'neutral')">{{ t.approvalStatus }}</span>
            </header>

            <div class="pp-card__body">
              @for (sec of t.checklists; track sec.id) {
                <div>
                  <div class="pp-section__name">
                    <span>{{ sec.sectionName }}</span>
                    <span class="pp-sub">{{ sec.items.length }}</span>
                  </div>
                  @for (item of sec.items; track item.id) {
                    <div class="pp-check-item">
                      <span>{{ item.checkpointName }}</span>
                      <span class="pp-tags">
                        @if (item.isMandatory) {
                          <span class="pp-tag pp-tag--strong">{{ 'qc.templates.mandatory' | t }}</span>
                        }
                        @if (item.evidenceRequired) {
                          <span class="pp-tag">{{ 'qc.templates.evidence' | t }}</span>
                        }
                      </span>
                    </div>
                  }
                </div>
              }
            </div>

            <footer class="pp-card__foot">{{ 'qc.templates.checkpoints' | t: { n: countCheckpoints(t) } }}</footer>
          </article>
        }
      </section>
    }
  `,
})
export class QcTemplatesComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);
  private readonly language = inject(LanguageService);

  readonly templates = signal<QcInspectionTemplateDto[]>([]);
  readonly seeding = signal(false);

  readonly checkpointTotal = computed(() => this.templates().reduce((sum, t) => sum + this.countCheckpoints(t), 0));
  readonly mandatoryTotal = computed(() =>
    this.templates().reduce(
      (sum, t) => sum + t.checklists.reduce((s, sec) => s + sec.items.filter((i) => i.isMandatory).length, 0),
      0,
    ),
  );

  ngOnInit(): void {
    this.loadTemplates();
  }

  loadTemplates(): void {
    this.quality.getTemplates().subscribe({
      next: (res) => this.templates.set(res),
    });
  }

  countCheckpoints(t: QcInspectionTemplateDto): number {
    return t.checklists.reduce((sum, sec) => sum + sec.items.length, 0);
  }

  seedDefaults(): void {
    this.seeding.set(true);
    this.quality.seedDefaultTemplates().subscribe({
      next: () => {
        this.toast.show(translateText(this.language.lang(), 'qc.templates.seeded'));
        this.seeding.set(false);
        this.loadTemplates();
      },
      error: () => this.seeding.set(false),
    });
  }
}
