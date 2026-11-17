import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';

/** True when a file matches an accept list such as "image/*,.pdf". An empty list accepts everything. */
export function matchesAccept(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0);
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

/**
 * File and image upload with drag & drop, keyboard access, type and size checks, previews for images,
 * progress and replace/remove. The value is the list of chosen files; the parent does the upload and
 * passes its progress (0-100) back in.
 */
@Component({
  selector: 'app-file-upload',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(FileUploadComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-field
      [label]="label()"
      [labelFor]="null"
      [required]="required()"
      [hint]="hint()"
      [hintId]="hintId"
      [error]="errorText()"
      [errorId]="errorId"
      [readOnly]="readOnly()"
    >
      <div class="fu">
        @if (files().length === 0 || multiple()) {
          <div
            class="fu__drop"
            role="button"
            tabindex="0"
            [class.fu__drop--over]="dragOver()"
            [class.fu__drop--disabled]="isDisabled()"
            [attr.aria-disabled]="isDisabled()"
            [attr.aria-describedby]="describedBy()"
            (click)="openPicker()"
            (keydown.enter)="openPicker(); $event.preventDefault()"
            (keydown.space)="openPicker(); $event.preventDefault()"
            (dragover)="onDragOver($event)"
            (dragleave)="dragOver.set(false)"
            (drop)="onDrop($event)"
          >
            {{ 'file.drop' | t }}
            <span class="fu__link">{{ 'file.choose' | t }}</span>
          </div>
        }
        <input
          #picker
          class="fu__native"
          type="file"
          [attr.accept]="accept() || null"
          [attr.multiple]="multiple() ? '' : null"
          [disabled]="isDisabled()"
          (change)="onPicked($event)"
        />
        @for (file of files(); track $index; let i = $index) {
          <div class="fu__item">
            @if (previews()[i]; as url) {
              <img class="fu__preview" [src]="url" [alt]="'file.preview' | t: { name: file.name }" />
            }
            <div class="fu__meta">
              <span class="fu__name">{{ file.name }}</span>
              <span class="fu__size">{{ formatSize(file.size) }}</span>
              @if (progress() !== null && i === files().length - 1 && progress()! < 100) {
                <div class="fu__progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="progress()">
                  <span [style.width.%]="progress()"></span>
                </div>
                <span class="fu__size">{{ 'file.uploading' | t: { n: progress()! } }}</span>
              }
            </div>
            @if (!isDisabled()) {
              @if (!multiple()) {
                <button type="button" class="fu__btn" (click)="openPicker()">{{ 'file.replace' | t }}</button>
              }
              <button type="button" class="fu__btn fu__btn--danger" (click)="remove(i)">{{ 'file.remove' | t }}</button>
            }
          </div>
        }
      </div>
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .fu {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
      }
      .fu__native {
        display: none;
      }
      .fu__drop {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: var(--space-2);
        min-height: 88px;
        padding: var(--space-4);
        border: 2px dashed var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-surface);
        color: var(--color-muted);
        text-align: center;
        cursor: pointer;
      }
      .fu__drop:focus-visible {
        outline: 2px solid var(--color-brand);
        outline-offset: 2px;
      }
      .fu__drop--over {
        border-color: var(--color-brand);
        background: color-mix(in srgb, var(--color-brand) 8%, transparent);
      }
      .fu__drop--disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }
      .fu__link {
        color: var(--color-brand);
        font-weight: var(--font-weight-strong);
      }
      .fu__item {
        display: flex;
        align-items: center;
        gap: var(--space-3);
        padding: var(--space-2);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
      }
      .fu__preview {
        width: 56px;
        height: 56px;
        object-fit: cover;
        border-radius: var(--radius-sm);
      }
      .fu__meta {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-width: 0;
      }
      .fu__name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fu__size {
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .fu__progress {
        height: 6px;
        margin: var(--space-1) 0;
        border-radius: 999px;
        background: var(--color-border);
        overflow: hidden;
      }
      .fu__progress span {
        display: block;
        height: 100%;
        background: var(--color-brand);
      }
      .fu__btn {
        min-height: 32px;
        padding: 0 var(--space-2);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        color: var(--color-brand);
        font: inherit;
        font-size: var(--font-size-sm);
        cursor: pointer;
      }
      .fu__btn--danger {
        color: var(--color-danger);
      }
    `,
  ],
})
export class FileUploadComponent implements ControlValueAccessor, OnDestroy {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Accept list, for example "image/*" or ".pdf,.xlsx". Empty accepts any file. */
  readonly accept = input<string>('');
  /** Largest file in megabytes. */
  readonly maxSizeMb = input(10);
  readonly multiple = input(false);
  /** Upload progress from the parent, 0 to 100, or null when no upload is running. */
  readonly progress = input<number | null>(null);

  private readonly language = inject(LanguageService);
  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');
  readonly hintId = nextFormId('fu-hint');
  readonly errorId = `${this.hintId}-error`;
  readonly files = signal<File[]>([]);
  readonly previews = signal<(string | null)[]>([]);
  readonly dragOver = signal(false);
  readonly localError = signal<string | null>(null);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly errorText = computed(() => this.error() ?? this.localError());
  readonly describedBy = computed(() => describedByIds(this.errorText(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: File[]) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  openPicker(): void {
    if (!this.isDisabled()) this.picker()?.nativeElement.click();
  }

  onPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.isDisabled()) this.dragOver.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    if (this.isDisabled()) return;
    this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  remove(index: number): void {
    const next = this.files().filter((_, i) => i !== index);
    this.localError.set(null);
    this.commit(next);
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  writeValue(value: File[] | null): void {
    this.setFiles(value ?? []);
  }

  registerOnChange(fn: (value: File[]) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }

  ngOnDestroy(): void {
    this.revokePreviews();
  }

  private addFiles(incoming: File[]): void {
    const lang = this.language.lang();
    const maxBytes = this.maxSizeMb() * 1024 * 1024;
    const accepted: File[] = [];
    for (const file of incoming) {
      if (!matchesAccept(file, this.accept())) {
        this.localError.set(translateText(lang, 'file.wrongType', { name: file.name }));
        continue;
      }
      if (file.size > maxBytes) {
        this.localError.set(translateText(lang, 'file.tooLarge', { name: file.name, max: this.maxSizeMb() }));
        continue;
      }
      accepted.push(file);
    }
    if (accepted.length === 0) return;
    this.localError.set(null);
    const next = this.multiple() ? [...this.files(), ...accepted] : accepted.slice(0, 1);
    this.commit(next);
  }

  private commit(files: File[]): void {
    this.setFiles(files);
    this.propagate(files);
  }

  private setFiles(files: File[]): void {
    this.revokePreviews();
    this.files.set(files);
    this.previews.set(files.map((file) => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null)));
  }

  private revokePreviews(): void {
    for (const url of this.previews()) {
      if (url) URL.revokeObjectURL(url);
    }
  }
}
