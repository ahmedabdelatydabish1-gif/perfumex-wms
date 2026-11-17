import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ShortcutsHelpComponent } from './shared/forms/shortcuts-help.component';
import { ToastHostComponent } from './shared/feedback/toast-host.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ShortcutsHelpComponent, ToastHostComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {}
