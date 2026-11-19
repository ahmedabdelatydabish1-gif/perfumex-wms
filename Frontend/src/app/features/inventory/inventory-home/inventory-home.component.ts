import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

interface HubTile {
  route: string;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-inventory-home',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  templateUrl: './inventory-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1c1917;
    }
    .page-header { padding-bottom: 20px; margin-bottom: 20px; border-bottom: 1px solid #e7e5e4; }
    .page-title { font-size: 1.5rem; font-weight: 700; line-height: 1.3; margin: 0; color: #1c1917; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; }
    .tile {
      display: flex; align-items: center; gap: 14px; padding: 18px 20px;
      background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px;
      text-decoration: none; color: #1c1917;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .tile:hover { border-color: #8a6d3b; box-shadow: 0 6px 18px -10px rgba(28, 25, 23, 0.25); }
    .tile:focus-visible { outline: 2px solid #8a6d3b; outline-offset: 2px; }
    .tile-icon {
      width: 40px; height: 40px; flex-shrink: 0; border-radius: 10px;
      background: #f5f0e6; color: #8a6d3b; font-size: 22px;
      display: grid; place-items: center;
    }
    .tile-label { flex: 1; font-weight: 600; font-size: 0.95rem; }
    .tile-arrow { color: #a8a29e; font-size: 20px; }
  `],
})
export class InventoryHomeComponent {
  readonly tiles: HubTile[] = [
    { route: '/inventory', label: 'ops.stock.title', icon: 'inventory_2' },
    { route: '/inventory/ledger', label: 'nav.stockLedger', icon: 'receipt_long' },
    { route: '/inventory/batches', label: 'nav.batches', icon: 'layers' },
    { route: '/inventory/serials', label: 'nav.serials', icon: 'tag' },
    { route: '/inventory/quarantine', label: 'nav.quarantine', icon: 'warning_amber' },
    { route: '/inventory/replenishment', label: 'nav.replenishment', icon: 'sync_alt' },
    { route: '/inventory/counting', label: 'nav.counting', icon: 'fact_check' },
    { route: '/inventory/expiry', label: 'pg.expiry-aging.1', icon: 'event_busy' },
    { route: '/inventory/packaging', label: 'pg.packaging-units.1', icon: 'inventory' },
    { route: '/inventory/brand-rules', label: 'pg.brand-batch-rules.1', icon: 'rule' },
  ];
}
