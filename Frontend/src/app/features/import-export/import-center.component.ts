import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { CommitImportPayload, ImportExportService, ImportPayload, ImportPreviewResult, ImportRow } from './import-export.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

const REQUIRED_COLUMNS = ['SKU', 'NameEn', 'CategoryCode', 'BaseUom', 'TrackingMethod'];
const CANONICAL_COLUMNS = ['SKU', 'NameEn', 'NameAr', 'CategoryCode', 'BrandCode', 'BaseUom', 'Barcode', 'TrackingMethod', 'MinStock', 'MaxStock'];
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 5000;

type ImportPolicy = 'SkipFailed' | 'AbortAll';

@Component({
  selector: 'app-import-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    :host { display:block; }
    .ie-page { display:grid; gap:20px; direction:rtl; }
    .ie-hero { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:clamp(22px,4vw,34px); border:1px solid rgba(201,169,97,.28); border-radius:20px; background:radial-gradient(circle at 12% 0%,rgba(201,169,97,.14),transparent 38%),linear-gradient(135deg,rgba(19,25,32,.98),rgba(12,17,23,.98)); }
    .ie-eyebrow { color:#dfc282; font-size:12px; font-weight:800; letter-spacing:.08em; }
    .ie-title { margin:8px 0; color:#f7f3e8; font-size:clamp(24px,3vw,34px); font-weight:800; }
    .ie-subtitle { max-width:720px; margin:0; color:#aeb4ba; line-height:1.8; font-size:14px; }
    .ie-hero-mark { flex:0 0 76px; width:76px; height:76px; display:grid; place-items:center; border:1px solid rgba(201,169,97,.25); border-radius:22px; color:#dfc282; background:rgba(201,169,97,.1); font-size:34px; }
    .ie-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
    .ie-card { min-width:0; padding:22px; border:1px solid rgba(201,169,97,.2); border-radius:18px; background:linear-gradient(160deg,rgba(22,29,37,.98),rgba(15,20,27,.98)); box-shadow:0 12px 32px rgba(0,0,0,.22); }
    .ie-card-head { display:flex; align-items:flex-start; gap:14px; margin-bottom:20px; }
    .ie-step { flex:0 0 38px; width:38px; height:38px; display:grid; place-items:center; color:#171a1e; font-weight:900; border-radius:12px; background:linear-gradient(135deg,#e4ca8d,#bd9950); }
    .ie-card h2 { margin:0; color:#f0ece1; font-size:17px; }
    .ie-card-head p { margin:5px 0 0; color:#98a0a8; font-size:12px; line-height:1.7; }
    .ie-field-label { display:block; margin-bottom:8px; color:#d8d4ca; font-size:13px; font-weight:700; }
    .ie-select,.ie-input { width:100%; min-height:46px; padding:0 13px; border:1px solid rgba(201,169,97,.28); border-radius:11px; outline:none; background:#0d1218; color:#f0ece1; }
    .ie-select:focus,.ie-input:focus { border-color:#dfc282; box-shadow:0 0 0 3px rgba(201,169,97,.12); }
    .ie-button-row { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; }
    .ie-action { min-height:42px; display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:0 15px; border:1px solid rgba(201,169,97,.34); border-radius:11px; color:#f2e6c9; background:rgba(201,169,97,.1); font-weight:700; cursor:pointer; transition:.18s ease; }
    .ie-action:hover:not(:disabled) { transform:translateY(-1px); background:rgba(201,169,97,.18); border-color:#dfc282; }
    .ie-action--primary { color:#171a1e; background:linear-gradient(135deg,#e4ca8d,#bd9950); border-color:transparent; }
    .ie-action:disabled { opacity:.55; cursor:wait; }
    .ie-file-picker { display:grid; gap:9px; }
    .ie-file-input { width:100%; padding:14px; border:1px dashed rgba(148,157,165,.35); border-radius:13px; color:#ddd9ce; background:rgba(255,255,255,.018); }
    .ie-file-meta { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; color:#aeb4ba; font-size:11px; }
    .ie-policy { margin-top:15px; }
    .ie-note { margin-top:13px; padding:11px 13px; border-radius:10px; color:#b9b6ac; background:rgba(201,169,97,.07); font-size:12px; line-height:1.7; }
    .ie-feedback { padding:12px 15px; border-radius:12px; font-size:13px; line-height:1.7; }
    .ie-feedback--ok { color:#9bd2af; background:rgba(56,142,91,.12); border:1px solid rgba(77,170,112,.24); }
    .ie-feedback--error { color:#f0aaa0; background:rgba(174,63,53,.12); border:1px solid rgba(196,87,76,.25); }
    .ie-preview { display:grid; gap:12px; margin-top:16px; padding:14px; border:1px solid rgba(201,169,97,.16); border-radius:13px; background:rgba(0,0,0,.12); }
    .ie-preview-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
    .ie-preview-stat { padding:10px; border-radius:9px; background:rgba(255,255,255,.035); }
    .ie-preview-stat span { display:block; color:#9ca4aa; font-size:10px; }
    .ie-preview-stat strong { display:block; margin-top:5px; color:#eee9dd; font-size:17px; }
    .ie-errors { display:grid; gap:7px; max-height:220px; overflow:auto; }
    .ie-error-row { padding:9px 10px; border:1px solid rgba(196,87,76,.18); border-radius:9px; color:#e5b2aa; background:rgba(174,63,53,.06); font-size:11px; line-height:1.6; }
    .ie-error-row strong { color:#f0aaa0; }
    .ie-empty { color:#aeb4ba; font-size:12px; line-height:1.7; }
    @media(max-width:760px) { .ie-grid { grid-template-columns:1fr; } .ie-hero-mark { flex-basis:58px; width:58px; height:58px; border-radius:17px; } }
    @media(max-width:520px) { .ie-hero { align-items:flex-start; } .ie-hero-mark { display:none; } .ie-card { padding:17px; } .ie-button-row { flex-direction:column; } .ie-action { width:100%; } .ie-preview-stats { grid-template-columns:1fr; } }
  `],
  template: `
    <main class="ie-page" dir="rtl" lang="ar">
      <header class="ie-hero">
        <div><div class="ie-eyebrow">إدارة البيانات</div><h1 class="ie-title">استيراد وتصدير البيانات</h1><p class="ie-subtitle">نزّل قالب الأصناف، استورد ملف CSV مع معاينة للتحقق قبل الحفظ، أو صدّر سجلات الأصناف الموجودة.</p></div>
        <div class="ie-hero-mark" aria-hidden="true">↕</div>
      </header>

      @if (notice()) { <div class="ie-feedback" [class.ie-feedback--ok]="noticeType() === 'success'" [class.ie-feedback--error]="noticeType() === 'error'" role="status">{{ notice() }}</div> }

      <div class="ie-grid">
        <section class="ie-card">
          <div class="ie-card-head"><span class="ie-step">١</span><div><h2>تصدير البيانات أو تنزيل قالب</h2><p>التصدير والقالب متاحان للأصناف، وبنفس الأعمدة التي يقبلها الاستيراد.</p></div></div>
          <label class="ie-field-label" for="entityType">نوع البيانات</label>
          <select id="entityType" [(ngModel)]="selectedEntity" class="ie-select"><option value="Items">الأصناف</option></select>
          <div class="ie-button-row">
            <button class="ie-action" (click)="downloadTemplate()" [disabled]="busy() !== null" type="button">{{ busy() === 'template' ? 'جارٍ تجهيز القالب…' : 'تنزيل قالب CSV' }}</button>
            <button class="ie-action ie-action--primary" (click)="exportData()" [disabled]="busy() !== null" type="button">{{ busy() === 'export' ? 'جارٍ تصدير البيانات…' : 'تصدير الأصناف CSV' }}</button>
          </div>
          <div class="ie-note">القالب يحتوي على عناوين الأعمدة فقط. صدّر الأصناف الحالية إذا أردت الاطلاع على الأكواد الموجودة؛ التصدير يضم حتى 5,000 سجل.</div>
        </section>

        <section class="ie-card">
          <div class="ie-card-head"><span class="ie-step">٢</span><div><h2>استيراد ملف أصناف</h2><p>ارفع CSV، راجع الصفوف والأخطاء، ثم اعتمد الاستيراد. لا تُحفظ أي بيانات قبل خطوة الاعتماد.</p></div></div>
          <div class="ie-file-picker">
            <label class="ie-field-label" for="importFile">ملف CSV</label>
            <input id="importFile" class="ie-file-input" type="file" accept=".csv,text/csv" (change)="onFileSelected($event)" [disabled]="busy() !== null || readingFile()" />
            @if (fileName()) { <div class="ie-file-meta"><span>{{ fileName() }}</span><span>{{ rows().length | number }} صف · {{ fileSizeLabel() }}</span></div> }
          </div>
          <div class="ie-button-row">
            <button class="ie-action" type="button" (click)="preview()" [disabled]="!rows().length || busy() !== null">{{ busy() === 'preview' ? 'جارٍ التحقق…' : 'معاينة والتحقق' }}</button>
          </div>
          <div class="ie-policy">
            <label class="ie-field-label" for="importPolicy">طريقة التعامل مع الصفوف غير الصالحة</label>
            <select id="importPolicy" class="ie-select" [(ngModel)]="policy" [disabled]="busy() !== null">
              <option value="SkipFailed">استيراد الصفوف السليمة وتجاوز غير الصالح</option>
              <option value="AbortAll">إلغاء الاستيراد كاملًا عند وجود خطأ</option>
            </select>
          </div>
          <div class="ie-note">الاستيراد الحالي للأصناف فقط، بصيغة CSV UTF-8، بحد أقصى 2 ميجابايت و5,000 صف. تأكد من صحة أكواد الفئة والوحدة وطريقة التتبع.</div>

          @if (previewResult(); as result) {
            <div class="ie-preview" aria-live="polite">
              <strong>نتيجة المعاينة</strong>
              <div class="ie-preview-stats">
                <div class="ie-preview-stat"><span>إجمالي الصفوف</span><strong>{{ result.totalRows }}</strong></div>
                <div class="ie-preview-stat"><span>صالحة</span><strong>{{ result.validRows }}</strong></div>
                <div class="ie-preview-stat"><span>بها أخطاء</span><strong>{{ result.invalidRows }}</strong></div>
              </div>
              @if (result.errors.length) {
                <div class="ie-errors" role="list" aria-label="أخطاء المعاينة">
                  @for (error of result.errors; track $index) { <div class="ie-error-row" role="listitem"><strong>صف {{ error.rowNumber }} · {{ error.column }}:</strong> {{ error.message }} <span>— {{ error.fixHint }}</span></div> }
                </div>
              } @else { <div class="ie-empty">كل الصفوف اجتازت التحقق. يمكنك اعتماد الاستيراد.</div> }
              @if (policy === 'AbortAll' && result.invalidRows > 0) { <div class="ie-feedback ie-feedback--error">اختر تجاوز الصفوف غير الصالحة أو صحح الملف وأعد المعاينة؛ سياسة الإلغاء لا تسمح بالاعتماد مع أخطاء.</div> }
              <button class="ie-action ie-action--primary" type="button" (click)="commit()" [disabled]="busy() !== null || committed() || result.validRows === 0 || (policy === 'AbortAll' && result.invalidRows > 0)">{{ committed() ? 'تم اعتماد هذا الملف' : busy() === 'commit' ? 'جارٍ اعتماد الاستيراد…' : 'اعتماد استيراد ' + result.validRows + ' صف' }}</button>
            </div>
          }
        </section>
      </div>
    </main>
  `
})
export class ImportCenterComponent {
  private readonly service = inject(ImportExportService);
  selectedEntity = 'Items';
  policy: ImportPolicy = 'SkipFailed';
  readonly busy = signal<'template' | 'export' | 'preview' | 'commit' | null>(null);
  readonly notice = signal('');
  readonly noticeType = signal<'success' | 'error'>('success');
  readonly readingFile = signal(false);
  readonly fileName = signal('');
  readonly fileSizeLabel = signal('');
  readonly rows = signal<ImportRow[]>([]);
  readonly previewResult = signal<ImportPreviewResult | null>(null);
  readonly committed = signal(false);

  downloadTemplate(): void { this.download('template'); }
  exportData(): void { this.download('export'); }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.clearNotice();
    this.rows.set([]);
    this.previewResult.set(null);
    this.committed.set(false);
    this.fileName.set('');
    this.fileSizeLabel.set('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      this.showError('اختر ملف CSV بامتداد .csv.');
      input.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.showError('حجم الملف يتجاوز الحد المسموح وهو 2 ميجابايت.');
      input.value = '';
      return;
    }

    this.readingFile.set(true);
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const matrix = this.parseCsv(text);
      if (matrix.length < 2) throw new Error('الملف يجب أن يحتوي على صف العناوين وصف بيانات واحد على الأقل.');
      const headers = this.normalizeHeaders(matrix[0]);
      const missing = REQUIRED_COLUMNS.filter(column => !headers.includes(column));
      if (missing.length) throw new Error(`الأعمدة المطلوبة غير موجودة: ${missing.join(', ')}`);
      if (matrix.length - 1 > MAX_ROWS) throw new Error(`الملف يتجاوز الحد الأقصى وهو ${MAX_ROWS} صف.`);
      const dataRows = matrix.slice(1).filter(row => row.some(value => value.trim() !== ''));
      if (!dataRows.length) throw new Error('لا توجد صفوف بيانات في الملف.');
      const malformedRow = dataRows.findIndex(row => row.length !== headers.length);
      if (malformedRow >= 0) throw new Error(`عدد الأعمدة في الصف ${malformedRow + 2} لا يطابق صف العناوين.`);
      const mappedRows = dataRows.map(row => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ''])) as ImportRow);
      this.fileName.set(file.name);
      this.fileSizeLabel.set(this.formatFileSize(file.size));
      this.rows.set(mappedRows);
      this.showSuccess(`تمت قراءة ${mappedRows.length} صفًا. شغّل المعاينة لفحص الأكواد والبيانات قبل الحفظ.`);
    } catch (error) {
      this.showError(error instanceof Error ? error.message : 'تعذر قراءة ملف CSV.');
      input.value = '';
    } finally {
      this.readingFile.set(false);
    }
  }

  preview(): void {
    if (!this.rows().length || !this.fileName()) return;
    this.clearNotice();
    this.busy.set('preview');
    this.service.previewImport(this.payload()).pipe(finalize(() => this.busy.set(null))).subscribe({
      next: result => {
        this.previewResult.set(result);
        this.showSuccess(`انتهت المعاينة: ${result.validRows} صف صالح و${result.invalidRows} صف يحتاج تصحيحًا.`);
      },
      error: error => this.showError(this.apiError(error, 'تعذر التحقق من الملف.'))
    });
  }

  commit(): void {
    const result = this.previewResult();
    if (this.committed() || !result || !result.validRows || (this.policy === 'AbortAll' && result.invalidRows > 0)) return;
    this.clearNotice();
    this.busy.set('commit');
    const request: CommitImportPayload = { ...this.payload(), policy: this.policy };
    this.service.commitImport(request).pipe(finalize(() => this.busy.set(null))).subscribe({
      next: response => {
        this.committed.set(true);
        this.showSuccess(`اكتمل الاستيراد ${response.batchNumber}: أُضيف ${response.importedCount} صف وتُرك ${response.failedCount} صف غير صالح.`);
        this.previewResult.set({ ...result, validRows: response.importedCount, invalidRows: response.failedCount });
      },
      error: error => this.showError(this.apiError(error, 'تعذر اعتماد الاستيراد. لم يتم تأكيد حفظ الملف.'))
    });
  }

  private payload(): ImportPayload {
    return { entityType: 'Items', fileName: this.fileName(), rows: this.rows() };
  }

  private normalizeHeaders(raw: string[]): string[] {
    const canonical = new Map(CANONICAL_COLUMNS.map(column => [column.toLowerCase(), column]));
    const headers = raw.map(value => {
      const trimmed = value.trim().replace(/^\uFEFF/, '');
      const known = canonical.get(trimmed.toLowerCase());
      if (!known) throw new Error(`عمود غير مدعوم في قالب الأصناف: ${trimmed || 'بدون اسم'}`);
      return known;
    });
    if (headers.some(header => !header)) throw new Error('كل الأعمدة يجب أن يكون لها اسم.');
    const seen = new Set<string>();
    for (const header of headers) {
      const key = header.toLowerCase();
      if (seen.has(key)) throw new Error(`اسم العمود مكرر: ${header}`);
      seen.add(key);
    }
    return headers;
  }

  private parseCsv(text: string): string[][] {
    const records: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const character = text[i];
      if (character === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (character === ',' && !quoted) {
        row.push(cell); cell = '';
      } else if ((character === '\n' || character === '\r') && !quoted) {
        if (character === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(value => value.trim() !== '')) records.push(row);
        row = [];
      } else {
        cell += character;
      }
    }
    if (quoted) throw new Error('يوجد اقتباس غير مكتمل في الملف.');
    if (cell.length || row.length) {
      row.push(cell);
      if (row.some(value => value.trim() !== '')) records.push(row);
    }
    return records;
  }

  private download(kind: 'template' | 'export'): void {
    this.clearNotice();
    this.busy.set(kind);
    const request = kind === 'template'
      ? this.service.downloadTemplate(this.selectedEntity)
      : this.service.downloadExport(this.selectedEntity);
    request.pipe(finalize(() => this.busy.set(null))).subscribe({
      next: blob => {
        this.saveBlob(blob, `${this.selectedEntity}_${kind === 'template' ? 'Template' : 'Export'}.csv`);
        this.showSuccess(kind === 'template' ? 'تم تنزيل القالب بنجاح.' : 'تم تصدير بيانات الأصناف بنجاح.');
      },
      error: error => this.showError(this.apiError(error, kind === 'template' ? 'تعذر تنزيل القالب.' : 'تعذر تصدير بيانات الأصناف.'))
    });
  }

  private saveBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private apiError(error: any, fallback: string): string {
    return error?.error?.message ?? fallback;
  }

  private showSuccess(message: string): void { this.noticeType.set('success'); this.notice.set(message); }
  private showError(message: string): void { this.noticeType.set('error'); this.notice.set(message); }
  private clearNotice(): void { this.notice.set(''); }
  private formatFileSize(bytes: number): string { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }
}
