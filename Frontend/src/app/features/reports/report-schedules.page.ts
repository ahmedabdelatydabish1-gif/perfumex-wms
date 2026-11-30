import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { problemOf } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';

interface Schedule { id: string; reportCode: string; frequency: string; hourUtc: number; recipientUserIds: string[]; isActive: boolean; lastSentAt: string | null }
interface UserRow { id: string; userName: string; displayName: string }

const REPORTS = ['inventory', 'inventory-aging', 'brand-authenticity', 'inbound', 'outbound', 'transfers', 'perfume-ops', 'warehouse', 'counting', 'labor'];

/**
 * Scheduled reports (tasks20 T150, F68): a report sent daily or weekly as an in-app notification, only to users who may see reports
 * (checked when saved and again at each send). E-mail delivery is not built.
 */
@Component({
  selector: 'app-report-schedules-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, `
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; margin: 10px 0 16px; }
    .row label { display: grid; gap: 4px; font-size: 13px; }
    .users { display: flex; flex-wrap: wrap; gap: 8px 16px; max-height: 160px; overflow: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; } td, th { padding: 8px; border-bottom: 1px solid var(--color-border-subtle); text-align: start; }
    .err { color: #b91c1c; }
    .scroll { overflow-x: auto; }
  `],
  template: `
    <header class="pp-header"><div>
      <div class="pp-eyebrow">{{ 'kpi.eyebrow' | t }}</div>
      <h1 class="pp-title">{{ 'xs.sch.title' | t }}</h1>
      <p class="pp-subtitle">{{ 'xs.sch.subtitle' | t }}</p>
    </div></header>
    <div class="row">
      <label>{{ 'xs.sch.report' | t }}<select [(ngModel)]="report">@for (r of reports; track r) { <option [value]="r">{{ r }}</option> }</select></label>
      <label>{{ 'xs.sch.frequency' | t }}<select [(ngModel)]="frequency"><option value="Daily">{{ 'xs.sch.Daily' | t }}</option><option value="Weekly">{{ 'xs.sch.Weekly' | t }}</option></select></label>
      <label>{{ 'xs.sch.hour' | t }}<input type="number" min="0" max="23" [(ngModel)]="hour" /></label>
    </div>
    <p>{{ 'xs.sch.recipients' | t }}</p>
    <div class="users">
      @for (u of users(); track u.id) { <label><input type="checkbox" [checked]="chosen.has(u.id)" (change)="toggle(u.id)" /> {{ u.displayName || u.userName }}</label> }
    </div>
    <div class="row"><button type="button" class="pp-btn" [disabled]="!chosen.size" (click)="create()">{{ 'xs.save' | t }}</button></div>
    @if (error()) { <p class="err">{{ error() }}</p> }
    <div class="scroll"><table>
      <thead><tr><th>{{ 'xs.sch.report' | t }}</th><th>{{ 'xs.sch.frequency' | t }}</th><th>{{ 'xs.sch.hour' | t }}</th><th>{{ 'xs.sch.count' | t }}</th><th>{{ 'xs.sch.last' | t }}</th><th></th></tr></thead>
      <tbody>
        @for (s of schedules(); track s.id) {
          <tr><td>{{ s.reportCode }}</td><td>{{ 'xs.sch.' + s.frequency | t }}</td><td>{{ s.hourUtc }}:00 UTC</td><td>{{ s.recipientUserIds.length }}</td>
            <td>{{ s.lastSentAt ? s.lastSentAt.slice(0, 16).replace('T', ' ') : '—' }}</td>
            <td>@if (s.isActive) { <button type="button" class="pp-btn pp-btn--sm" (click)="stop(s)">{{ 'xs.sch.stop' | t }}</button> } @else { {{ 'xs.sch.stopped' | t }} }</td></tr>
        } @empty { <tr><td colspan="6">{{ 'xs.sch.none' | t }}</td></tr> }
      </tbody>
    </table></div>
  `,
})
export class ReportSchedulesPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/report-schedules`;
  readonly reports = REPORTS;
  readonly schedules = signal<Schedule[]>([]);
  readonly users = signal<UserRow[]>([]);
  readonly error = signal<string | null>(null);
  report = 'inventory'; frequency = 'Daily'; hour = 4;
  chosen = new Set<string>();

  ngOnInit(): void {
    this.load();
    this.http.get<{ items: UserRow[] }>(`${environment.apiBaseUrl}/users`, { params: { pageSize: 200 } }).subscribe({ next: (r) => this.users.set(r.items), error: () => undefined });
  }

  load(): void {
    this.http.get<Schedule[]>(this.base).subscribe((s) => this.schedules.set(s));
  }

  toggle(id: string): void {
    if (this.chosen.has(id)) this.chosen.delete(id); else this.chosen.add(id);
  }

  create(): void {
    this.error.set(null);
    this.http.post(this.base, { reportCode: this.report, frequency: this.frequency, hourUtc: this.hour, recipientUserIds: [...this.chosen] }).subscribe({
      next: () => { this.chosen.clear(); this.load(); },
      error: (e) => this.error.set(problemOf(e).message ?? problemOf(e).code ?? 'Error'),
    });
  }

  stop(s: Schedule): void {
    this.http.delete(`${this.base}/${s.id}`).subscribe(() => this.load());
  }
}
