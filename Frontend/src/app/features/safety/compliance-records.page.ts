import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ActiveContextService } from '../../core/context/active-context.service';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface ComplianceRecord {
  id: string; recordType: string; title: string; performedAt: string; result: string; nextDueAt: string | null; overdue: boolean; notes: string | null;
}

/** Safety and compliance records (tasks20 T158, F77): inspections, training, maintenance and civil defense reports, with what is overdue. */
@Component({
  selector: 'app-compliance-records-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, `
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; margin: 10px 0 16px; }
    .row label { display: grid; gap: 4px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; } td, th { padding: 8px; border-bottom: 1px solid var(--color-border-subtle); text-align: start; }
    .overdue { color: #b91c1c; font-weight: 600; }
    .err { color: #b91c1c; }
    .scroll { overflow-x: auto; }
  `],
  template: `
    <header class="pp-header"><div>
      <div class="pp-eyebrow">{{ 'xs.cr.eyebrow' | t }}</div>
      <h1 class="pp-title">{{ 'xs.cr.title' | t }}</h1>
      <p class="pp-subtitle">{{ 'xs.cr.subtitle' | t }}</p>
    </div></header>
    <div class="row">
      <label>{{ 'xs.cr.type' | t }}<select [(ngModel)]="type">@for (t of types; track t) { <option [value]="t">{{ 'xs.cr.t.' + t | t }}</option> }</select></label>
      <label>{{ 'xs.cr.what' | t }}<input [(ngModel)]="title" /></label>
      <label>{{ 'xs.cr.date' | t }}<input type="date" [(ngModel)]="performed" /></label>
      <label>{{ 'xs.cr.result' | t }}<select [(ngModel)]="result">@for (r of results; track r) { <option [value]="r">{{ 'xs.cr.r.' + r | t }}</option> }</select></label>
      <label>{{ 'xs.cr.next' | t }}<input type="date" [(ngModel)]="nextDue" /></label>
      <button type="button" class="pp-btn" [disabled]="!title || !performed" (click)="save()">{{ 'xs.save' | t }}</button>
    </div>
    <label><input type="checkbox" [(ngModel)]="overdueOnly" (change)="load()" /> {{ 'xs.cr.overdueOnly' | t }}</label>
    @if (error()) { <p class="err">{{ error() }}</p> }
    <div class="scroll"><table>
      <thead><tr><th>{{ 'xs.cr.date' | t }}</th><th>{{ 'xs.cr.type' | t }}</th><th>{{ 'xs.cr.what' | t }}</th><th>{{ 'xs.cr.result' | t }}</th><th>{{ 'xs.cr.next' | t }}</th></tr></thead>
      <tbody>
        @for (r of records(); track r.id) {
          <tr><td>{{ r.performedAt.slice(0, 10) }}</td><td>{{ 'xs.cr.t.' + r.recordType | t }}</td><td>{{ r.title }}</td><td>{{ 'xs.cr.r.' + r.result | t }}</td>
            <td [class.overdue]="r.overdue">{{ r.nextDueAt?.slice(0, 10) ?? '—' }}@if (r.overdue) { · {{ 'xs.cr.overdue' | t }} }</td></tr>
        } @empty { <tr><td colspan="5">{{ 'xs.cr.none' | t }}</td></tr> }
      </tbody>
    </table></div>
  `,
})
export class ComplianceRecordsPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly context = inject(ActiveContextService);
  private readonly base = `${environment.apiBaseUrl}/safety/compliance-records`;
  readonly types = ['Inspection', 'Training', 'Maintenance', 'CivilDefenseReport'];
  readonly results = ['Pass', 'Fail', 'ActionRequired', 'Completed'];
  readonly records = signal<ComplianceRecord[]>([]);
  readonly error = signal<string | null>(null);
  type = 'Inspection'; title = ''; performed = new Date().toISOString().slice(0, 10); result = 'Pass'; nextDue = ''; overdueOnly = false;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const warehouseId = this.context.context().warehouseId;
    const params: Record<string, string> = { overdueOnly: String(this.overdueOnly) };
    if (warehouseId) params['warehouseId'] = warehouseId;
    this.http.get<ComplianceRecord[]>(this.base, { params }).subscribe((r) => this.records.set(r));
  }

  save(): void {
    const warehouseId = this.context.context().warehouseId;
    if (!warehouseId) return;
    this.error.set(null);
    this.http.post(this.base, {
      warehouseId, recordType: this.type, title: this.title, performedAt: new Date(this.performed + 'T08:00:00Z').toISOString(), result: this.result,
      nextDueAt: this.nextDue ? new Date(this.nextDue + 'T08:00:00Z').toISOString() : null, documentId: null, notes: null,
    }).subscribe({
      next: () => { this.title = ''; this.load(); },
      error: (e) => this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'),
    });
  }
}
