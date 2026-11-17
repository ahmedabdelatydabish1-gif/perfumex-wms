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
        new StaticReferenceLookupProvider("fragrance-families",
        [
            new StaticReferenceEntry("FLORAL", "Floral", "زهري"),
            new StaticReferenceEntry("WOODY", "Woody", "خشبي"),
            new StaticReferenceEntry("ORIENTAL", "Oriental / Amber", "شرقي / عنبري"),
            new StaticReferenceEntry("FRESH", "Fresh", "منعش"),
            new StaticReferenceEntry("CITRUS", "Citrus", "حمضي"),
            new StaticReferenceEntry("AROMATIC", "Aromatic", "أروما"),
            new StaticReferenceEntry("GOURMAND", "Gourmand", "حلو / سكري"),
            new StaticReferenceEntry("LEATHER", "Leather", "جلدي"),
            new StaticReferenceEntry("CHYPRE", "Chypre", "تشيبر"),
            new StaticReferenceEntry("FOUGERE", "Fougère", "فوجير"),
        ]),
        new StaticReferenceLookupProvider("fragrance-notes",
        [
            new StaticReferenceEntry("BERGAMOT", "Bergamot", "برغموت"),
            new StaticReferenceEntry("ROSE", "Rose", "ورد"),
            new StaticReferenceEntry("JASMINE", "Jasmine", "ياسمين"),
            new StaticReferenceEntry("OUD", "Oud", "عود"),
            new StaticReferenceEntry("AMBER", "Amber", "عنبر"),
            new StaticReferenceEntry("VANILLA", "Vanilla", "فانيليا"),
            new StaticReferenceEntry("MUSK", "Musk", "مسك"),
            new StaticReferenceEntry("SANDALWOOD", "Sandalwood", "صندل"),
            new StaticReferenceEntry("PATCHOULI", "Patchouli", "باتشولي"),
            new StaticReferenceEntry("LAVENDER", "Lavender", "لافندر"),
            new StaticReferenceEntry("CEDARWOOD", "Cedarwood", "خشب الأرز"),
            new StaticReferenceEntry("CARDAMOM", "Cardamom", "هيل"),
            new StaticReferenceEntry("VETIVER", "Vetiver", "نجيل الهند"),
            new StaticReferenceEntry("NEROLI", "Neroli", "نيرولي"),
            new StaticReferenceEntry("TONKA", "Tonka Bean", "تونكا"),
            new StaticReferenceEntry("SAFFRON", "Saffron", "زعفران"),
            new StaticReferenceEntry("CINNAMON", "Cinnamon", "قرفة"),
            new StaticReferenceEntry("INCENSE", "Incense", "بخور"),
        ]),
        new StaticReferenceLookupProvider("fragrance-seasons",
        [
            new StaticReferenceEntry("SPRING", "Spring", "الربيع"),
            new StaticReferenceEntry("SUMMER", "Summer", "الصيف"),
            new StaticReferenceEntry("FALL", "Fall / Autumn", "الخريف"),
            new StaticReferenceEntry("WINTER", "Winter", "الشتاء"),
            new StaticReferenceEntry("ALL_SEASON", "All Season", "جميع الفصول"),
        ]),
        new StaticReferenceLookupProvider("fragrance-occasions",
        [
            new StaticReferenceEntry("DAILY", "Daily Wear", "يومي"),
            new StaticReferenceEntry("EVENING", "Evening / Night Out", "سهرة / مسائي"),
            new StaticReferenceEntry("FORMAL", "Formal / Black Tie", "رسمي"),
            new StaticReferenceEntry("CASUAL", "Casual", "كاجوال"),
            new StaticReferenceEntry("SPECIAL", "Special Occasion", "مناسبات خاصة"),
            new StaticReferenceEntry("OFFICE", "Office / Professional", "عمل / مكتبي"),
            new StaticReferenceEntry("SPORT", "Sport / Active", "رياضي"),
        ]),
    ];
}
