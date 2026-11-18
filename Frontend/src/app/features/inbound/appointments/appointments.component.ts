import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { InboundService, InboundAppointmentDto } from '../services/inbound.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [TranslatePipe, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>{{ 'pg.appointments.x1' | t }}</h1>
          <p class="text-sm text-gray-500">Dock slots for today's arrivals in the warehouse you have selected in the header.</p>
        </div>
        <a routerLink="/inbound/asn" mat-stroked-button>View ASNs</a>
      </header>

      <section class="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
        <h2>{{ 'pg.appointments.2' | t }}</h2>
        <p class="text-sm text-gray-500">
          Booking needs a dock location from your warehouse layout. It is not connected to this page yet, so booking stays
          disabled for now.
        </p>
        <button mat-flat-button color="primary" type="button" disabled>Book slot</button>
      </section>

      <section class="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
        @if (!warehouseId()) {
          <div class="p-8 text-center">
            <p class="font-semibold text-gray-900">Choose a warehouse</p>
            <p class="text-sm text-gray-500">Pick a warehouse in the header to see its appointments.</p>
          </div>
        } @else {
          <table class="w-full text-start text-sm">
            <thead class="bg-gray-50 border-b border-gray-200 text-gray-700">
              <tr>
                <th class="p-3 text-start">Appointment #</th>
                <th class="p-3 text-start">Dock</th>
                <th class="p-3 text-start">Scheduled start</th>
                <th class="p-3 text-start">Vehicle / driver</th>
                <th class="p-3 text-start">Status</th>
                <th class="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              @for (appt of appointments(); track appt.id) {
                <tr class="hover:bg-gray-50">
                  <td class="p-3 font-semibold">{{ appt.appointmentNumber }}</td>
                  <td class="p-3 font-mono text-xs">{{ appt.dockBarcode || '—' }}</td>
                  <td class="p-3">{{ appt.scheduledStartTime | slice: 0 : 16 }}</td>
                  <td class="p-3">{{ appt.driverName || '—' }}@if (appt.vehicleInfo) { ({{ appt.vehicleInfo }}) }</td>
                  <td class="p-3">
                    <span class="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800">{{ appt.status }}</span>
                  </td>
                  <td class="p-3 text-center">
                    <button mat-stroked-button color="primary" type="button" (click)="markArrived(appt.id)">Mark arrived</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="p-6 text-center text-gray-500">No appointments scheduled for this warehouse.</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    </div>
  `,
})
export class AppointmentsComponent implements OnInit {
  private readonly inbound = inject(InboundService);
  private readonly activeContext = inject(ActiveContextService);

  readonly appointments = signal<InboundAppointmentDto[]>([]);
  readonly warehouseId = signal<string | null>(null);

  ngOnInit(): void {
    this.loadAppointments();
  }

  loadAppointments(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    this.warehouseId.set(warehouseId);
    if (!warehouseId) {
      this.appointments.set([]);
      return;
    }
    this.inbound.getAppointments(warehouseId).subscribe({
      next: (res) => this.appointments.set(res),
    });
  }

  markArrived(id: string): void {
    this.inbound.markAppointmentArrived(id).subscribe({
      next: () => this.loadAppointments(),
    });
  }
}
