using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

public sealed class StockStatusSeeder : IdempotentSeeder
{
    public override int Order => 30;

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        var statuses = new (string Code, string Name, string? NameAr, bool IsAvailable, string Description)[]
        {
            ("Available", "Available", "متاح للصرف والبيع", true, "Fully available for sale, allocation, picking and dispatch."),
            ("Reserved", "Reserved", "محجوز لطلبيات", false, "Allocated to open sales orders or transfer orders; blocked from new allocation."),
            ("UnderInspection", "Under Inspection", "قيد الفحص المخبري والرقابة", false, "Awaiting quality control inspection or lab approval."),
            ("Quarantined", "Quarantined", "حجر صحي وفحص الجودة", false, "Isolated in quarantine; blocked from movement and allocation."),
            ("Rejected", "Rejected", "مرفوض من الجودة", false, "Failed QC inspection; awaiting return to vendor or disposal."),
            ("Damaged", "Damaged", "تالف / مكسور", false, "Physical damage, leakage, or broken flacon; non-allocatable."),
            ("InTransit", "In Transit", "في طريق النقل بين الفروع", false, "Stock moving between warehouses or locations."),
            ("Blocked", "Blocked", "محظور إدارياً", false, "Administratively frozen or locked."),
            ("Expired", "Expired", "منتهي الصلاحية", false, "Past PAO or manufacturing expiry date; blocked from sale."),
            ("Returned", "Returned", "مرتجع من عميل", false, "Customer return awaiting inspection and grading."),
            ("Opened", "Opened", "مفتوح / غير مغلف", false, "Unsealed or opened flacon; restricted from retail sale."),
            ("Tester", "Tester", "تستر للعرض", false, "Designated showroom tester or demo bottle."),
            ("Sample", "Sample", "عينة مجانية مصغرة", false, "Miniature promotional sample; non-sellable stock.")
        };

        foreach (var s in statuses)
        {
            var existing = await context.StockStatuses.FirstOrDefaultAsync(x => x.Code == s.Code, cancellationToken);
            if (existing == null)
            {
                context.StockStatuses.Add(new StockStatus(s.Code, s.Name, s.NameAr, s.IsAvailable, s.Description, isSystem: true));
            }
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
