import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';

export interface ScanResult {
  /** The code after the prefix was removed. */
  code: string;
  /** Everything the scanner typed, including prefix and suffix. */
  raw: string;
}

let audioContext: AudioContext | null = null;

/** A short tone for success or error. Silent when audio is not available. */
function beep(frequency: number, durationMs: number): void {
  try {
    audioContext ??= new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.value = 0.08;
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + durationMs / 1000);
  } catch {
    // No audio device or policy blocks it: the visual feedback still shows.
  }
}

/**
 * Barcode input for keyboard-wedge scanners (they type the code very fast and end it with Enter or Tab).
 * - A burst of keys that arrive within `maxIntervalMs` of each other is read as a scan; a person typing is not.
 * - `prefix` is removed when the scanner sends one; `suffix` is the key that ends a scan.
 * - `pattern` (a regular expression) rejects codes of the wrong shape with an inline message.
 * - Success gives a high beep and a green flash; an error gives a low beep and a red flash.
 * - Focuses itself when `autofocus` is set, so the next scan lands in the right field.
 */
@Component({
  selector: 'app-barcode-input',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(BarcodeInputComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-field
      [label]="label()"
      [labelFor]="id"
      [required]="required()"
      [hint]="hint()"
      [hintId]="hintId"
      [error]="errorText()"
      [errorId]="errorId"
      [readOnly]="readOnly()"
    >
      <input
        #field
        class="ctl bc"
        [class.bc--ok]="flash() === 'ok'"
        [class.bc--error]="flash() === 'error'"
        type="text"
        autocomplete="off"
        spellcheck="false"
        [attr.id]="id"
        [attr.placeholder]="placeholder() ?? tr('scan.ready')"
        [attr.aria-invalid]="errorText() ? 'true' : null"
        [attr.aria-required]="required() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [value]="text()"
        [disabled]="isDisabled()"
        [readOnly]="readOnly()"
        (input)="handleInput($event)"
        (keydown)="handleKeydown($event)"
        (blur)="handleBlur()"
      />
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .bc {
        font-family: ui-monospace, monospace;
        letter-spacing: 0.04em;
        transition: background-color 0.2s, border-color 0.2s;
      }
      .bc--ok {
        border-color: #2e7d32;
        background: color-mix(in srgb, #2e7d32 12%, var(--color-surface));
      }
      .bc--error {
        border-color: var(--color-danger);
        background: color-mix(in srgb, var(--color-danger) 10%, var(--color-surface));
      }
    `,
  ],
})
export class BarcodeInputComponent implements ControlValueAccessor, AfterViewInit {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Characters the scanner adds before the code, removed from the result. */
  readonly prefix = input<string>('');
  /** Key that ends a scan. */
  readonly suffix = input<'Enter' | 'Tab'>('Enter');
  /** Longest gap in milliseconds between two keys of one scan. */
  readonly maxIntervalMs = input(40);
  /** Shortest code that counts as a scan. */
  readonly minLength = input(4);
  /** Regular expression the code must match, for example "^[0-9]{13}$". Empty accepts anything. */
  readonly pattern = input<string>('');
  readonly autofocus = input(false);

  readonly scanned = output<ScanResult>();
  readonly rejected = output<ScanResult>();

  private readonly language = inject(LanguageService);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  readonly id = nextFormId('bc');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly text = signal('');
  readonly flash = signal<'ok' | 'error' | null>(null);
  readonly rejectedReason = signal<string | null>(null);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly errorText = computed(() => this.error() ?? this.rejectedReason());
  readonly describedBy = computed(() => describedByIds(this.errorText(), this.errorId, this.hint(), this.hintId));
  private lastKeyAt = 0;
  private burst = 0;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;
  private propagate: (value: string | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  ngAfterViewInit(): void {
    if (this.autofocus()) {
      queueMicrotask(() => this.field()?.nativeElement.focus());
    }
  }

  handleInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
  }

  handleKeydown(event: KeyboardEvent): void {
    const now = performance.now();
    const isTerminator = event.key === this.suffix() || (this.suffix() === 'Tab' && event.key === 'Tab');
    if (!isTerminator && event.key.length === 1) {
      // Keys that arrive quickly belong to one scan; a slow key starts a new run.
      this.burst = now - this.lastKeyAt <= this.maxIntervalMs() ? this.burst + 1 : 1;
      this.lastKeyAt = now;
      return;
    }
    if (!isTerminator) return;

    const wasScan = this.burst >= this.minLength() && now - this.lastKeyAt <= this.maxIntervalMs() * 2;
    this.burst = 0;
    if (!wasScan) {
      // Typed by a person: keep the text and let Enter behave normally.
      this.commitText();
      return;
    }
    event.preventDefault();
    this.handleScan(this.text());
  }

  handleBlur(): void {
    this.touchedFn();
    this.burst = 0;
  }

  writeValue(value: string | null): void {
    this.text.set(value ?? '');
    this.rejectedReason.set(null);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }

  /** Clears the field and focuses it again, ready for the next scan. */
  reset(): void {
    this.text.set('');
    this.propagate(null);
    this.field()?.nativeElement.focus();
  }

  private handleScan(raw: string): void {
    const trimmed = raw.trim();
    let code = trimmed;
    const prefix = this.prefix();
    if (prefix && code.startsWith(prefix)) {
      code = code.slice(prefix.length);
    }
    const pattern = this.pattern();
    const shapeOk = !pattern || new RegExp(pattern).test(code);
    if (code.length === 0 || !shapeOk) {
      const message = this.tr('scan.invalid', { reason: code.length === 0 ? this.tr('scan.empty') : this.tr('scan.shape') });
      this.rejectedReason.set(message);
      this.announce('error');
      this.rejected.emit({ code, raw });
      return;
    }
    this.rejectedReason.set(null);
    this.text.set(code);
    this.propagate(code);
    this.announce('ok');
    this.scanned.emit({ code, raw });
  }

  private commitText(): void {
    const text = this.text().trim();
    this.propagate(text.length > 0 ? text : null);
  }

  private announce(result: 'ok' | 'error'): void {
    if (result === 'ok') {
      beep(1320, 120);
    } else {
      beep(220, 260);
    }
    this.flash.set(result);
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.flash.set(null), 600);
  }
}
