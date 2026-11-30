using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>
/// Sample catalogue, customers, suppliers, zones, locations and opening stock for trying the system out.
/// Turned on with Seeding:DemoData (on in Development). All names are fictional sample data.
/// Stock is posted through the Stock Posting Service, so it creates ledger entries like real receipts.
/// </summary>
public sealed class DemoDataSeeder(IStockPostingService stockPosting, IConfiguration configuration) : IdempotentSeeder
{
    public override int Order => 200;

    private const string WarehouseCode = "WH-MAIN";
    private const string OpeningDocRef = "DEMO-OPENING-2026";

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        if (!configuration.GetValue("Seeding:DemoData", false))
        {
            return;
        }

        var warehouse = await context.Warehouses.IgnoreQueryFilters()
            .FirstOrDefaultAsync(w => w.Code == WarehouseCode && !w.IsDeleted, cancellationToken);
        if (warehouse is null)
        {
            return;
        }

        await SeedBrandsAsync(context, cancellationToken);
        await SeedSuppliersAsync(context, cancellationToken);
        await SeedCustomersAsync(context, cancellationToken);
        await SeedItemsAsync(context, cancellationToken);
        await SeedZonesAndLocationsAsync(context, warehouse, cancellationToken);
        await SeedOpeningStockAsync(context, warehouse, cancellationToken);
    }

    private static async Task SeedBrandsAsync(AppDbContext context, CancellationToken ct)
    {
        var brands = new (string Code, string Name, string NameAr, string Country, string Classification, string Description)[]
        {
            ("ARMAF", "Armaf", "أرماف", "AE", "Mass Market", "Long-lasting everyday fragrances"),
            ("LATTAFA", "Lattafa", "لطافة", "AE", "Mass Market", "Oud-forward and Arabian compositions"),
            ("RASASI", "Rasasi", "رصاصي", "AE", "Premium", "Heritage Arabian perfume house"),
            ("AJMAL", "Ajmal", "أجمل", "AE", "Premium", "Traditional oud and musk blends"),
            ("MAISON-NOIR", "Maison Noir", "ميزون نوار", "FR", "Luxury", "Niche eau de parfum collection"),
            ("HORIZON", "Horizon Parfums", "هورايزن للعطور", "FR", "Luxury", "Fresh and citrus signature line"),
            ("LUMEN", "Lumen Atelier", "لومين أتيليه", "IT", "Designer", "Italian designer fragrances"),
            ("EMBER", "Ember & Co", "إمبر آند كو", "DE", "Designer", "Men's woody and leather fragrances"),
        };

        foreach (var b in brands)
        {
            await AddIfMissingAsync(context,
                x => x.Code == b.Code,
                new Brand(code: b.Code, name: b.Name, nameAr: b.NameAr, countryCode: b.Country,
                    classification: b.Classification, description: b.Description, isActive: true),
                ct);
        }
    }

    private static async Task SeedSuppliersAsync(AppDbContext context, CancellationToken ct)
    {
        var suppliers = new (string Code, string NameEn, string NameAr, string Type, string Country, string Phone, string Email, string Currency, string Terms)[]
        {
            ("SUP-NILE", "Nile Fragrance Trading", "شركة النيل للعطور", "Distributor", "EG", "+20 2 2555 0101", "sales@nile-fragrance.example", "EGP", "Net 30"),
            ("SUP-GULF", "Gulf Oud Imports", "واردات الخليج للعود", "Distributor", "AE", "+971 4 555 0142", "orders@gulfoud.example", "AED", "Net 45"),
            ("SUP-OASIS", "Oasis Essential Oils", "واحة الزيوت العطرية", "Manufacturer", "TR", "+90 212 555 0188", "trade@oasis-oils.example", "USD", "Net 60"),
            ("SUP-CAIRO-GLASS", "Cairo Glass & Flacon", "القاهرة للزجاج والفلاكون", "Packaging", "EG", "+20 2 2555 0199", "info@cairo-glass.example", "EGP", "Net 30"),
            ("SUP-DELTA-PKG", "Delta Packaging Industries", "دلتا للتغليف الصناعي", "Packaging", "EG", "+20 2 2555 0144", "sales@delta-pkg.example", "EGP", "Net 30"),
            ("SUP-ALCOHOL", "Sahara Alcohol & Solvents", "الصحراء للكحول والمذيبات", "Manufacturer", "SA", "+966 11 555 0166", "supply@sahara-solvents.example", "SAR", "Net 30"),
            ("SUP-EURO-AROMA", "Euro Aroma Concentrates", "يورو أروما للمركزات", "Manufacturer", "FR", "+33 1 555 0123", "export@euro-aroma.example", "EUR", "Net 60"),
            ("SUP-CAP-SPRAY", "Pearl Caps & Sprayers", "اللؤلؤة للأغطية والبخاخات", "Packaging", "CN", "+86 20 555 0177", "sales@pearl-caps.example", "USD", "Net 45"),
            // UAE suppliers (tasks20 T157): fictional companies.
            ("SUP-JAFZA-OILS", "Jebel Ali Aroma Oils FZE", "جبل علي للزيوت العطرية", "Manufacturer", "AE", "+971 4 555 0210", "trade@jafza-aroma.example", "AED", "Net 45"),
            ("SUP-SHJ-GLASS", "Sharjah Flacon Industries", "الشارقة لصناعة الفلاكون", "Packaging", "AE", "+971 6 555 0233", "sales@shj-flacon.example", "AED", "Net 30"),
            ("SUP-AJM-PKG", "Ajman Gift Box Packaging", "عجمان لعلب الهدايا", "Packaging", "AE", "+971 6 555 0277", "orders@ajman-giftbox.example", "AED", "Net 30"),
        };

        foreach (var s in suppliers)
        {
            await AddIfMissingAsync(context,
                x => x.Code == s.Code,
                new Supplier(code: s.Code, nameEn: s.NameEn, nameAr: s.NameAr, type: s.Type, countryCode: s.Country,
                    phone: s.Phone, email: s.Email, currencyCode: s.Currency, paymentTermsRef: s.Terms, status: "Active"),
                ct);
        }

        // Each brand gets one authorized supply partner so the brand screens show a relationship.
        var brandSuppliers = new (string Brand, string Supplier)[]
        {
            ("ARMAF", "SUP-GULF"), ("LATTAFA", "SUP-GULF"), ("RASASI", "SUP-NILE"), ("AJMAL", "SUP-GULF"),
            ("MAISON-NOIR", "SUP-EURO-AROMA"), ("HORIZON", "SUP-EURO-AROMA"), ("LUMEN", "SUP-OASIS"), ("EMBER", "SUP-OASIS"),
        };

        var brandIds = await context.Brands.IgnoreQueryFilters().Where(b => !b.IsDeleted).ToDictionaryAsync(b => b.Code, b => b.Id, ct);
        var supplierIds = await context.Suppliers.IgnoreQueryFilters().Where(s => !s.IsDeleted).ToDictionaryAsync(s => s.Code, s => s.Id, ct);
        foreach (var (brand, supplier) in brandSuppliers)
        {
            var brandId = brandIds[brand];
            var supplierId = supplierIds[supplier];
            var supplierName = suppliers.Single(s => s.Code == supplier).NameEn;
            await AddIfMissingAsync(context,
                x => x.BrandId == brandId && x.SupplierId == supplierId,
                new BrandSupplier(brandId, supplierId, supplierName, relationshipType: "AuthorizedDistributor"),
                ct);
        }
    }

    private static async Task SeedCustomersAsync(AppDbContext context, CancellationToken ct)
    {
        var customers = new (string Code, string NameEn, string NameAr, string Contact, string Email, string Phone, string Country, string City, string Type)[]
        {
            ("CUST-LOTUS", "Lotus Perfumery Cairo", "عطارة اللوتس القاهرة", "Mona Adel", "orders@lotus-perfumery.example", "+20 100 555 0101", "EG", "Cairo", "Retail"),
            ("CUST-GOLDOUD", "Golden Oud Boutique", "بوتيك العود الذهبي", "Khalid Rashed", "buy@golden-oud.example", "+971 50 555 0144", "AE", "Dubai", "Retail"),
            ("CUST-NOOR", "Al Noor Fragrance Stores", "متاجر النور للعطور", "Sara Hamdan", "procure@alnoor-fragrance.example", "+966 55 555 0122", "SA", "Riyadh", "Retail"),
            ("CUST-JEDDAH", "Jeddah Scents Distribution", "توزيع عطور جدة", "Omar Fahad", "warehouse@jeddah-scents.example", "+966 12 555 0188", "SA", "Jeddah", "Distributor"),
            ("CUST-KUW", "Kuwait Fragrance House", "بيت الكويت للعطور", "Hessa Al-Mutairi", "orders@kw-fragrance.example", "+965 9900 0155", "KW", "Kuwait City", "Distributor"),
            ("CUST-MAADI", "Maadi Beauty Market", "سوق مدينة المعادي للجمال", "Youssef Samir", "shop@maadi-beauty.example", "+20 111 555 0166", "EG", "Maadi", "Retail"),
            ("CUST-AMMAN", "Amman Duty Free Partners", "شركاء عمان للمعفى من الرسوم", "Lina Haddad", "buying@amman-dutyfree.example", "+962 6 555 0133", "JO", "Amman", "Distributor"),
            ("CUST-ONLINE", "Doha Online Perfume Shop", "متجر الدوحة الإلكتروني للعطور", "Faisal Al-Thani", "support@doha-perfume.example", "+974 4455 0177", "QA", "Doha", "Retail"),
            // UAE B2B customers (tasks20 T157): fictional companies.
            ("CUST-DXB-MALL", "Deira Scents Wholesale", "ديرة للعطور بالجملة", "Rashid Al Falasi", "buying@deira-scents.example", "+971 4 555 0301", "AE", "Dubai", "Distributor"),
            ("CUST-AUH-RETAIL", "Corniche Perfume Retail Group", "مجموعة الكورنيش لتجزئة العطور", "Mariam Al Dhaheri", "orders@corniche-perfume.example", "+971 2 555 0322", "AE", "Abu Dhabi", "Retail"),
            ("CUST-SHJ-SOUQ", "Sharjah Souq Oud Traders", "تجار عود سوق الشارقة", "Ahmed Al Qasimi", "souq@shj-oud.example", "+971 6 555 0344", "AE", "Sharjah", "Retail"),
            ("CUST-RAK-HOTEL", "Ras Al Khaimah Hospitality Supplies", "رأس الخيمة لمستلزمات الضيافة", "Noura Al Shehhi", "procurement@rak-hospitality.example", "+971 7 555 0366", "AE", "Ras Al Khaimah", "Distributor"),
            ("CUST-DFS-DXB", "Dubai Travel Retail Partners", "شركاء دبي لتجارة السفر", "Omar Al Marzooqi", "category@dxb-travel-retail.example", "+971 4 555 0388", "AE", "Dubai", "Distributor"),
        };

        foreach (var c in customers)
        {
            await AddIfMissingAsync(context,
                x => x.Code == c.Code,
                new Customer(code: c.Code, nameEn: c.NameEn, nameAr: c.NameAr, contactName: c.Contact,
                    contactEmail: c.Email, contactPhone: c.Phone, countryCode: c.Country, city: c.City,
                    type: c.Type, minimumRemainingShelfLifeDays: 90, status: "Active"),
                ct);
        }
    }

    private static async Task SeedItemsAsync(AppDbContext context, CancellationToken ct)
    {
        var categoryIds = await context.ItemCategories.IgnoreQueryFilters().Where(c => !c.IsDeleted).ToDictionaryAsync(c => c.Code, c => c.Id, ct);
        var brandIds = await context.Brands.IgnoreQueryFilters().Where(b => !b.IsDeleted).ToDictionaryAsync(b => b.Code, b => b.Id, ct);
        var manufacturerIds = await context.Manufacturers.IgnoreQueryFilters().Where(m => !m.IsDeleted).ToDictionaryAsync(m => m.Code, m => m.Id, ct);
        var uomIds = await context.Uoms.IgnoreQueryFilters().Where(u => !u.IsDeleted).ToDictionaryAsync(u => u.Code, u => u.Id, ct);
        var typeIds = await context.ProductTypes.IgnoreQueryFilters().Where(t => !t.IsDeleted).ToDictionaryAsync(t => t.Code, t => t.Id, ct);
        var trackingIds = await context.TrackingMethods.IgnoreQueryFilters().Where(t => !t.IsDeleted).ToDictionaryAsync(t => t.Code, t => t.Id, ct);

        // Sku, name EN, name AR, brand, category, product type, unit, tracking, size, concentration, storage, description
        var perfumes = new (string Sku, string En, string Ar, string Brand, string Category, string Size, string Conc)[]
        {
            ("PF-ARM-001", "Nocturne Oud Intense", "نوكتيرن عود إنتنس", "ARMAF", "PERFUMES", "100ml", "EDP"),
            ("PF-ARM-002", "Velvet Amber Edition", "فيلفت عنبر", "ARMAF", "PERFUMES", "100ml", "EDP"),
            ("PF-ARM-003", "Blue Noir Aqua", "بلو نوار أكوا", "ARMAF", "PERFUMES", "100ml", "EDT"),
            ("PF-LAT-001", "Royal Musk Essence", "المسك الملكي", "LATTAFA", "PERFUMES", "100ml", "EDP"),
            ("PF-LAT-002", "Khaltaat Saffron", "خلطات الزعفران", "LATTAFA", "PERFUMES", "100ml", "EDP"),
            ("PF-LAT-003", "Amber Night Pure", "أمبر نايت بيور", "LATTAFA", "PERFUMES", "100ml", "EDP"),
            ("PF-RAS-001", "Hawas Heritage", "هوس التراث", "RASASI", "PERFUMES", "100ml", "EDP"),
            ("PF-RAS-002", "Attar Gold Oud", "عطر العود الذهبي", "RASASI", "PERFUMES", "50ml", "Parfum"),
            ("PF-AJM-001", "Evoke Dark Oud", "عود داكن إيفوك", "AJMAL", "PERFUMES", "75ml", "EDP"),
            ("PF-AJM-002", "Musk Royale", "مسك رويال", "AJMAL", "PERFUMES", "75ml", "EDP"),
            ("PF-MNO-001", "Nuit Blanche Sacree", "نويت بلانش ساكريه", "MAISON-NOIR", "PERFUMES", "100ml", "EDP"),
            ("PF-MNO-002", "Cuir Fume Absolu", "كوير فيوم أبسولو", "MAISON-NOIR", "PERFUMES", "100ml", "Parfum"),
            ("PF-HOR-001", "Horizon Vetiver", "هورايزن فيتيفر", "HORIZON", "PERFUMES", "100ml", "EDT"),
            ("PF-HOR-002", "Eau Sublime Iris", "أو سوبليم آيريس", "HORIZON", "PERFUMES", "100ml", "EDT"),
            ("PF-LUM-001", "Crystal Lumen", "كريستال لومين", "LUMEN", "PERFUMES", "100ml", "EDT"),
            ("PF-LUM-002", "Solare Citrus", "سولاري سيتروس", "LUMEN", "PERFUMES", "50ml", "EDT"),
            ("PF-EMB-001", "Ember Leather", "إمبر ليذر", "EMBER", "PERFUMES", "100ml", "EDP"),
            ("PF-EMB-002", "Cedar Noir Men", "سيدار نوار للرجال", "EMBER", "PERFUMES", "100ml", "EDT"),
        };

        foreach (var p in perfumes)
        {
            var barcode = Ean13(p.Sku);
            await AddIfMissingAsync(context,
                x => x.Sku == p.Sku,
                new Item(
                    sku: p.Sku, nameEn: p.En, nameAr: p.Ar, description: "Demo catalogue item for testing workflows.",
                    categoryId: categoryIds[p.Category], brandId: brandIds[p.Brand], manufacturerId: null,
                    productTypeId: typeIds["PERFUME"], baseUomId: uomIds["PCS"], trackingMethodId: trackingIds["BATCH_EXPIRY"],
                    weightKg: 0.45m, lengthCm: 8m, widthCm: 6m, heightCm: 12m,
                    tempMin: 15m, tempMax: 25m, humidityMin: 30m, humidityMax: 60m,
                    storageType: "Ambient", minStock: 20m, maxStock: 300m, reorderPoint: 40m, safetyStock: 10m,
                    status: "Active", barcode: barcode, size: p.Size, concentration: p.Conc, isDraft: false),
                ct);
        }

        // Half-size variants for a few perfumes.
        var variantBases = new[] { "PF-ARM-001", "PF-LAT-001", "PF-AJM-001", "PF-MNO-001", "PF-HOR-001", "PF-EMB-001" };
        var itemIdsBySku = await context.Items.IgnoreQueryFilters().Where(i => !i.IsDeleted).ToDictionaryAsync(i => i.Sku, i => i.Id, ct);
        foreach (var sku in variantBases)
        {
            var itemId = itemIdsBySku[sku];
            var variantSku = sku + "-50";
            await AddIfMissingAsync(context,
                x => x.VariantSku == variantSku,
                new ProductVariant(itemId, variantSku, "50ml", "EDP", gender: "Unisex", packagingType: "Flacon",
                    barcode: Ean13(variantSku), weightKg: 0.25m, lengthCm: 6m, widthCm: 5m, heightCm: 9m, status: "Active"),
                ct);
        }

        var oils = new (string Sku, string En, string Ar, string Category, string Storage)[]
        {
            ("OIL-OUD-001", "Cambodian Oud Concentrate", "مركز العود الكمبودي", "CONCENTRATE", "TemperatureControlled"),
            ("OIL-ROSE-001", "Bulgarian Rose Absolute", "مطلق الورد البلغاري", "CONCENTRATE", "TemperatureControlled"),
            ("OIL-SAND-001", "Mysore Sandalwood Oil", "زيت خشب الصندل الميسوري", "CONCENTRATE", "TemperatureControlled"),
            ("OIL-BERG-001", "Calabria Bergamot Essence", "جوهر البرغموت الكالابري", "CONCENTRATE", "TemperatureControlled"),
            ("OIL-VANI-001", "Bourbon Vanilla Extract", "خلاصة الفانيليا البوربون", "CONCENTRATE", "TemperatureControlled"),
            ("OIL-AMBR-001", "Ambergris Accord Base", "قاعدة العنبر", "CONCENTRATE", "TemperatureControlled"),
        };

        foreach (var o in oils)
        {
            await AddIfMissingAsync(context,
                x => x.Sku == o.Sku,
                new Item(
                    sku: o.Sku, nameEn: o.En, nameAr: o.Ar, description: "Demo raw material for blending.",
                    categoryId: categoryIds[o.Category], brandId: null, manufacturerId: manufacturerIds.GetValueOrDefault("GIVAUDAN"),
                    productTypeId: typeIds["OIL"], baseUomId: uomIds["ML"], trackingMethodId: trackingIds["BATCH_EXPIRY"],
                    tempMin: 10m, tempMax: 22m, storageType: o.Storage, minStock: 500m, maxStock: 5000m,
                    reorderPoint: 800m, safetyStock: 200m, status: "Active", barcode: Ean13(o.Sku)),
                ct);
        }

        var others = new (string Sku, string En, string Ar, string Category, string Type, string Uom, string Tracking, string Storage, string Size)[]
        {
            ("ALC-PERF-96", "Perfumer Alcohol 96%", "كحول عطارين 96%", "ETHANOL", "ALCOHOL", "L", "NORMAL", "Flammable", null),
            ("PKG-BTL-100", "Glass Flacon 100ml Clear", "فلاكون زجاج 100 مل شفاف", "BOTTLES", "BOTTLE", "PCS", "NORMAL", "Fragile", "100ml"),
            ("PKG-BTL-050", "Glass Flacon 50ml Frosted", "فلاكون زجاج 50 مل مطفي", "BOTTLES", "BOTTLE", "PCS", "NORMAL", "Fragile", "50ml"),
            ("PKG-CAP-MAG", "Magnetic Cap Gold 100ml", "غطاء مغناطيسي ذهبي 100 مل", "CAPS", "CAP", "PCS", "NORMAL", "Ambient", null),
            ("PKG-SPR-15", "Crimp Sprayer 15mm Silver", "بخاخ 15 مم فضي", "PUMPS", "CAP", "PCS", "NORMAL", "Ambient", null),
            ("PKG-BOX-100", "Rigid Gift Box 100ml Black", "علبة هدايا صلبة 100 مل سوداء", "BOXES", "PACKAGING", "PCS", "NORMAL", "Ambient", null),
            ("GS-ARM-TRIO", "Discovery Trio Gift Set", "طقم الاكتشاف الثلاثي", "GIFTSETS", "SET", "PCS", "NORMAL", "Ambient", null),
            ("GS-LAT-DUO", "Oud Duo Gift Set", "طقم العود الثنائي", "GIFTSETS", "SET", "PCS", "NORMAL", "Ambient", null),
            ("COS-BM-250", "Oud Vanilla Body Mist 250ml", "بخاخ جسم عود فانيليا 250 مل", "BODYMIST", "COSMETIC", "PCS", "BATCH_EXPIRY", "Ambient", "250ml"),
            ("COS-SK-200", "Hydrating Body Lotion 200ml", "لوشن ترطيب للجسم 200 مل", "SKINCARE", "COSMETIC", "PCS", "BATCH_EXPIRY", "TemperatureControlled", "200ml"),
        };

        foreach (var o in others)
        {
            await AddIfMissingAsync(context,
                x => x.Sku == o.Sku,
                new Item(
                    sku: o.Sku, nameEn: o.En, nameAr: o.Ar, description: "Demo item for testing workflows.",
                    categoryId: categoryIds[o.Category], brandId: null, manufacturerId: null,
                    productTypeId: typeIds[o.Type], baseUomId: uomIds[o.Uom], trackingMethodId: trackingIds[o.Tracking],
                    storageType: o.Storage, minStock: 50m, maxStock: 1000m, reorderPoint: 100m, safetyStock: 20m,
                    status: "Active", barcode: Ean13(o.Sku), size: o.Size),
                ct);
        }
    }

    private static async Task SeedZonesAndLocationsAsync(AppDbContext context, Warehouse warehouse, CancellationToken ct)
    {
        var zones = new (string Code, string Name, string Type, string Temp, string Description)[]
        {
            ("Z-RCV", "Receiving Dock", "Receiving", "Ambient", "Goods-in checks and staging"),
            ("Z-AMB", "Ambient Perfume Storage", "Storage", "Ambient", "Finished perfumes and packaging"),
            ("Z-FLM", "Flammable Cage", "Storage", "Ambient", "Alcohol and solvents, fire-rated cage"),
            ("Z-TMP", "Temperature Controlled Room", "Storage", "TemperatureControlled", "Essential oils and cosmetics, 15-22 C"),
            ("Z-DSP", "Dispatch Bay", "Dispatch", "Ambient", "Packed orders waiting for pickup"),
            ("Z-QRN", "Quarantine Area", "Quarantine", "Ambient", "Stock on QC hold"),
        };

        foreach (var z in zones)
        {
            await AddIfMissingAsync(context,
                x => x.WarehouseId == warehouse.Id && x.Code == z.Code,
                new Zone(warehouse.Id, z.Code, z.Name, z.Type, z.Temp, z.Description),
                ct);
        }

        var zoneIds = await context.Zones.IgnoreQueryFilters()
            .Where(z => z.WarehouseId == warehouse.Id && !z.IsDeleted)
            .ToDictionaryAsync(z => z.Code, z => z.Id, ct);

        var locations = new List<(string Code, string Name, string Storage, string Zone, decimal Capacity, decimal? MinTemp, decimal? MaxTemp, string? Hazard)>();
        for (var i = 1; i <= 8; i++)
        {
            locations.Add(($"A-01-{i:00}", $"Ambient Aisle A-01 Slot {i}", "Ambient", "Z-AMB", 500m, null, null, null));
        }
        locations.Add(("F-01-01", "Flammable Cage Slot 1", "Flammable", "Z-FLM", 200m, null, null, "Class 3"));
        locations.Add(("F-01-02", "Flammable Cage Slot 2", "Flammable", "Z-FLM", 200m, null, null, "Class 3"));
        locations.Add(("T-01-01", "Temperature Room Slot 1", "TemperatureControlled", "Z-TMP", 300m, 15m, 22m, null));
        locations.Add(("T-01-02", "Temperature Room Slot 2", "TemperatureControlled", "Z-TMP", 300m, 15m, 22m, null));
        locations.Add(("P-01-01", "Packaging Shelf 1", "Fragile", "Z-AMB", 400m, null, null, null));
        locations.Add(("R-01-01", "Receiving Staging 1", "Ambient", "Z-RCV", 5000m, null, null, null));
        locations.Add(("D-01-01", "Dispatch Staging 1", "Ambient", "Z-DSP", 5000m, null, null, null));
        locations.Add(("Q-01-01", "Quarantine Slot 1", "Ambient", "Z-QRN", 100m, null, null, null));

        foreach (var l in locations)
        {
            var isAdded = await AddIfMissingAsync(context,
                x => x.WarehouseId == warehouse.Id && x.Code == l.Code,
                new Location(warehouse.Id, l.Code, l.Name, l.Storage,
                    zoneId: zoneIds[l.Zone], capacity: l.Capacity,
                    minTemperature: l.MinTemp, maxTemperature: l.MaxTemp, hazardClass: l.Hazard, isActive: true),
                ct);

            if (!isAdded)
            {
                var existingLoc = await context.Locations.IgnoreQueryFilters()
                    .FirstOrDefaultAsync(x => x.WarehouseId == warehouse.Id && x.Code == l.Code, ct);
                if (existingLoc != null && existingLoc.Capacity.HasValue && existingLoc.Capacity < l.Capacity)
                {
                    existingLoc.SetCapacity(l.Capacity);
                    await context.SaveChangesAsync(ct);
                }
            }
        }
    }

    private async Task SeedOpeningStockAsync(AppDbContext context, Warehouse warehouse, CancellationToken ct)
    {
        if (await context.StockTransactions.IgnoreQueryFilters().AnyAsync(t => t.DocumentRef == OpeningDocRef, ct))
        {
            return;
        }

        var availableStatusId = await context.StockStatuses.IgnoreQueryFilters()
            .Where(s => s.Code == StockStatus.Available && !s.IsDeleted)
            .Select(s => s.Id)
            .FirstOrDefaultAsync(ct);
        if (availableStatusId == Guid.Empty)
        {
            return;
        }

        var items = await context.Items.IgnoreQueryFilters()
            .Where(i => !i.IsDeleted)
            .Select(i => new { i.Id, i.Sku, i.BaseUomId, i.StorageType, i.TrackingMethodId, i.BrandId })
            .ToListAsync(ct);

        var locations = await context.Locations.IgnoreQueryFilters()
            .Where(l => l.WarehouseId == warehouse.Id && !l.IsDeleted && l.IsActive)
            .ToListAsync(ct);

        var supplierIds = await context.Suppliers.IgnoreQueryFilters().Where(s => !s.IsDeleted).ToDictionaryAsync(s => s.Code, s => s.Id, ct);
        var batchTracked = await context.TrackingMethods.IgnoreQueryFilters().Where(t => !t.IsDeleted).ToDictionaryAsync(t => t.Id, t => t.Code, ct);

        var receipts = new List<PostStockItemRequest>();
        var index = 0;
        foreach (var item in items.OrderBy(i => i.Sku))
        {
            index++;
            var storage = item.StorageType ?? "Ambient";
            var candidates = locations.Where(l => l.StorageType == storage).OrderBy(l => l.Code).ToList();
            if (candidates.Count == 0)
            {
                continue;
            }

            var location = candidates[index % candidates.Count];
            var quantity = 24m + (index * 37 % 180);

            Guid? batchId = null;
            if (batchTracked.TryGetValue(item.TrackingMethodId, out var trackingCode) && trackingCode != "NORMAL")
            {
                var batch = new Batch(
                    number: $"B26-{item.Sku}",
                    itemId: item.Id,
                    brandId: item.BrandId,
                    supplierId: supplierIds.GetValueOrDefault(item.Sku.StartsWith("PKG") ? "SUP-CAIRO-GLASS" : "SUP-NILE"),
                    supplierBatchCode: $"SUP-{index:000}",
                    internalBatchCode: $"INT-{index:000}",
                    manufacturingDate: new DateTime(2025, 11, 1, 0, 0, 0, DateTimeKind.Utc),
                    expiryDate: index % 5 == 0 ? DateTime.UtcNow.Date.AddDays(30 + index % 50) : new DateTime(2028, 6, 30, 0, 0, 0, DateTimeKind.Utc),
                    receivingDate: new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc),
                    qcStatus: "Passed",
                    status: "Active");
                context.Batches.Add(batch);
                await context.SaveChangesAsync(ct);
                batchId = batch.Id;
            }

            receipts.Add(new PostStockItemRequest(
                ItemId: item.Id,
                Quantity: quantity,
                UomId: item.BaseUomId,
                BatchId: batchId,
                ToWarehouseId: warehouse.Id,
                ToLocationId: location.Id,
                ToStockStatusId: availableStatusId,
                TransactionType: StockTransactionType.Receipt,
                Reason: "Opening stock (demo data)"));
        }

        if (receipts.Count > 0)
        {
            await stockPosting.PostTransactionAsync(new PostStockTransactionRequest(
                warehouse.Id,
                StockTransactionType.Receipt,
                OpeningDocRef,
                receipts,
                reason: "Demo opening stock"), ct);
        }
    }

    /// <summary>Builds a stable 13-digit EAN-like code from a SKU so demo barcodes never collide between runs.</summary>
    private static string Ean13(string seed)
    {
        var hash = 0L;
        foreach (var ch in seed)
        {
            hash = (hash * 31 + ch) % 10_000_000_000L;
        }

        var body = "629" + (hash % 1_000_000_000L).ToString("D9");
        var sum = 0;
        for (var i = 0; i < body.Length; i++)
        {
            sum += (body[i] - '0') * (i % 2 == 0 ? 1 : 3);
        }

        var check = (10 - sum % 10) % 10;
        return body + check;
    }
}
