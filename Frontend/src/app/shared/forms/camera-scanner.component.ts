import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';

/** The part of the browser's BarcodeDetector this component uses. */
interface DetectorLike {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
type DetectorConstructor = new (options: { formats: string[] }) => DetectorLike;

// data_matrix: GS1 DataMatrix on perfume cartons (GTIN, batch, expiry; tasks20 T113).
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'data_matrix'];

/**
 * Camera scanning for tablets and phones, using the browser's BarcodeDetector.
 * When the browser has no BarcodeDetector the component says so and the keyboard scanner still works.
 * It stops after the first code and emits it; the camera is released when the panel closes.
 */
@Component({
  selector: 'app-camera-scanner',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cs">
      @if (!open()) {
        <button type="button" class="cs__open" [disabled]="disabled()" (click)="start()">
          {{ 'camera.open' | t }}
        </button>
      } @else {
        <div class="cs__panel" role="dialog" [attr.aria-label]="'camera.open' | t" (keydown.escape)="stop()">
          <video #video class="cs__video" playsinline muted></video>
          <p class="cs__status" role="status">{{ status() }}</p>
          <button type="button" class="cs__close" (click)="stop()">{{ 'camera.close' | t }}</button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .cs__open,
      .cs__close {
        min-height: 40px;
        padding: 0 var(--space-4);
        border: 1px solid var(--color-brand);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        color: var(--color-brand);
        font: inherit;
        font-weight: var(--font-weight-strong);
        cursor: pointer;
      }
      .cs__open:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .cs__panel {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        padding: var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-surface);
      }
      .cs__video {
        width: 100%;
        max-height: 320px;
        border-radius: var(--radius-sm);
        background: #000;
        object-fit: cover;
      }
      .cs__status {
        margin: 0;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .cs__close {
        align-self: flex-end;
      }
    `,
  ],
})
export class CameraScannerComponent {
  /** False hides the button, for example while the field is read-only. */
  readonly disabled = input(false);
  readonly scanned = output<string>();

  private readonly language = inject(LanguageService);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  readonly open = signal(false);
  readonly status = signal('');
  private stream: MediaStream | null = null;
  private frame: number | null = null;
  private detector: DetectorLike | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
  }

  async start(): Promise<void> {
    const ctor = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
    if (!ctor || !navigator.mediaDevices?.getUserMedia) {
      this.status.set(this.tr('camera.unsupported'));
      this.open.set(true);
      return;
    }
    this.detector = new ctor({ formats: FORMATS });
    this.open.set(true);
    this.status.set(this.tr('camera.hint'));
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch {
      this.status.set(this.tr('camera.denied'));
      return;
    }
    // Wait one frame so the video element exists in the panel.
    queueMicrotask(() => {
      const element = this.video()?.nativeElement;
      if (!element || !this.stream) return;
      element.srcObject = this.stream;
      void element.play();
      this.scan();
    });
  }

  stop(): void {
    this.release();
    this.open.set(false);
  }

  private scan(): void {
    const element = this.video()?.nativeElement;
    if (!element || !this.detector) return;
    this.detector
      .detect(element)
      .then((codes) => {
        const first = codes[0]?.rawValue;
        if (first) {
          this.scanned.emit(first);
          this.stop();
          return;
        }
        this.frame = window.setTimeout(() => this.scan(), 250);
      })
      .catch(() => {
        this.frame = window.setTimeout(() => this.scan(), 500);
      });
  }

  private release(): void {
    if (this.frame !== null) {
      clearTimeout(this.frame);
      this.frame = null;
    }
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }

  private tr(key: string): string {
    return translateText(this.language.lang(), key);
  }
}
