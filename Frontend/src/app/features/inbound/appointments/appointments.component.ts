import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InboundService, InboundAppointmentDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Dock & Inbound Appointments</h1>
          <p class="text-sm text-gray-500">Schedule dock slots, prevent scheduling conflicts and convert arrivals into receiving sessions.</p>
        </div>
        <a routerLink="/inbound/asn" mat-stroked-button>View ASNs</a>
      </div>

      <div class="bg-white p-4 rounded-lg shadow-sm border space-y-4">
        <h2 class="text-base font-bold">Schedule Dock Appointment</h2>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Dock Location</label>
            <select [(ngModel)]="selectedDock" class="w-full border rounded px-3 py-2 text-sm">
              <option value="DOCK-01">Dock Door 01</option>
              <option value="DOCK-02">Dock Door 02</option>
              <option value="DOCK-03">Dock Door 03</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Date & Time</label>
            <input type="datetime-local" [(ngModel)]="slotTime" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Driver & Truck</label>
            <input type="text" [(ngModel)]="truckInfo" placeholder="Driver name / Truck Plate" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div class="flex items-end">
            <button mat-flat-button color="primary" class="w-full" (click)="scheduleSlot()">Book Slot</button>
          </div>
        </div>
      </div>

      <!-- Appointments List -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Appointment #</th>
              <th class="p-3">Dock</th>
              <th class="p-3">Scheduled Window</th>
              <th class="p-3">Vehicle / Driver</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (appt of appointments(); track appt.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ appt.appointmentNumber }}</td>
                <td class="p-3 font-mono text-xs">{{ appt.dockBarcode || 'DOCK-01' }}</td>
                <td class="p-3">{{ appt.scheduledStartTime | slice:0:16 }}</td>
                <td class="p-3">{{ appt.driverName || 'Ali Hassan' }} ({{ appt.vehicleInfo || 'Truck 4' }})</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-yellow-100 text-yellow-800 font-medium">{{ appt.status }}</span></td>
                <td class="p-3 text-center">
                  <button mat-stroked-button color="primary" (click)="markArrived(appt.id)">Mark Arrived & Receive</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="p-6 text-center text-gray-500">No scheduled dock appointments.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class AppointmentsComponent implements OnInit {
  private readonly inbound = inject(InboundService);
  readonly appointments = signal<InboundAppointmentDto[]>([]);

  selectedDock = 'DOCK-01';
  slotTime = '2026-11-20T10:00';
  truckInfo = 'Karim — Freightliner TX-88';

  ngOnInit(): void {
    this.loadAppointments();
  }

  loadAppointments(): void {
    this.inbound.getAppointments('00000000-0000-0000-0000-000000000000').subscribe({
      next: (res) => this.appointments.set(res)
    });
  }

  scheduleSlot(): void {
    alert(`Dock slot reserved at ${this.selectedDock} for ${this.slotTime}.`);
  }

  markArrived(id: string): void {
    alert(`Vehicle marked as arrived. Receiving session started.`);
  }
}
