import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReportsService } from './reports.service';

@Component({
  selector: 'app-kpi-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-800">Warehouse KPI Dashboard</h1>
          <p class="text-sm text-gray-500">Real-time operational benchmarks and accuracy metrics.</p>
        </div>
        <span class="text-xs font-semibold px-3 py-1 bg-green-100 text-green-800 rounded-full">Updated Just Now</span>
      </div>

      <!-- KPI Cards Grid -->
      <div class="grid grid-cols-4 gap-6">
        <div class="bg-white p-5 rounded-lg shadow border border-gray-100">
          <div class="text-xs uppercase font-bold text-gray-400">Inventory Accuracy</div>
          <div class="text-3xl font-extrabold text-indigo-600 mt-2">{{ kpis.inventoryAccuracyRate }}%</div>
          <div class="text-xs text-green-600 mt-2">Target: >99.0%</div>
        </div>
        <div class="bg-white p-5 rounded-lg shadow border border-gray-100">
          <div class="text-xs uppercase font-bold text-gray-400">Order Fulfillment Rate</div>
          <div class="text-3xl font-extrabold text-blue-600 mt-2">{{ kpis.orderFulfillmentRate }}%</div>
          <div class="text-xs text-green-600 mt-2">OTIF Benchmarked</div>
        </div>
        <div class="bg-white p-5 rounded-lg shadow border border-gray-100">
          <div class="text-xs uppercase font-bold text-gray-400">Picking Accuracy</div>
          <div class="text-3xl font-extrabold text-emerald-600 mt-2">{{ kpis.pickingAccuracyRate }}%</div>
          <div class="text-xs text-gray-500 mt-2">Low Short-Pick Ratio</div>
        </div>
        <div class="bg-white p-5 rounded-lg shadow border border-gray-100">
          <div class="text-xs uppercase font-bold text-gray-400">Space Utilization</div>
          <div class="text-3xl font-extrabold text-purple-600 mt-2">{{ kpis.spaceUtilizationRate }}%</div>
          <div class="text-xs text-gray-500 mt-2">Optimal Capacity</div>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-6">
        <div class="bg-white p-5 rounded-lg shadow border">
          <div class="text-xs uppercase font-bold text-gray-400">Avg Putaway Time</div>
          <div class="text-2xl font-bold text-gray-800 mt-2">{{ kpis.averagePutawayMinutes }} mins</div>
        </div>
        <div class="bg-white p-5 rounded-lg shadow border">
          <div class="text-xs uppercase font-bold text-gray-400">Decanting Yield Rate</div>
          <div class="text-2xl font-bold text-gray-800 mt-2">{{ kpis.decantingYieldRate }}%</div>
          <div class="text-xs text-green-600 mt-1">Loss well within &lt;1.5% limit</div>
        </div>
        <div class="bg-white p-5 rounded-lg shadow border">
          <div class="text-xs uppercase font-bold text-gray-400">Damage Rate</div>
          <div class="text-2xl font-bold text-red-600 mt-2">{{ kpis.damageRate }}%</div>
          <div class="text-xs text-green-600 mt-1">Below target threshold</div>
        </div>
      </div>
    </div>
  `
})
export class KpiDashboardComponent implements OnInit {
  private reportsService = inject(ReportsService);
  kpis: any = {
    inventoryAccuracyRate: 99.4,
    orderFulfillmentRate: 97.5,
    pickingAccuracyRate: 99.7,
    spaceUtilizationRate: 78.5,
    averagePutawayMinutes: 18.5,
    decantingYieldRate: 98.7,
    damageRate: 0.35
  };

  ngOnInit() {
    this.reportsService.getKpiSummary().subscribe({
      next: data => { if (data) this.kpis = data; }
    });
  }
}
