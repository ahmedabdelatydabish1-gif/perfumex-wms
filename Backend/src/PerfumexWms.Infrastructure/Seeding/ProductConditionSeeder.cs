using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

public sealed class ProductConditionSeeder : IdempotentSeeder
{
    public override int Order => 25;

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        var conditions = new (string Code, string NameEn, string NameAr, bool IsSellable, bool IsQcRequired, string DefaultStockStatus, string AllowedOps, int SortOrder)[]
        {
            ("NEW", "New / Sealed", "جديد / مغلف أصلي", true, false, "Available", "Receive,Putaway,Pick,Pack,Ship,Transfer,CycleCount", 1),
            ("OPENED", "Opened / Unsealed", "مفتوح / غير مغلف", true, false, "Available", "Receive,Putaway,Pick,Pack,Ship,Transfer,Decant,CycleCount", 2),
            ("TESTER", "Tester", "تستر / عينة تجربة", false, false, "Tester", "Receive,Putaway,Transfer,Decant,CycleCount", 3),
            ("SAMPLE", "Sample / Miniature", "عينة مجانية / مصغرة", false, false, "Sample", "Receive,Putaway,Pick,Pack,Ship,Transfer,CycleCount", 4),
            ("DECANT", "Decant", "تقسيم / ديكونت", true, false, "Available", "Receive,Putaway,Pick,Pack,Ship,Transfer,Decant,CycleCount", 5),
            ("DAMAGED_PKG", "Damaged Packaging", "تلف في العبوة الخارجية", false, true, "Quarantine", "Receive,Putaway,Inspect,Transfer,CycleCount", 6),
            ("LEAKING", "Leaking Flacon", "تسريب سوائل عطرية", false, true, "Damaged", "Receive,Inspect,Quarantine,Dispose,CycleCount", 7),
            ("BROKEN", "Broken Bottle", "كسر في الزجاج / تالف", false, true, "Damaged", "Inspect,Quarantine,Dispose,CycleCount", 8),
            ("DEFECTIVE_SPRAYER", "Defective Sprayer / Atomizer", "عطل في البخاخ / الرشاش", false, true, "Quarantine", "Receive,Inspect,Transfer,Decant,CycleCount", 9),
            ("INSPECTION", "Under Inspection", "قيد الفحص والمطابقة", false, true, "UnderInspection", "Receive,Inspect,Transfer,CycleCount", 10),
            ("QUARANTINED", "Quarantined", "حجر صحي ومطابقة جودة", false, true, "Quarantine", "Inspect,Transfer,CycleCount", 11),
        };

        foreach (var c in conditions)
        {
            var existing = await context.ProductConditions.FirstOrDefaultAsync(x => x.Code == c.Code, cancellationToken);
            if (existing == null)
            {
                context.ProductConditions.Add(new ProductCondition(
                    code: c.Code,
                    nameEn: c.NameEn,
                    nameAr: c.NameAr,
                    isSellable: c.IsSellable,
                    isQcRequired: c.IsQcRequired,
                    defaultStockStatus: c.DefaultStockStatus,
                    allowedOperations: c.AllowedOps,
                    sortOrder: c.SortOrder,
                    isActive: true));
            }
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
