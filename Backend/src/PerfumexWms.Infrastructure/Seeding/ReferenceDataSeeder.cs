using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>
/// Reference lists every other screen depends on: countries, currencies, units of measure, product types,
/// tracking methods, and manufacturers. Replaces the raw SQL inserts that used to live in migrations.
/// Safe to run again: rows are matched by Code and only missing ones are added.
/// </summary>
public sealed class ReferenceDataSeeder : IdempotentSeeder
{
    public override int Order => 5;

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {

        // Countries
        var countries = new List<Country>
        {
            new Country(code: "EG", name: "Egypt", nameAr: "مصر", isActive: true),
            new Country(code: "SA", name: "Saudi Arabia", nameAr: "السعودية", isActive: true),
            new Country(code: "AE", name: "United Arab Emirates", nameAr: "الإمارات", isActive: true),
            new Country(code: "KW", name: "Kuwait", nameAr: "الكويت", isActive: true),
            new Country(code: "QA", name: "Qatar", nameAr: "قطر", isActive: true),
            new Country(code: "BH", name: "Bahrain", nameAr: "البحرين", isActive: true),
            new Country(code: "OM", name: "Oman", nameAr: "عُمان", isActive: true),
            new Country(code: "JO", name: "Jordan", nameAr: "الأردن", isActive: true),
            new Country(code: "LB", name: "Lebanon", nameAr: "لبنان", isActive: true),
            new Country(code: "IQ", name: "Iraq", nameAr: "العراق", isActive: true),
            new Country(code: "MA", name: "Morocco", nameAr: "المغرب", isActive: true),
            new Country(code: "TN", name: "Tunisia", nameAr: "تونس", isActive: true),
            new Country(code: "DZ", name: "Algeria", nameAr: "الجزائر", isActive: true),
            new Country(code: "LY", name: "Libya", nameAr: "ليبيا", isActive: true),
            new Country(code: "SD", name: "Sudan", nameAr: "السودان", isActive: true),
            new Country(code: "US", name: "United States", nameAr: "الولايات المتحدة", isActive: true),
            new Country(code: "GB", name: "United Kingdom", nameAr: "المملكة المتحدة", isActive: true),
            new Country(code: "DE", name: "Germany", nameAr: "ألمانيا", isActive: true),
            new Country(code: "FR", name: "France", nameAr: "فرنسا", isActive: true),
            new Country(code: "IT", name: "Italy", nameAr: "إيطاليا", isActive: true),
            new Country(code: "ES", name: "Spain", nameAr: "إسبانيا", isActive: true),
            new Country(code: "CN", name: "China", nameAr: "الصين", isActive: true),
            new Country(code: "IN", name: "India", nameAr: "الهند", isActive: true),
            new Country(code: "TR", name: "Turkey", nameAr: "تركيا", isActive: true),
        };
        foreach (var item in countries)
        {
            if (!await context.Countries.AnyAsync(x => x.Code == item.Code, cancellationToken))
            {
                context.Countries.Add(item);
            }
        }
        await context.SaveChangesAsync(cancellationToken);

        // Currencies
        var currencies = new List<Currency>
        {
            new Currency(code: "EGP", name: "Egyptian Pound", nameAr: "جنيه مصري", symbol: "E£", decimalPlaces: 2, isActive: true),
            new Currency(code: "SAR", name: "Saudi Riyal", nameAr: "ريال سعودي", symbol: "SR", decimalPlaces: 2, isActive: true),
            new Currency(code: "AED", name: "UAE Dirham", nameAr: "درهم إماراتي", symbol: "AED", decimalPlaces: 2, isActive: true),
            new Currency(code: "KWD", name: "Kuwaiti Dinar", nameAr: "دينار كويتي", symbol: "KD", decimalPlaces: 3, isActive: true),
            new Currency(code: "QAR", name: "Qatari Riyal", nameAr: "ريال قطري", symbol: "QR", decimalPlaces: 2, isActive: true),
            new Currency(code: "BHD", name: "Bahraini Dinar", nameAr: "دينار بحريني", symbol: "BD", decimalPlaces: 3, isActive: true),
            new Currency(code: "OMR", name: "Omani Rial", nameAr: "ريال عماني", symbol: "OMR", decimalPlaces: 3, isActive: true),
            new Currency(code: "JOD", name: "Jordanian Dinar", nameAr: "دينار أردني", symbol: "JD", decimalPlaces: 3, isActive: true),
            new Currency(code: "MAD", name: "Moroccan Dirham", nameAr: "درهم مغربي", symbol: "MAD", decimalPlaces: 2, isActive: true),
            new Currency(code: "TND", name: "Tunisian Dinar", nameAr: "دينار تونسي", symbol: "TND", decimalPlaces: 3, isActive: true),
            new Currency(code: "DZD", name: "Algerian Dinar", nameAr: "دينار جزائري", symbol: "DZD", decimalPlaces: 2, isActive: true),
            new Currency(code: "LBP", name: "Lebanese Pound", nameAr: "ليرة لبنانية", symbol: "LL", decimalPlaces: 2, isActive: true),
            new Currency(code: "IQD", name: "Iraqi Dinar", nameAr: "دينار عراقي", symbol: "IQD", decimalPlaces: 0, isActive: true),
            new Currency(code: "USD", name: "US Dollar", nameAr: "دولار أمريكي", symbol: "$", decimalPlaces: 2, isActive: true),
            new Currency(code: "EUR", name: "Euro", nameAr: "يورو", symbol: "€", decimalPlaces: 2, isActive: true),
            new Currency(code: "GBP", name: "Pound Sterling", nameAr: "جنيه إسترليني", symbol: "£", decimalPlaces: 2, isActive: true),
            new Currency(code: "CNY", name: "Chinese Yuan", nameAr: "يوان صيني", symbol: "¥", decimalPlaces: 2, isActive: true),
            new Currency(code: "TRY", name: "Turkish Lira", nameAr: "ليرة تركية", symbol: "₺", decimalPlaces: 2, isActive: true),
            new Currency(code: "INR", name: "Indian Rupee", nameAr: "روبية هندية", symbol: "₹", decimalPlaces: 2, isActive: true),
        };
        foreach (var item in currencies)
        {
            if (!await context.Currencies.AnyAsync(x => x.Code == item.Code, cancellationToken))
            {
                context.Currencies.Add(item);
            }
        }
        await context.SaveChangesAsync(cancellationToken);

        // Uoms
        var uoms = new List<Uom>
        {
            new Uom(code: "PCS", name: "Piece", nameAr: "قطعة", symbol: "pcs", category: "Count", decimalPlaces: 0, isActive: true),
            new Uom(code: "BOX", name: "Box", nameAr: "علبة", symbol: "box", category: "Packaging", decimalPlaces: 0, isActive: true),
            new Uom(code: "CTN", name: "Carton", nameAr: "كرتونة", symbol: "ctn", category: "Packaging", decimalPlaces: 0, isActive: true),
            new Uom(code: "PLT", name: "Pallet", nameAr: "طبلية", symbol: "plt", category: "Packaging", decimalPlaces: 0, isActive: true),
            new Uom(code: "L", name: "Liter", nameAr: "لتر", symbol: "L", category: "Volume", decimalPlaces: 3, isActive: true),
            new Uom(code: "ML", name: "Milliliter", nameAr: "مليلتر", symbol: "ml", category: "Volume", decimalPlaces: 2, isActive: true),
            new Uom(code: "KG", name: "Kilogram", nameAr: "كيلوجرام", symbol: "kg", category: "Weight", decimalPlaces: 3, isActive: true),
            new Uom(code: "G", name: "Gram", nameAr: "جرام", symbol: "g", category: "Weight", decimalPlaces: 2, isActive: true),
            new Uom(code: "BTL", name: "Bottle", nameAr: "زجاجة", symbol: "btl", category: "Count", decimalPlaces: 0, isActive: true),
        };
        foreach (var item in uoms)
        {
            if (!await context.Uoms.AnyAsync(x => x.Code == item.Code, cancellationToken))
            {
                context.Uoms.Add(item);
            }
        }
        await context.SaveChangesAsync(cancellationToken);

        // ProductTypes
        var productTypes = new List<ProductType>
        {
            new ProductType(code: "PERFUME", name: "Finished Perfume", nameAr: "عطر تام الصنع", description: "Ready-to-sell bottled fragrances", isActive: true),
            new ProductType(code: "OIL", name: "Fragrance Oil", nameAr: "زيت عطري خام", description: "Raw concentrated aromatic oils", isActive: true),
            new ProductType(code: "ALCOHOL", name: "Alcohol & Solvents", nameAr: "كحول ومذيبات", description: "Denatured perfumery alcohol and solvents", isActive: true),
            new ProductType(code: "BOTTLE", name: "Glass Bottle", nameAr: "زجاجة عطر", description: "Empty perfume bottles", isActive: true),
            new ProductType(code: "CAP", name: "Cap & Sprayer", nameAr: "غطاء وبخاخ", description: "Caps, atomizers, pumps, and collars", isActive: true),
            new ProductType(code: "PACKAGING", name: "Secondary Packaging", nameAr: "تغليف وعلب", description: "Boxes, sleeves, and cartons", isActive: true),
            new ProductType(code: "COSMETIC", name: "Cosmetics & Skincare", nameAr: "مستحضرات تجميل وعناية", description: "Body lotions, creams, mists", isActive: true),
            new ProductType(code: "SET", name: "Gift Set", nameAr: "طقم هدايا", description: "Bundled perfume and cosmetic gift sets", isActive: true),
            new ProductType(code: "SAMPLE", name: "Sample / Tester", nameAr: "عينة / تيستر", description: "Vials, testers, and promotional samples", isActive: true),
        };
        foreach (var item in productTypes)
        {
            if (!await context.ProductTypes.AnyAsync(x => x.Code == item.Code, cancellationToken))
            {
                context.ProductTypes.Add(item);
            }
        }
        await context.SaveChangesAsync(cancellationToken);

        // TrackingMethods
        var trackingMethods = new List<TrackingMethod>
        {
            new TrackingMethod(code: "NORMAL", name: "Standard", nameAr: "عادي", requiresBatch: false, requiresExpiry: false, requiresSerial: false, description: "Tracked by quantity only", isActive: true),
            new TrackingMethod(code: "BATCH", name: "Batch / Lot", nameAr: "تشغيلة", requiresBatch: true, requiresExpiry: false, requiresSerial: false, description: "Tracked by production lot/batch number", isActive: true),
            new TrackingMethod(code: "BATCH_EXPIRY", name: "Batch + Expiry", nameAr: "تشغيلة وتاريخ صلاحية", requiresBatch: true, requiresExpiry: true, requiresSerial: false, description: "Mandatory batch number and expiration date (FEFO)", isActive: true),
            new TrackingMethod(code: "SERIAL", name: "Serial Number", nameAr: "رقم تسلسلي", requiresBatch: false, requiresExpiry: false, requiresSerial: true, description: "Each single unit has a unique serial number", isActive: true),
            new TrackingMethod(code: "BATCH_SERIAL", name: "Batch + Serial", nameAr: "تشغيلة ورقم تسلسلي", requiresBatch: true, requiresExpiry: false, requiresSerial: true, description: "Tracked by batch and individual serial numbers", isActive: true),
        };
        foreach (var item in trackingMethods)
        {
            if (!await context.TrackingMethods.AnyAsync(x => x.Code == item.Code, cancellationToken))
            {
                context.TrackingMethods.Add(item);
            }
        }
        await context.SaveChangesAsync(cancellationToken);

        // Manufacturers
        var manufacturers = new List<Manufacturer>
        {
            new Manufacturer(code: "GIVAUDAN", name: "Givaudan", nameAr: "جيفودان", countryCode: "CH", isActive: true),
            new Manufacturer(code: "FIRMENICH", name: "Firmenich", nameAr: "فيرمنيش", countryCode: "CH", isActive: true),
            new Manufacturer(code: "IFF", name: "International Flavors & Fragrances", nameAr: "آي إف إف", countryCode: "US", isActive: true),
            new Manufacturer(code: "SYMRISE", name: "Symrise", nameAr: "سيمرايز", countryCode: "DE", isActive: true),
            new Manufacturer(code: "MANE", name: "Mane", nameAr: "ماني", countryCode: "FR", isActive: true),
            new Manufacturer(code: "ROBERTET", name: "Robertet", nameAr: "روبرتيت", countryCode: "FR", isActive: true),
        };
        foreach (var item in manufacturers)
        {
            if (!await context.Manufacturers.AnyAsync(x => x.Code == item.Code, cancellationToken))
            {
                context.Manufacturers.Add(item);
            }
        }
        await context.SaveChangesAsync(cancellationToken);
    }
}
