using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

public sealed class CategorySeeder : IdempotentSeeder
{
    public override int Order => 20;

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        // 1. Root categories
        var roots = new (string Code, string Name, string NameAr, string StorageType, string Description)[]
        {
            ("FINISHED", "Finished Products", "المنتجات النهائية", "Ambient", "Final consumer goods ready for sale and shipping"),
            ("RAW_MAT", "Raw Materials", "المواد الخام", "Ambient", "Raw ingredients, bulk alcohol, and fragrance concentrates"),
            ("PACKAGING", "Packaging", "مواد التعبئة والتغليف", "Ambient", "Bottles, caps, pumps, and outer packaging materials"),
            ("COSMETICS", "Cosmetics", "مستحضرات التجميل", "Ambient", "Cosmetic lotions, creams, and personal care products"),
            ("CONSUMABLES", "Consumables", "المستهلكات والمستلزمات", "Ambient", "Warehouse, lab, testing, and operational supplies"),
        };

        var rootEntities = new Dictionary<string, ItemCategory>();

        foreach (var r in roots)
        {
            var existing = await context.ItemCategories.FirstOrDefaultAsync(c => c.Code == r.Code, cancellationToken);
            if (existing == null)
            {
                existing = new ItemCategory(
                    code: r.Code,
                    name: r.Name,
                    nameAr: r.NameAr,
                    parentId: null,
                    defaultStorageType: r.StorageType,
                    description: r.Description);

                context.ItemCategories.Add(existing);
                await context.SaveChangesAsync(cancellationToken);
            }
            rootEntities[r.Code] = existing;
        }

        // 2. Child subcategories
        var children = new (string ParentCode, string Code, string Name, string NameAr, string StorageType, string Description)[]
        {
            // Finished Products
            ("FINISHED", "PERFUMES", "Perfumes & Fragrances", "العطور والروائح", "Flammable", "Eau de Parfum, Eau de Toilette, Attars"),
            ("FINISHED", "BAKHOOR", "Bakhoor & Incense", "البخور والعود", "Ambient", "Incense burners, wood chips, and agarwood"),
            ("FINISHED", "OILS", "Essential & Fragrance Oils", "الزيوت العطرية", "TemperatureControlled", "Concentrated essential and scented oils"),
            ("FINISHED", "GIFTSETS", "Gift Sets & Bundles", "مجموعات الهدايا", "Ambient", "Packaged gift sets and special collections"),

            // Raw Materials
            ("RAW_MAT", "ETHANOL", "Ethanol & Solvents", "الكحول والمذيبات", "Flammable", "Denatured ethanol, dipropylene glycol, and solvents"),
            ("RAW_MAT", "CONCENTRATE", "Perfume Concentrates", "مركزات العطور", "TemperatureControlled", "Raw pure perfume oil concentrates"),
            ("RAW_MAT", "FIXATIVES", "Fixatives & Additives", "المثبتات والإضافات", "Hazardous", "Chemical stabilizers, antioxidants, and aroma chemicals"),

            // Packaging
            ("PACKAGING", "BOTTLES", "Glass Bottles", "الزجاجات", "Fragile", "Glass flacons, spray vials, and rollerballs"),
            ("PACKAGING", "CAPS", "Caps & Closures", "الأغطية", "Ambient", "Magnetic, zamac, and plastic bottle caps"),
            ("PACKAGING", "PUMPS", "Sprayers & Atomizers", "المضخات والرشاشات", "Ambient", "Crimp and screw atomizers, dip tubes"),
            ("PACKAGING", "BOXES", "Cartons & Folding Boxes", "علب الكرتون", "Ambient", "Secondary rigid packaging and shipping boxes"),

            // Cosmetics
            ("COSMETICS", "SKINCARE", "Skin Care & Lotions", "العناية بالبشرة واللوشن", "TemperatureControlled", "Body creams, lotions, and facial serums"),
            ("COSMETICS", "BODYMIST", "Body Sprays & Mists", "معطرات الجسم", "Flammable", "Alcohol-based and water-based body mists"),
            ("COSMETICS", "HAIRCARE", "Hair Care & Mists", "العناية بالشعر", "Ambient", "Hair perfumes, oils, and styling serums"),

            // Consumables
            ("CONSUMABLES", "TESTER_STRIPS", "Scent Test Strips", "أوراق اختبار الروائح", "Ambient", "Olfactory smelling blotters and cards"),
            ("CONSUMABLES", "LABELS", "Barcode & Hazard Labels", "الملصقات والباركود", "Ambient", "Thermal transfer labels, shipping labels, GHS stickers"),
            ("CONSUMABLES", "CLEANING", "Sanitization & Lab Supplies", "أدوات التنظيف والمختبر", "Ambient", "Gloves, wipes, beakers, pipettes, and cleaning agents"),
        };

        foreach (var ch in children)
        {
            if (rootEntities.TryGetValue(ch.ParentCode, out var parent))
            {
                var existing = await context.ItemCategories.FirstOrDefaultAsync(c => c.Code == ch.Code, cancellationToken);
                if (existing == null)
                {
                    existing = new ItemCategory(
                        code: ch.Code,
                        name: ch.Name,
                        nameAr: ch.NameAr,
                        parentId: parent.Id,
                        defaultStorageType: ch.StorageType,
                        description: ch.Description);

                    context.ItemCategories.Add(existing);
                }
            }
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
