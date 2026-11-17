namespace PerfumexWms.Application.Lookups;

/// <summary>The static reference lists served from the API. Codes are stable identifiers; add values here, not in the UI.</summary>
public static class StaticReferenceCatalog
{
    public static IReadOnlyList<ILookupProvider> Providers() =>
    [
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
