import { effect, inject, Injectable } from '@angular/core';
import { LanguageService } from './language.service';
import { V1_MODULES, V1_OPERATIONS, V1_PHRASES } from './v1-phrases';
import { V1_PHRASES_AR } from './v1-phrases-ar';

const ARABIC = /[؀-ۿ]/;
const NUMBER = /[0-9٠-٩]+(?:[.,][0-9٠-٩]+)*/g;
const ATTRIBUTES = ['placeholder', 'title', 'aria-label'];
const OPERATION = new RegExp(`^(.+?) - (${Object.keys(V1_OPERATIONS).join('|')}|[A-Za-z]+)$`);

/**
 * tasks20 T242: in English mode, replaces the Arabic text that the v1 screens wrote into their templates with its English (from
 * V1_PHRASES), as it is rendered, including placeholders, titles and aria-labels. Numbers inside a phrase are kept. Switching back to
 * Arabic restores the original text. Text with no known translation (names from the data, for example) is left as it is.
 * Transitional: the lasting fix is translation keys in each screen.
 */
@Injectable({ providedIn: 'root' })
export class V1PhraseTranslator {
  private readonly language = inject(LanguageService);
  private readonly originalText = new WeakMap<Text, string>();
  private readonly originalAttr = new WeakMap<Element, Record<string, string>>();
  private readonly touched = new Set<WeakRef<Node>>();
  private observer: MutationObserver | null = null;
  private applying = false;

  private target: 'en' | 'ar' = 'en';

  start(): void {
    effect(() => {
      // Both directions: Arabic left in the v1 templates is shown in English, and English left in them is shown in Arabic.
      this.disable();
      this.target = this.language.lang();
      this.enable();
    });
  }

  /** The Arabic for an English v1 phrase (Arabic mode), or null when none is known. */
  static translateToArabic(text: string): string | null {
    const trimmed = text.trim();
    if (!trimmed || ARABIC.test(trimmed) || !/[A-Za-z]/.test(trimmed)) return null;
    const exact = V1_PHRASES_AR[trimmed];
    if (exact) return text.replace(trimmed, exact);
    const numbers = trimmed.match(NUMBER) ?? [];
    if (numbers.length) {
      const pattern = V1_PHRASES_AR[trimmed.replace(NUMBER, '{n}')];
      if (pattern) {
        let i = 0;
        return text.replace(trimmed, pattern.replace(/\{n\}/g, () => numbers[i++] ?? ''));
      }
    }
    return null;
  }

  private convert(text: string): string | null {
    return this.target === 'en' ? V1PhraseTranslator.translate(text) : V1PhraseTranslator.translateToArabic(text);
  }

  /** The English for one piece of text, or null when none is known. */
  static translate(text: string): string | null {
    const trimmed = text.trim();
    if (!trimmed || !ARABIC.test(trimmed)) return null;
    const exact = V1_PHRASES[trimmed];
    if (exact) return text.replace(trimmed, exact);
    const numbers = trimmed.match(NUMBER) ?? [];
    if (numbers.length) {
      const pattern = V1_PHRASES[trimmed.replace(NUMBER, '{n}')];
      if (pattern) {
        let i = 0;
        return text.replace(trimmed, pattern.replace(/\{n\}/g, () => numbers[i++] ?? ''));
      }
    }
    const op = OPERATION.exec(trimmed);
    if (op) {
      const module = V1_MODULES[op[1]] ?? (ARABIC.test(op[1]) ? null : op[1]);
      const operation = V1_OPERATIONS[op[2]] ?? op[2];
      if (module) return text.replace(trimmed, `${module} - ${operation}`);
    }
    return null;
  }

  private enable(): void {
    if (this.observer) return;
    this.translateTree(document.body);
    this.observer = new MutationObserver((mutations) => {
      if (this.applying) return;
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target instanceof Text) this.translateText(m.target);
        else if (m.type === 'attributes' && m.target instanceof Element) this.translateAttributes(m.target);
        else m.addedNodes.forEach((n) => this.translateTree(n));
      }
    });
    this.observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  }

  private disable(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.applying = true;
    for (const ref of this.touched) {
      const node = ref.deref();
      if (node instanceof Text) {
        const original = this.originalText.get(node);
        if (original !== undefined) node.nodeValue = original;
      } else if (node instanceof Element) {
        for (const [name, value] of Object.entries(this.originalAttr.get(node) ?? {})) node.setAttribute(name, value);
      }
    }
    this.touched.clear();
    this.applying = false;
  }

  private translateTree(root: Node): void {
    if (root instanceof Text) {
      this.translateText(root);
      return;
    }
    if (!(root instanceof Element)) return;
    this.translateAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node instanceof Text) this.translateText(node);
      else if (node instanceof Element) this.translateAttributes(node);
    }
  }

  private translateText(node: Text): void {
    const value = node.nodeValue ?? '';
    const english = this.convert(value);
    if (english === null || english === value) return;
    if (!this.originalText.has(node)) {
      this.originalText.set(node, value);
      this.touched.add(new WeakRef(node));
    }
    this.applying = true;
    node.nodeValue = english;
    this.applying = false;
  }

  private translateAttributes(el: Element): void {
    for (const name of ATTRIBUTES) {
      const value = el.getAttribute(name);
      if (!value) continue;
      const english = this.convert(value);
      if (english === null || english === value) continue;
      const saved = this.originalAttr.get(el) ?? {};
      if (!(name in saved)) {
        saved[name] = value;
        this.originalAttr.set(el, saved);
        this.touched.add(new WeakRef(el));
      }
      this.applying = true;
      el.setAttribute(name, english);
      this.applying = false;
    }
  }
}
