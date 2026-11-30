import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface Item {
  id: string; sku: string; nameEn: string; nameAr: string | null;
  isFragile: boolean; isFlammable: boolean; shelfLifeDays: number | null;
  unNumber: string | null; dgClass: string | null; packingGroup: string | null; sdsDocumentId: string | null;
}

/**
 * Item storage and dangerous-goods data (tasks20 T135, T173): fragile, flammable, shelf life, and the UN number, class and packing
 * group copied by a person from the safety data sheet (the SDS file is uploaded first). The system never classifies.
 */
@Component({
  selector: 'app-item-safety-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, `
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; margin: 10px 0; }
    .row label { display: grid; gap: 4px; font-size: 13px; }
    .card { border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 14px; margin: 12px 0; background: var(--color-surface); }
    .note { color: var(--color-muted); font-size: 13px; }
    .ok { color: #1b6e3a; } .err { color: #b91c1c; }
  `],
  template: `
    <header class="pp-header"><div>
      <div class="pp-eyebrow">{{ 'xs.item.eyebrow' | t }}</div>
      <h1 class="pp-title">{{ 'xs.item.title' | t }}</h1>
      <p class="pp-subtitle">{{ 'xs.item.subtitle' | t }}</p>
    </div></header>

    <div class="row">
      <label>{{ 'xs.item.search' | t }}<input [(ngModel)]="search" (keyup.enter)="find()" /></label>
      <button type="button" class="pp-btn" (click)="find()">{{ 'xs.search' | t }}</button>
      @if (items().length) {
        <label>{{ 'xs.item.pick' | t }}
          <select [ngModel]="item()?.id" (ngModelChange)="select($event)">
            @for (i of items(); track i.id) { <option [value]="i.id">{{ i.sku }} · {{ i.nameEn }}</option> }
          </select>
        </label>
      }
    </div>

    @if (item(); as i) {
      <section class="card">
        <h2>{{ 'xs.item.storage' | t }}</h2>
        <div class="row">
          <label><input type="checkbox" [(ngModel)]="fragile" /> {{ 'xs.item.fragile' | t }}</label>
          <label><input type="checkbox" [(ngModel)]="flammable" /> {{ 'xs.item.flammable' | t }}</label>
          <label>{{ 'xs.item.shelfLife' | t }}<input type="number" min="1" [(ngModel)]="shelfLife" /></label>
          <button type="button" class="pp-btn" (click)="saveFlags(i)">{{ 'xs.save' | t }}</button>
        </div>
      </section>
      <section class="card">
        <h2>{{ 'xs.item.dg' | t }}</h2>
        <p class="note">{{ 'xs.item.dgNote' | t }}</p>
        <div class="row">
          <label>{{ 'xs.item.sds' | t }}<input type="file" accept=".pdf,.png,.jpg" (change)="upload($any($event.target).files?.[0])" /></label>
          <span class="note">{{ sdsId ? ('xs.item.sdsLinked' | t) : ('xs.item.sdsMissing' | t) }}</span>
        </div>
        <div class="row">
          <label>{{ 'xs.item.un' | t }}<input [(ngModel)]="un" placeholder="UN1266" /></label>
          <label>{{ 'xs.item.class' | t }}<input [(ngModel)]="dgClass" placeholder="3" /></label>
          <label>{{ 'xs.item.pg' | t }}
            <select [(ngModel)]="pg"><option value="">—</option><option>I</option><option>II</option><option>III</option></select>
          </label>
          <button type="button" class="pp-btn" (click)="saveDg(i)">{{ 'xs.save' | t }}</button>
        </div>
      </section>
    }
    @if (message()) { <p [class.ok]="!failed()" [class.err]="failed()">{{ message() }}</p> }
  `,
})
export class ItemSafetyPage {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiBaseUrl;
  readonly items = signal<Item[]>([]);
  readonly item = signal<Item | null>(null);
  readonly message = signal<string | null>(null);
  readonly failed = signal(false);
  search = '';
  fragile = false; flammable = false; shelfLife: number | null = null;
  un = ''; dgClass = ''; pg = ''; sdsId: string | null = null;

  find(): void {
    this.http.get<{ items: Item[] }>(`${this.api}/items`, { params: { search: this.search, pageSize: 50 } }).subscribe((r) => {
      this.items.set(r.items);
      if (r.items[0]) this.select(r.items[0].id);
    });
  }

  select(id: string): void {
    const i = this.items().find((x) => x.id === id) ?? null;
    this.item.set(i);
    if (!i) return;
    this.fragile = i.isFragile; this.flammable = i.isFlammable; this.shelfLife = i.shelfLifeDays;
    this.un = i.unNumber ?? ''; this.dgClass = i.dgClass ?? ''; this.pg = i.packingGroup ?? ''; this.sdsId = i.sdsDocumentId;
  }

  upload(file: File | undefined): void {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', 'SafetyDataSheet');
    this.http.post<{ id: string }>(`${this.api}/documents/upload`, form).subscribe({
      next: (d) => { this.sdsId = d.id; this.done(false, 'ok'); },
      error: (e) => this.done(true, problemOf(e).message ?? problemOf(e).plainError ?? 'Error'),
    });
  }

  saveFlags(i: Item): void {
    this.http.put(`${this.api}/items/${i.id}/storage-flags`, { isFragile: this.fragile, isFlammable: this.flammable, shelfLifeDays: this.shelfLife || null }).subscribe({
      next: () => this.done(false, 'ok'),
      error: (e) => this.done(true, problemOf(e).plainError ?? problemOf(e).message ?? 'Error'),
    });
  }

  saveDg(i: Item): void {
    this.http.put(`${this.api}/items/${i.id}/dangerous-goods`, { unNumber: this.un || null, dgClass: this.dgClass || null, packingGroup: this.pg || null, sdsDocumentId: this.sdsId }).subscribe({
      next: () => this.done(false, 'ok'),
      error: (e) => this.done(true, problemOf(e).plainError ?? problemOf(e).message ?? 'Error'),
    });
  }

  private done(failed: boolean, text: string): void {
    this.failed.set(failed);
    this.message.set(failed ? text : '✓');
  }
}
