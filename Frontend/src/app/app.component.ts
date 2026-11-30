import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { V1PhraseTranslator } from './core/i18n/v1-phrase-translator';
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
export class AppComponent {
  constructor() {
    // tasks20 T242: English for the Arabic text still written into the v1 screens (transitional; see v1-phrase-translator.ts).
    inject(V1PhraseTranslator).start();
  }
}
