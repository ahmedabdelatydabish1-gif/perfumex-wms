import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AI_PAGE_STYLES } from './ai-pages';
import { AiStatusLabelComponent } from './ai-status-label.component';

interface Camera {
  id: string;
  code: string;
  name: string;
  role: string;
  source: string;
  sourceLabel: string;
  sourceRef: string;
  isActive: boolean;
  lastEventAt: string | null;
  lastEvidenceKey: string | null;
}

interface VisionEvent {
  id: string;
  cameraCode: string;
  eventType: string;
  sourceLabel: string;
  count: number;
  expectedCount: number | null;
  confidence: number;
  detector: string;
  reference: string | null;
  evidenceKey: string | null;
  occurredAt: string;
  outcome: string;
  needsResolution: boolean;
  resolution: string | null;
}

/**
 * Cameras and vision (tasks20 T161, T171, T172). Each tile says "sample clip" or "Real webcam"; events show the backend's outcome,
 * and a person resolves a mismatch. Snapshots are face-blurred. Dock safety, ANPR and RTSP/ONVIF are shown as Planned.
 * The webcam moment shows the browser camera only: nothing is recorded or sent.
 */
@Component({
  selector: 'app-ai-vision',
  standalone: true,
  imports: [TranslatePipe, AiStatusLabelComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    AI_PAGE_STYLES,
    `
      .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; margin-bottom: 20px; }
      .tile { border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); overflow: hidden; }
      .tile img, .tile video, .tile .empty { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block; background: #111; }
      .tile .empty { display: grid; place-items: center; color: #aaa; font-size: 12px; }
      .tile .meta { padding: 8px 10px; font-size: 13px; display: grid; gap: 4px; }
      .badge { justify-self: start; font-size: 11px; padding: 1px 8px; border-radius: 10px; border: 1px solid currentColor; }
      .badge.sample { color: #9a5b00; }
      .badge.live { color: #b91c1c; }
      .out-Mismatch, .out-NoSystemMovement, .out-NoTaskOrPermit { color: #b91c1c; font-weight: 600; }
      .out-Matched { color: #1b6e3a; }
      .planned { display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 16px; }
      .resolve { display: flex; gap: 6px; flex-wrap: wrap; }
      .resolve input { min-width: 160px; flex: 1; }
      h2 { font-size: 15px; margin: 16px 0 8px; }
    `,
  ],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'ai.eyebrow' | t }}</div>
        <div class="ai-head-row">
          <h1 class="pp-title">{{ 'ai.vision.title' | t }}</h1>
          <app-ai-status-label status="Real" />
        </div>
        <p class="pp-subtitle">{{ 'vis.subtitle' | t }}</p>
      </div>
    </header>

    <div class="planned">
      <span>{{ 'vis.plannedLead' | t }}</span>
      @for (p of planned; track p) {
        <span>{{ 'vis.planned.' + p | t }} <app-ai-status-label status="Planned" /></span>
      }
    </div>

    @if (error()) {
      <p class="ai-note">{{ error() }}</p>
    }

    <h2>{{ 'vis.cameras' | t }}</h2>
    <div class="wall">
      @for (c of cameras(); track c.id) {
        <div class="tile">
          @if (images()[c.lastEvidenceKey ?? '']; as src) {
            <img [src]="src" [alt]="c.name" />
          } @else {
            <div class="empty">{{ 'vis.noSnapshot' | t }}</div>
          }
          <div class="meta">
            <strong>{{ c.code }} · {{ c.name }}</strong>
            <span class="badge" [class.sample]="c.source === 'SampleClip'" [class.live]="c.source !== 'SampleClip'">
              {{ (c.source === 'SampleClip' ? 'vis.sampleClip' : 'vis.realWebcam') | t }}
            </span>
            <span>{{ 'vis.role.' + c.role | t }}</span>
          </div>
        </div>
      } @empty {
        <p class="ai-note">{{ 'vis.noCameras' | t }}</p>
      }

      <div class="tile">
        @if (webcamOn()) {
          <video #webcam autoplay muted playsinline></video>
        } @else {
          <div class="empty">{{ 'vis.webcamOff' | t }}</div>
        }
        <div class="meta">
          <strong>{{ 'vis.webcam' | t }}</strong>
          <span class="badge live">{{ 'vis.realWebcam' | t }}</span>
          <span>{{ 'vis.webcamNote' | t }}</span>
          <button type="button" (click)="toggleWebcam()">{{ (webcamOn() ? 'vis.webcamStop' : 'vis.webcamStart') | t }}</button>
        </div>
      </div>
    </div>

    <h2>{{ 'vis.events' | t }}</h2>
    <label><input type="checkbox" [(ngModel)]="openOnly" (change)="loadEvents()" /> {{ 'vis.openOnly' | t }}</label>
    <section class="pp-panel ai-scroll">
      <table class="ai-table">
        <thead>
          <tr>
            <th>{{ 'vis.col.time' | t }}</th>
            <th>{{ 'vis.col.camera' | t }}</th>
            <th>{{ 'vis.col.type' | t }}</th>
            <th>{{ 'vis.col.count' | t }}</th>
            <th>{{ 'vis.col.outcome' | t }}</th>
            <th>{{ 'vis.col.reference' | t }}</th>
            <th>{{ 'vis.col.action' | t }}</th>
          </tr>
        </thead>
        <tbody>
          @for (e of events(); track e.id) {
            <tr>
              <td>{{ e.occurredAt.slice(0, 16).replace('T', ' ') }}</td>
              <td>{{ e.cameraCode }} <span class="badge sample">{{ (e.sourceLabel === 'sample clip' ? 'vis.sampleClip' : 'vis.realWebcam') | t }}</span></td>
              <td>{{ 'vis.type.' + e.eventType | t }}</td>
              <td>{{ e.count }}@if (e.expectedCount !== null) { / {{ e.expectedCount }} } <small>({{ (e.confidence * 100).toFixed(0) }}%)</small></td>
              <td [class]="'out-' + e.outcome">{{ 'vis.outcome.' + e.outcome | t }}</td>
              <td><span class="ai-code">{{ e.reference ?? '' }}</span></td>
              <td>
                @if (e.needsResolution) {
                  <div class="resolve">
                    <input [(ngModel)]="notes[e.id]" [placeholder]="'vis.resolveHint' | t" />
                    <button type="button" (click)="resolve(e)">{{ 'vis.resolve' | t }}</button>
                  </div>
                } @else if (e.resolution) {
                  {{ e.resolution }}
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7">{{ 'vis.noEvents' | t }}</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class AiVisionPage implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/vision`;
  private readonly webcamRef = viewChild<ElementRef<HTMLVideoElement>>('webcam');
  private stream: MediaStream | null = null;
  private readonly urls: string[] = [];

  readonly planned = ['dockSafety', 'anpr', 'rtsp'];
  readonly cameras = signal<Camera[]>([]);
  readonly events = signal<VisionEvent[]>([]);
  readonly images = signal<Record<string, string>>({});
  readonly error = signal<string | null>(null);
  readonly webcamOn = signal(false);
  openOnly = false;
  notes: Record<string, string> = {};

  ngOnInit(): void {
    this.http.get<Camera[]>(`${this.base}/cameras`).subscribe({
      next: (cams) => {
        this.cameras.set(cams);
        cams.filter((c) => c.lastEvidenceKey).forEach((c) => this.loadImage(c.lastEvidenceKey!));
      },
      error: (e) => this.error.set(problemOf(e)?.detail ?? problemOf(e)?.title ?? 'Error'),
    });
    this.loadEvents();
  }

  loadEvents(): void {
    this.http.get<VisionEvent[]>(`${this.base}/events`, { params: { openOnly: this.openOnly } }).subscribe({
      next: (ev) => this.events.set(ev),
      error: (e) => this.error.set(problemOf(e)?.detail ?? problemOf(e)?.title ?? 'Error'),
    });
  }

  private loadImage(key: string): void {
    this.http.get(`${this.base}/evidence/${encodeURIComponent(key)}`, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.urls.push(url);
        this.images.update((m) => ({ ...m, [key]: url }));
      },
      error: () => undefined,
    });
  }

  resolve(e: VisionEvent): void {
    const resolution = (this.notes[e.id] ?? '').trim();
    this.http.post<VisionEvent>(`${this.base}/events/${e.id}/resolve`, { resolution }).subscribe({
      next: (updated) => this.events.update((list) => list.map((x) => (x.id === updated.id ? updated : x))),
      error: (err) => this.error.set(problemOf(err)?.detail ?? problemOf(err)?.title ?? 'Error'),
    });
  }

  async toggleWebcam(): Promise<void> {
    if (this.webcamOn()) {
      this.stopWebcam();
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      this.webcamOn.set(true);
      queueMicrotask(() => {
        const video = this.webcamRef()?.nativeElement;
        if (video) video.srcObject = this.stream;
      });
    } catch {
      this.error.set('webcam');
    }
  }

  private stopWebcam(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.webcamOn.set(false);
  }

  ngOnDestroy(): void {
    this.stopWebcam();
    this.urls.forEach((u) => URL.revokeObjectURL(u));
  }
}
