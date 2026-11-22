import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import { PlatformService, ConfigSettingDto } from './platform.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

interface SettingDefinition {
  key: string;
  title: string;
  description: string;
  category: string;
  type: 'boolean' | 'percentage';
}

interface SettingView extends SettingDefinition {
  values: ConfigSettingDto[];
  effectiveValue: string | null;
  loading: boolean;
  hasError: boolean;
}

const SETTING_DEFINITIONS: SettingDefinition[] = [
  {
    key: 'Inventory.FEFO.EnforceStrictly',
    title: 'تطبيق الصرف حسب الأقرب انتهاءً',
    description: 'يحفظ القيمة الافتراضية للنظام لقاعدة FEFO. تطابقها مع سلوك الصرف يعتمد على قراءة الخدمة التشغيلية لهذا المفتاح.',
    category: 'المخزون',
    type: 'boolean'
  },
  {
    key: 'PerfumeOps.DecantingMaxLossPercent',
    title: 'الحد الأقصى لفقد التجزئة',
    description: 'يحفظ حد الفقد الافتراضي كنسبة من 0 إلى 100، ويجب أن تستخدمه خدمة التجزئة حتى يؤثر على العملية.',
    category: 'عمليات العطور',
    type: 'percentage'
  }
];

@Component({
  selector: 'app-platform-settings',
  standalone: true,
  imports: [CommonModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    :host { display: block; }
    .set-page { display: grid; gap: 20px; direction: rtl; }
    .set-hero { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: clamp(22px,4vw,32px); border: 1px solid rgba(201,169,97,.27); border-radius: 20px; background: radial-gradient(circle at 8% 0%,rgba(201,169,97,.12),transparent 37%),linear-gradient(135deg,#151c24,#10151b); }
    .set-eyebrow { color: #dfc282; font-size: 12px; font-weight: 800; letter-spacing: .08em; }
    .set-title { margin: 8px 0; color: #f5f1e7; font-size: clamp(24px,3vw,34px); font-weight: 800; }
    .set-description { max-width: 760px; margin: 0; color: #aeb4ba; line-height: 1.8; font-size: 14px; }
    .set-refresh { min-height: 42px; border: 1px solid rgba(201,169,97,.35); border-radius: 11px; padding: 0 15px; color: #f2e6c9; background: rgba(201,169,97,.1); font-weight: 700; cursor: pointer; }
    .set-refresh:disabled { opacity: .6; cursor: wait; }
    .set-hierarchy { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 14px 18px; border: 1px solid rgba(201,169,97,.16); border-radius: 14px; background: rgba(201,169,97,.045); color: #b7b2a7; font-size: 12px; }
    .set-hierarchy strong { color: #dfc282; }
    .set-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 18px; }
    .set-card { min-width: 0; border: 1px solid rgba(201,169,97,.2); border-radius: 17px; background: linear-gradient(155deg,rgba(22,29,37,.98),rgba(15,20,27,.98)); overflow: hidden; }
    .set-card-head { padding: 19px 21px; border-bottom: 1px solid rgba(255,255,255,.06); display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .set-category { color: #dfc282; font-size: 11px; font-weight: 800; }
    .set-card h2 { margin: 6px 0 5px; color: #f0ece1; font-size: 16px; }
    .set-card-head p { margin: 0; color: #969fa7; font-size: 12px; line-height: 1.65; }
    .set-key { display: inline-block; max-width: 100%; margin-top: 13px; padding: 6px 9px; border: 1px solid rgba(201,169,97,.18); border-radius: 8px; color: #d5c79f; background: rgba(0,0,0,.18); font: 11px/1.45 ui-monospace,SFMono-Regular,monospace; overflow-wrap: anywhere; direction: ltr; text-align: left; }
    .set-scope-pill { padding: 5px 9px; border: 1px solid rgba(201,169,97,.2); border-radius: 999px; color: #d6c89f; background: rgba(201,169,97,.08); font-size: 10px; white-space: nowrap; }
    .set-value { padding: 18px 21px; }
    .set-value-label { color: #949da5; font-size: 11px; }
    .set-value-main { margin-top: 6px; color: #f2e4c2; font-size: 23px; font-weight: 800; word-break: break-word; }
    .set-scopes { display: grid; gap: 8px; padding: 0 21px 20px; }
    .set-scope-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid rgba(255,255,255,.055); border-radius: 10px; color: #c4c7c8; background: rgba(255,255,255,.02); font-size: 12px; }
    .set-scope-row b { color: #f0ece1; overflow-wrap: anywhere; text-align: left; direction: ltr; }
    .set-state { margin: 18px 21px; padding: 12px 13px; border: 1px solid rgba(255,255,255,.07); border-radius: 11px; color: #aeb4ba; background: rgba(255,255,255,.025); font-size: 12px; line-height: 1.7; }
    .set-state--error { color: #efaaa1; border-color: rgba(196,87,76,.22); background: rgba(174,63,53,.08); }
    .set-state--empty { color: #b7b2a7; }
    .set-editor { display: grid; gap: 10px; margin: 0 21px 20px; padding: 14px; border: 1px solid rgba(201,169,97,.14); border-radius: 12px; background: rgba(0,0,0,.12); }
    .set-editor label { color: #aeb4ba; font-size: 11px; font-weight: 700; }
    .set-editor-controls { display: flex; align-items: center; gap: 9px; }
    .set-input { width: min(100%,240px); min-height: 40px; padding: 0 11px; border: 1px solid rgba(201,169,97,.22); border-radius: 9px; color: #f2e4c2; background: #0d1218; }
    .set-save { min-height: 40px; padding: 0 14px; border: 1px solid rgba(201,169,97,.3); border-radius: 9px; color: #f2e6c9; background: rgba(201,169,97,.1); font-weight: 700; cursor: pointer; }
    .set-save:disabled { opacity: .5; cursor: not-allowed; }
    .set-save-state { color: #9bd2af; font-size: 11px; }
    .set-footnote { color: #88919a; font-size: 11px; line-height: 1.7; }
    @media (max-width: 760px) { .set-grid { grid-template-columns: 1fr; } .set-hero { align-items: flex-start; flex-direction: column; } }
  `],
  template: `
    <main class="set-page" dir="rtl" lang="ar">
      <header class="set-hero">
        <div>
          <div class="set-eyebrow">إدارة المنصة</div>
          <h1 class="set-title">إعدادات النظام</h1>
          <p class="set-description">راجع القيمة الفعّالة ونطاقاتها، وعدّل القيمة الافتراضية على مستوى النظام للمفاتيح المدعومة في هذه الشاشة.</p>
        </div>
        <button class="set-refresh" type="button" (click)="loadSettings()" [disabled]="loading()">{{ loading() ? 'جارٍ التحديث…' : 'تحديث القيم' }}</button>
      </header>

      <div class="set-hierarchy"><strong>تسلسل الإعدادات</strong><span>النظام</span><span>←</span><span>الشركة</span><span>←</span><span>المستودع</span></div>

      <section class="set-grid" aria-label="إعدادات النظام">
        @for (setting of settings(); track setting.key) {
          <article class="set-card">
            <div class="set-card-head">
              <div>
                <span class="set-category">{{ setting.category }}</span>
                <h2>{{ setting.title }}</h2>
                <p>{{ setting.description }}</p>
                <code class="set-key" dir="ltr">{{ setting.key }}</code>
              </div>
              <span class="set-scope-pill">قيمة فعّالة</span>
            </div>

            @if (setting.loading) {
              <div class="set-state">جارٍ تحميل القيمة من النظام…</div>
            } @else if (setting.hasError) {
              <div class="set-state set-state--error">تعذر تحميل هذا الإعداد. تحقق من الاتصال ثم حدّث الصفحة.</div>
            } @else {
              <div class="set-value">
                <div class="set-value-label">القيمة الفعّالة حاليًا</div>
                <div class="set-value-main">{{ displayValue(setting.effectiveValue) }}</div>
              </div>
              @if (setting.values.length) {
                <div class="set-scopes">
                  @for (value of setting.values; track value.id) {
                    <div class="set-scope-row"><span>{{ scopeName(value.scopeLevel) }}{{ value.scopeId ? ' · ' + value.scopeId : '' }}</span><b>{{ displayValue(value.value) }}</b></div>
                  }
                </div>
              } @else {
                <div class="set-state set-state--empty">لا توجد قيمة محفوظة لهذا المفتاح حتى الآن.</div>
              }
              <div class="set-editor">
                <label [for]="'setting-' + setting.key">القيمة الافتراضية للنظام</label>
                <div class="set-editor-controls">
                  @if (setting.type === 'boolean') {
                    <select class="set-input" [id]="'setting-' + setting.key" [value]="editValues()[setting.key] ?? ''" (change)="setEditValue(setting.key, $any($event.target).value)">
                      <option value="">اختر القيمة</option><option value="true">مفعّل</option><option value="false">غير مفعّل</option>
                    </select>
                  } @else {
                    <input class="set-input" type="number" min="0" max="100" step="0.01" [id]="'setting-' + setting.key" [value]="editValues()[setting.key] ?? ''" (input)="setEditValue(setting.key, $any($event.target).value)" aria-label="النسبة المئوية" />
                  }
                  <button class="set-save" type="button" (click)="saveSetting(setting)" [disabled]="!canSave(setting) || savingKey() === setting.key">{{ savingKey() === setting.key ? 'جارٍ الحفظ…' : 'حفظ قيمة النظام' }}</button>
                </div>
                @if (savedKey() === setting.key) { <span class="set-save-state" role="status">تم حفظ القيمة وتحديثها من الخادم.</span> }
                @if (saveErrorKey() === setting.key) { <span class="set-state set-state--error" role="alert">تعذر حفظ القيمة. راجع النطاق والصلاحية ثم أعد المحاولة.</span> }
              </div>
            }
          </article>
        }
      </section>
      <p class="set-footnote">الحفظ يغيّر قيمة النظام الافتراضية فقط، ولا يستبدل أي قيمة محفوظة على مستوى الشركة أو الفرع أو المستودع.</p>
    </main>
  `
})
export class SettingsComponent implements OnInit {
  private readonly platform = inject(PlatformService);
  readonly loading = signal(false);
  readonly settings = signal<SettingView[]>(SETTING_DEFINITIONS.map(item => ({
    ...item, values: [], effectiveValue: null, loading: true, hasError: false
  })));
  readonly editValues = signal<Record<string, string>>({});
  readonly savingKey = signal<string | null>(null);
  readonly savedKey = signal<string | null>(null);
  readonly saveErrorKey = signal<string | null>(null);

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(clearSaved = true): void {
    if (clearSaved) this.savedKey.set(null);
    this.loading.set(true);
    this.settings.update(items => items.map(item => ({ ...item, loading: true, hasError: false })));
    let pending = SETTING_DEFINITIONS.length;
    for (const definition of SETTING_DEFINITIONS) {
      forkJoin({
        values: this.platform.getSettingsHierarchy(definition.key).pipe(catchError(() => of(null))),
        effectiveValue: this.platform.getEffectiveSetting(definition.key).pipe(catchError(() => of(null)))
      }).subscribe(result => {
        this.settings.update(items => items.map(item => item.key !== definition.key ? item : ({
          ...item,
          values: result.values ?? [],
          effectiveValue: result.effectiveValue,
          loading: false,
          hasError: result.values === null || result.effectiveValue === null
        })));
        if (result.values !== null) {
          const systemValue = result.values.find(value => value.scopeLevel.toLowerCase() === 'system' && !value.scopeId)?.value ?? '';
          this.editValues.update(values => ({ ...values, [definition.key]: systemValue }));
        }
        pending -= 1;
        if (pending === 0) this.loading.set(false);
      });
    }
  }

  setEditValue(key: string, value: string): void {
    this.editValues.update(values => ({ ...values, [key]: value }));
    this.savedKey.set(null);
    this.saveErrorKey.set(null);
  }

  canSave(setting: SettingView): boolean {
    if (this.savingKey() !== null || setting.loading || setting.hasError) return false;
    const value = this.editValues()[setting.key] ?? '';
    if (setting.type === 'boolean') return value === 'true' || value === 'false';
    const number = Number(value);
    return value.trim() !== '' && Number.isFinite(number) && number >= 0 && number <= 100;
  }

  saveSetting(setting: SettingView): void {
    if (!this.canSave(setting)) return;
    this.savingKey.set(setting.key);
    this.saveErrorKey.set(null);
    this.savedKey.set(null);
    this.platform.saveSetting({
      key: setting.key,
      value: this.editValues()[setting.key] ?? '',
      scopeLevel: 'System',
      scopeId: null,
      description: setting.description
    }).subscribe({
      next: () => {
        this.savedKey.set(setting.key);
        this.savingKey.set(null);
        this.loadSettings(false);
      },
      error: () => {
        this.saveErrorKey.set(setting.key);
        this.savingKey.set(null);
      }
    });
  }

  displayValue(value: string | null): string {
    if (value === null) return 'غير متاح';
    if (value === '') return 'غير مضبوط';
    if (value.toLowerCase() === 'true') return 'مفعّل';
    if (value.toLowerCase() === 'false') return 'غير مفعّل';
    return value;
  }

  scopeName(scope: string): string {
    const names: Record<string, string> = { System: 'النظام', Company: 'الشركة', Branch: 'الفرع', Warehouse: 'المستودع' };
    return names[scope] ?? scope;
  }
}
