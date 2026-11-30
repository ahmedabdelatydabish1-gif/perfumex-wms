import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface DemoStep {
  key: string;
  route: string;
  status: 'Real' | 'Simulated';
}

/**
 * Guided demo mode (tasks20 T156, F75): the scripted golden path, one step per screen, each labelled Real or Simulated.
 * Progress is kept in this browser only; Reset clears it. When Demo:AllowReset is on, a second button restores missing demo records
 * on the server (tasks20 T156); it never deletes or undoes what people did.
 */
const STEPS: DemoStep[] = [
  { key: 'asn', route: '/inbound/asn', status: 'Real' },
  { key: 'receive', route: '/inbound/receiving', status: 'Real' },
  { key: 'quality', route: '/quality/inspections', status: 'Real' },
  { key: 'putaway', route: '/tasks/putaway', status: 'Real' },
  { key: 'order', route: '/sales-orders', status: 'Real' },
  { key: 'pick', route: '/outbound/picking', status: 'Real' },
  { key: 'dispatch', route: '/outbound/dispatch', status: 'Real' },
  { key: 'erp', route: '/integrations', status: 'Simulated' },
  { key: 'tower', route: '/ai/control-tower', status: 'Real' },
];

/** Tier C roadmap (tasks20 T207-T214): shown with its honest label, never as built. */
const ROADMAP: { key: string; status: 'Simulated' | 'Planned' }[] = [
  { key: 'voice', status: 'Planned' },
  { key: 'deliveryNote', status: 'Planned' },
  { key: 'heatExpiry', status: 'Simulated' },
  { key: 'tracking', status: 'Simulated' },
  { key: 'dockSafety', status: 'Planned' },
  { key: 'anpr', status: 'Planned' },
  { key: 'rtsp', status: 'Planned' },
  { key: 'einvoice', status: 'Planned' },
];

const STORAGE_KEY = 'perfumex.demoTour.done';

function load(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

function save(done: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(done));
  } catch {
    /* private window: progress is not kept */
  }
}

@Component({
  selector: 'app-demo-tour-page',
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    PAGE_STYLES,
    `
      ol { list-style: none; padding: 0; margin: 16px 0; display: grid; gap: 10px; }
      li { display: grid; grid-template-columns: 32px 1fr auto; gap: 12px; align-items: center; padding: 12px; border: 1px solid var(--mat-sys-outline-variant, #ccc); border-radius: 8px; }
      li.done { opacity: 0.65; }
      .n { font-weight: 600; text-align: center; }
      .label { font-size: 12px; padding: 2px 8px; border-radius: 10px; border: 1px solid currentColor; margin-inline-start: 8px; }
      .label.Simulated { color: #9a5b00; }
      .label.Real { color: #1b6e3a; }
      .label.Planned { color: #555; }
      ul.roadmap { padding-inline-start: 18px; display: grid; gap: 6px; }
      .actions { display: flex; gap: 8px; flex-wrap: wrap; }
      p.hint { margin: 4px 0 0; font-size: 13px; }
      @media (max-width: 600px) { li { grid-template-columns: 24px 1fr; } li .actions { grid-column: 1 / -1; } }
    `,
  ],
  template: `
    <section class="page">
      <p class="eyebrow">{{ 'demo.eyebrow' | t }}</p>
      <h1>{{ 'demo.title' | t }}</h1>
      <p>{{ 'demo.subtitle' | t }}</p>
      <p>{{ 'demo.progress' | t: { done: doneCount(), total: steps.length } }}</p>
      <ol>
        @for (step of steps; track step.key; let i = $index) {
          <li [class.done]="isDone(step.key)">
            <span class="n">{{ i + 1 }}</span>
            <div>
              <strong>{{ 'demo.step.' + step.key + '.title' | t }}</strong>
              <span class="label" [class]="'label ' + step.status">{{ 'ai.status.' + step.status | t }}</span>
              <p class="hint">{{ 'demo.step.' + step.key + '.hint' | t }}</p>
            </div>
            <div class="actions">
              <a [routerLink]="step.route">{{ 'demo.open' | t }}</a>
              <button type="button" (click)="toggle(step.key)">{{ (isDone(step.key) ? 'demo.undo' : 'demo.done') | t }}</button>
            </div>
          </li>
        }
      </ol>
      <h2>{{ 'demo.roadmap' | t }}</h2>
      <ul class="roadmap">
        @for (r of roadmap; track r.key) {
          <li>{{ 'demo.road.' + r.key | t }} <span class="label" [class]="'label ' + r.status">{{ 'ai.status.' + r.status | t }}</span></li>
        }
      </ul>
      <button type="button" (click)="reset()">{{ 'demo.reset' | t }}</button>
      <p class="hint">{{ 'demo.resetNote' | t }}</p>
      @if (serverReset()) {
        <button type="button" (click)="restoreData()">{{ 'demo.restoreData' | t }}</button>
        <p class="hint">{{ restored() ? ('demo.restored' | t) : ('demo.restoreNote' | t) }}</p>
      }
    </section>
  `,
})
export class DemoTourPage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly serverReset = signal(false);
  readonly restored = signal(false);

  ngOnInit(): void {
    this.http.get<{ allowed: boolean }>(`${environment.apiBaseUrl}/demo/reset`).subscribe({ next: (r) => this.serverReset.set(r.allowed), error: () => undefined });
  }

  restoreData(): void {
    this.http.post(`${environment.apiBaseUrl}/demo/reset`, {}).subscribe({ next: () => this.restored.set(true), error: () => undefined });
  }

  readonly steps = STEPS;
  readonly roadmap = ROADMAP;
  private readonly done = signal<string[]>(load());
  readonly doneCount = computed(() => this.done().length);

  isDone(key: string): boolean {
    return this.done().includes(key);
  }

  toggle(key: string): void {
    const next = this.isDone(key) ? this.done().filter((k) => k !== key) : [...this.done(), key];
    this.done.set(next);
    save(next);
  }

  reset(): void {
    this.done.set([]);
    save([]);
  }
}
