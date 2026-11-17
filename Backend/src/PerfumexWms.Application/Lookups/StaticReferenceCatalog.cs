namespace PerfumexWms.Application.Lookups;

/// <summary>The static reference lists served from the API. Codes are stable identifiers; add values here, not in the UI.</summary>
public static class StaticReferenceCatalog
{
    public static IReadOnlyList<ILookupProvider> Providers() =>
    [
        new StaticReferenceLookupProvider("tracking-methods",
        [
            new StaticReferenceEntry("NONE", "No tracking", "بدون تتبع"),
            new StaticReferenceEntry("BATCH", "Batch number", "رقم التشغيلة"),
            new StaticReferenceEntry("SERIAL", "Serial number", "الرقم التسلسلي"),
        ]),
        new StaticReferenceLookupProvider("stock-statuses",
        [
            new StaticReferenceEntry("AVAILABLE", "Available", "متاح"),
            new StaticReferenceEntry("RESERVED", "Reserved", "محجوز"),
            new StaticReferenceEntry("UNDER_INSPECTION", "Under inspection", "قيد الفحص"),
            new StaticReferenceEntry("DAMAGED", "Damaged", "تالف"),
            new StaticReferenceEntry("BLOCKED", "Blocked", "محظور"),
        ]),
        new StaticReferenceLookupProvider("qc-results",
        [
            new StaticReferenceEntry("PASS", "Passed", "مقبول"),
            new StaticReferenceEntry("FAIL", "Failed", "مرفوض"),
            new StaticReferenceEntry("HOLD", "On hold", "معلّق للمراجعة"),
        ]),
        new StaticReferenceLookupProvider("product-types",
        [
            new StaticReferenceEntry("PERFUME", "Perfume", "عطر نهائي"),
            new StaticReferenceEntry("FRAGRANCE_OIL", "Fragrance oil", "زيت عطري"),
            new StaticReferenceEntry("RAW_ALCOHOL", "Alcohol and raw materials", "كحول ومواد خام"),
            new StaticReferenceEntry("BOTTLE", "Bottles and containers", "زجاجات وعبوات"),
            new StaticReferenceEntry("CAP_SPRAYER", "Caps and sprayers", "أغطية وبخاخات"),
            new StaticReferenceEntry("LABEL_PACKAGING", "Labels and packaging", "ملصقات وتغليف"),
            new StaticReferenceEntry("FILLING_MATERIAL", "Filling and operating materials", "مواد تعبئة وتشغيل"),
            new StaticReferenceEntry("COSMETIC", "Cosmetics", "مستحضرات تجميل"),
            new StaticReferenceEntry("GIFT_SET", "Gift sets and bundles", "أطقم وهدايا"),
            new StaticReferenceEntry("SAMPLE_TESTER", "Samples and testers", "عينات وتيسترات"),
            new StaticReferenceEntry("CONSUMABLE", "Consumables", "مستهلكات"),
        ]),
        new StaticReferenceLookupProvider("product-conditions",
        [
            new StaticReferenceEntry("NEW", "New", "جديد"),
            new StaticReferenceEntry("OPENED", "Opened", "مفتوح"),
            new StaticReferenceEntry("TESTER", "Tester", "تيستر"),
            new StaticReferenceEntry("SAMPLE", "Sample", "عينة"),
            new StaticReferenceEntry("LEAKING", "Leaking", "متسرب"),
        ]),
    ];
}
