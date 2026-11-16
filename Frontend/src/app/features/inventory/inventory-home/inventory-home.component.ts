import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-inventory-home',
  templateUrl: './inventory-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InventoryHomeComponent {}
