import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReportsService } from './reports.service';

@Component({
  selector: 'app-kpi-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-8">
      <!-- Header Banner -->
      <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 class="text-2xl font-extrabold text-slate-900 tracking-tight">Warehouse KPI Analytics</h1>
          <p class="text-sm text-slate-500 mt-1">Real-time operational benchmarks, perfume decanting yields, and fulfillment accuracy.</p>
        </div>
        <div class="flex items-center gap-3">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Live Operational Feed
          </span>
        </div>
      </div>

      <!-- Primary KPI Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <!-- Card 1 -->
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div class="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-400 to-amber-600"></div>
          <div class="flex justify-between items-start">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Inventory Accuracy</span>
            <span class="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">+0.4%</span>
          </div>
          <div class="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{{ kpis.inventoryAccuracyRate }}%</div>
          <div class="flex items-center justify-between text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            <span>Benchmark Target:</span>
            <span class="font-semibold text-emerald-700">>99.0% SLA</span>
          </div>
        </div>

        <!-- Card 2 -->
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div class="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
          <div class="flex justify-between items-start">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Order Fulfillment (OTIF)</span>
            <span class="text-xs font-bold text-slate-600 bg-white px-2 py-0.5 rounded-full border border-slate-100">Optimal</span>
          </div>
          <div class="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{{ kpis.orderFulfillmentRate }}%</div>
          <div class="flex items-center justify-between text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            <span>Dispatch Window:</span>
            <span class="font-semibold text-slate-700">Same-Day Priority</span>
          </div>
        </div>

        <!-- Card 3 -->
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div class="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-600"></div>
          <div class="flex justify-between items-start">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Picking Accuracy</span>
            <span class="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">99.7%</span>
          </div>
          <div class="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{{ kpis.pickingAccuracyRate }}%</div>
          <div class="flex items-center justify-between text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            <span>Short-Pick Ratio:</span>
            <span class="font-semibold text-emerald-700">0.03% (Low)</span>
          </div>
        </div>

        <!-- Card 4 -->
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div class="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-slate-700 to-slate-900"></div>
          <div class="flex justify-between items-start">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Space Utilization</span>
            <span class="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">Balanced</span>
          </div>
          <div class="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">{{ kpis.spaceUtilizationRate }}%</div>
          <div class="flex items-center justify-between text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            <span>Available Bins:</span>
            <span class="font-semibold text-slate-700">2,410 Locations</span>
          </div>
        </div>
      </div>

      <!-- Secondary Metrics Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Avg Putaway Time</span>
            <span class="text-xs font-semibold text-slate-500">Per Inbound Pallet</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-900 mt-3">{{ kpis.averagePutawayMinutes }} <span class="text-sm font-semibold text-slate-400">minutes</span></div>
          <div class="text-xs text-emerald-600 mt-2 flex items-center gap-1">
            <span>✓</span> 12% faster than 25-min target
          </div>
        </div>

        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Decanting Yield Rate</span>
            <span class="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">Fragrance Oils</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-900 mt-3">{{ kpis.decantingYieldRate }}%</div>
          <div class="text-xs text-emerald-600 mt-2 flex items-center gap-1">
            <span>✓</span> Evaporation / spill loss within &lt;1.5% limit
          </div>
        </div>

        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs uppercase font-bold tracking-wider text-slate-400">Damaged & Leaking Ratio</span>
            <span class="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">Compliant</span>
          </div>
          <div class="text-2xl font-extrabold text-rose-600 mt-3">{{ kpis.damageRate }}%</div>
          <div class="text-xs text-slate-500 mt-2">
            Strict luxury handling protocol maintained
          </div>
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
