import { V1PhraseTranslator } from './v1-phrase-translator';

describe('V1PhraseTranslator (tasks20 T242)', () => {
  it('translates an exact phrase and keeps the surrounding spaces', () => {
    expect(V1PhraseTranslator.translate('  إجمالي الأوامر  ')).toBe('  Total orders  ');
  });

  it('keeps the numbers of a phrase', () => {
    expect(V1PhraseTranslator.translate('12 وحدة')).toBe('12 units');
    expect(V1PhraseTranslator.translate('الصفحة 2 من 5 · 40 شركة')).toBe('Page 2 of 5 · 40 companies');
  });

  it('translates permission labels by module and operation', () => {
    expect(V1PhraseTranslator.translate('الأصناف - حذف')).toBe('Items - delete');
    expect(V1PhraseTranslator.translate('Approval - اعتماد')).toBe('Approval - approve');
  });

  it('leaves unknown Arabic and non-Arabic text alone', () => {
    expect(V1PhraseTranslator.translate('بوتيك العود الذهبي')).toBeNull();
    expect(V1PhraseTranslator.translate('Total orders')).toBeNull();
  });

  it('shows English left in the v1 templates in Arabic', () => {
    expect(V1PhraseTranslator.translateToArabic('Sales orders')).toBe('أوامر البيع');
    expect(V1PhraseTranslator.translateToArabic('3 picked · 2 shipped')).toBe('3 ملتقط · 2 مشحون');
    expect(V1PhraseTranslator.translateToArabic('Golden Oud Boutique')).toBeNull();
  });
});
