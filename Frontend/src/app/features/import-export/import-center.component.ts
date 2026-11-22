import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ImportExportService } from './import-export.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

@Component({
  selector: 'app-import-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    :host { display: block; }
    .ie-page { display: grid; gap: 20px; direction: rtl; }
    .ie-hero { display: flex; justify-content: space-between; align-items: center; gap: 20px; padding: clamp(22px, 4vw, 34px); border: 1px solid rgba(201,169,97,.28); border-radius: 20px; background: radial-gradient(circle at 12% 0%, rgba(201,169,97,.14), transparent 38%), linear-gradient(135deg, rgba(19,25,32,.98), rgba(12,17,23,.98)); }
    .ie-eyebrow { color: #dfc282; font-size: 12px; font-weight: 800; letter-spacing: .08em; }
    .ie-title { margin: 8px 0; color: #f7f3e8; font-size: clamp(24px, 3vw, 34px); font-weight: 800; }
    .ie-subtitle { margin: 0; max-width: 720px; color: #aeb4ba; line-height: 1.8; font-size: 14px; }
    .ie-hero-mark { flex: 0 0 76px; width: 76px; height: 76px; display: grid; place-items: center; border-radius: 22px; color: #dfc282; font-size: 34px; background: rgba(201,169,97,.1); border: 1px solid rgba(201,169,97,.25); }
    .ie-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 18px; }
    .ie-card { min-width: 0; padding: 22px; border: 1px solid rgba(201,169,97,.2); border-radius: 18px; background: linear-gradient(160deg, rgba(22,29,37,.98), rgba(15,20,27,.98)); box-shadow: 0 12px 32px rgba(0,0,0,.22); }
    .ie-card-head { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 20px; }
    .ie-step { flex: 0 0 38px; width: 38px; height: 38px; display: grid; place-items: center; color: #171a1e; font-weight: 900; border-radius: 12px; background: linear-gradient(135deg,#e4ca8d,#bd9950); }
    .ie-card h2 { margin: 0; color: #f0ece1; font-size: 17px; }
    .ie-card-head p { margin: 5px 0 0; color: #98a0a8; font-size: 12px; line-height: 1.7; }
    .ie-field-label { display: block; margin-bottom: 8px; color: #d8d4ca; font-size: 13px; font-weight: 700; }
    .ie-select { width: 100%; min-height: 46px; padding: 0 13px; border: 1px solid rgba(201,169,97,.28); border-radius: 11px; background: #0d1218; color: #f0ece1; outline: none; }
    .ie-select:focus { border-color: #dfc282; box-shadow: 0 0 0 3px rgba(201,169,97,.12); }
    .ie-button-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    .ie-action { min-height: 42px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 15px; border: 1px solid rgba(201,169,97,.34); border-radius: 11px; color: #f2e6c9; background: rgba(201,169,97,.1); font-weight: 700; cursor: pointer; transition: .18s ease; }
    .ie-action:hover:not(:disabled) { transform: translateY(-1px); background: rgba(201,169,97,.18); border-color: #dfc282; }
    .ie-action--primary { color: #171a1e; background: linear-gradient(135deg,#e4ca8d,#bd9950); border-color: transparent; }
    .ie-action--primary:hover:not(:disabled) { background: linear-gradient(135deg,#f0dba8,#cfaa60); }
    .ie-action:disabled { opacity: .55; cursor: wait; }
    .ie-upload-placeholder { min-height: 170px; display: flex; align-items: center; gap: 16px; padding: 20px; border: 1px dashed rgba(148,157,165,.3); border-radius: 14px; background: rgba(255,255,255,.018); }
    .ie-file-icon { flex: 0 0 52px; width: 52px; height: 52px; display: grid; place-items: center; border-radius: 15px; color: #aeb4ba; background: rgba(148,157,165,.1); font: 800 13px ui-monospace,monospace; }
    .ie-upload-placeholder strong { color: #ddd9ce; font-size: 14px; }
    .ie-upload-placeholder p { margin: 6px 0 0; color: #929aa2; font-size: 12px; line-height: 1.7; }
    .ie-soon { flex: 0 0 auto; align-self: flex-start; padding: 5px 9px; border: 1px solid rgba(148,157,165,.25); border-radius: 999px; color: #abb0b4; font-size: 11px; white-space: nowrap; }
    .ie-note { margin-top: 13px; padding: 11px 13px; border-radius: 10px; color: #b9b6ac; background: rgba(201,169,97,.07); font-size: 12px; line-height: 1.7; }
    .ie-feedback { padding: 12px 15px; border-radius: 12px; font-size: 13px; }
    .ie-feedback--ok { color: #9bd2af; background: rgba(56,142,91,.12); border: 1px solid rgba(77,170,112,.24); }
    .ie-feedback--error { color: #f0aaa0; background: rgba(174,63,53,.12); border: 1px solid rgba(196,87,76,.25); }
    @media (max-width: 760px) { .ie-grid { grid-template-columns: 1fr; } .ie-hero-mark { flex-basis: 58px; width: 58px; height: 58px; border-radius: 17px; } }
    @media (max-width: 520px) { .ie-hero { align-items: flex-start; } .ie-hero-mark { display: none; } .ie-card { padding: 17px; } .ie-button-row { flex-direction: column; } .ie-action { width: 100%; } .ie-upload-placeholder { align-items: flex-start; flex-wrap: wrap; } }
  `],
  template: `
    <main class="ie-page" dir="rtl" lang="ar">
      <header class="ie-hero">
        <div>
          <div class="ie-eyebrow">إدارة البيانات</div>
          <h1 class="ie-title">استيراد وتصدير البيانات</h1>
          <p class="ie-subtitle">حمّل قالبًا مناسبًا للبيانات، أو صدّر سجلات النوع المحدد بصيغة CSV. اختر نوع السجلات قبل بدء العملية.</p>
        </div>
        <div class="ie-hero-mark" aria-hidden="true">↕</div>
      </header>

      @if (notice()) {
        <div class="ie-feedback" [class.ie-feedback--ok]="noticeType() === 'success'" [class.ie-feedback--error]="noticeType() === 'error'" role="status">{{ notice() }}</div>
      }

      <div class="ie-grid">
        <section class="ie-card">
          <div class="ie-card-head">
            <span class="ie-step">١</span>
            <div><h2>تصدير البيانات أو تنزيل قالب</h2><p>اختر نوع السجلات، ثم نزّل القالب أو ملف التصدير المتاح.</p></div>
          </div>
          <label class="ie-field-label" for="entityType">نوع البيانات</label>
          <select id="entityType" [(ngModel)]="selectedEntity" class="ie-select">
            <option value="Items">الأصناف والرموز</option>
            <option value="Locations">مواقع المستودع</option>
            <option value="Suppliers">الموردون</option>
            <option value="Customers">العملاء</option>
            <option value="Brands">العلامات التجارية</option>
            <option value="Barcodes">الباركود</option>
          </select>
          <div class="ie-button-row">
            <button class="ie-action" (click)="downloadTemplate()" [disabled]="busy() !== null" type="button">
              {{ busy() === 'template' ? 'جارٍ تجهيز القالب…' : 'تنزيل قالب CSV' }}
            </button>
            <button class="ie-action ie-action--primary" (click)="exportData()" [disabled]="busy() !== null" type="button">
              {{ busy() === 'export' ? 'جارٍ تصدير البيانات…' : 'تصدير البيانات CSV' }}
            </button>
          </div>
          <div class="ie-note">يُحمّل التصدير السجلات التي يتيحها الخادم لهذا النوع. لا تُعرض أرقام أو نتائج افتراضية في هذه الصفحة.</div>
        </section>

        <section class="ie-card">
          <div class="ie-card-head">
            <span class="ie-step">٢</span>
            <div><h2>استيراد ملف إلى النظام</h2><p>منطقة الاستيراد جاهزة بصريًا، لكن اختيار الملف والمعاينة والاعتماد غير مفعّلة في الواجهة الحالية.</p></div>
          </div>
          <div class="ie-upload-placeholder" aria-disabled="true">
            <span class="ie-file-icon" aria-hidden="true">CSV</span>
            <div><strong>رفع الملف ومعاينة الصفوف</strong><p>بعد تفعيل الاستيراد ستظهر هنا أخطاء التحقق والصفوف المقبولة قبل حفظها.</p></div>
            <span class="ie-soon">غير مفعّل حاليًا</span>
          </div>
          <div class="ie-note">لتجنب إظهار إجراء لا يعمل، لا يمكن إسقاط ملف أو اعتماده من هذه الشاشة حاليًا.</div>
        </section>
      </div>
    </main>
  `
})
export class ImportCenterComponent {
  private readonly service = inject(ImportExportService);
  selectedEntity = 'Items';
  readonly busy = signal<'template' | 'export' | null>(null);
  readonly notice = signal('');
  readonly noticeType = signal<'success' | 'error'>('success');

  downloadTemplate(): void {
    this.download('template');
  }

  exportData(): void {
    this.download('export');
  }

  private download(kind: 'template' | 'export'): void {
    this.notice.set('');
    this.busy.set(kind);
    const request = kind === 'template'
      ? this.service.downloadTemplate(this.selectedEntity)
      : this.service.downloadExport(this.selectedEntity);

    request.pipe(finalize(() => this.busy.set(null))).subscribe({
      next: blob => {
        this.saveBlob(blob, `${this.selectedEntity}_${kind === 'template' ? 'Template' : 'Export'}.csv`);
        this.noticeType.set('success');
        this.notice.set(kind === 'template' ? 'تم تنزيل القالب بنجاح.' : 'تم تصدير البيانات بنجاح.');
      },
      error: () => {
        this.noticeType.set('error');
        this.notice.set(kind === 'template' ? 'تعذر تنزيل القالب. حاول مرة أخرى.' : 'تعذر تصدير البيانات. تحقق من الاتصال والصلاحيات.');
      }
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
}
