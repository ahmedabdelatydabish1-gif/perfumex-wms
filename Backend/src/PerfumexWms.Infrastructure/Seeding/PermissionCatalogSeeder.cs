using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Seeding;

public sealed class PermissionCatalogSeeder : IdempotentSeeder
{
    public override int Order => 10;
    private static readonly string[] Operations = ["View", "Create", "Edit", "Delete", "Submit", "Approve", "Reject", "Execute", "Cancel", "Reverse", "Export"];
    // Modules listed here are grounded in the approved product specification; future modules are added with their own work.
    private static readonly (string Code, string Name)[] Modules = [
        ("Auth","Authentication"),("Settings","System Settings"),("Platform","Platform Monitoring"),("Company","Companies"),("Branch","Branches"),("Warehouse","Warehouses"),("User","Users"),("Role","Roles"),("Permission","Permissions"),("Audit","Audit Trail"),
        ("Item","Items"),("Category","Categories"),("Brand","Brands"),("Supplier","Suppliers"),("Customer","Customers"),("ProductCondition","Product Conditions"),("GiftSet","Gift Sets"),("Location","Locations"),("Barcode","Barcode Management"),
        ("Batch","Batches"),("Authenticity","Authenticity Management"),("Receiving","Receiving"),("QC","Quality Control"),("Putaway","Putaway"),("Inventory","Inventory"),("Transfer","Transfers"),("Decanting","Decanting"),
        ("SalesOrder","Sales Orders"),("Picking","Picking"),("Packing","Packing"),("Shipping","Shipping"),("Return","Returns"),("CycleCount","Cycle Count"),("Recall","Batch Recall"),("Report","Reports"),
        ("Allocations","Allocations"),("Dispatch","Dispatch"),("Exceptions","Exceptions"),("Inbound","Inbound"),("Kitting","Kitting"),("Packaging","Packaging"),("Replenishment","Replenishment"),("Reservations","Reservations"),("SalesOrders","Sales Orders"),("Serial","Serial Numbers"),("Shipments","Shipments"),("Tasks","Tasks"),("Transfers","Transfers"),("Waves","Waves"),
        // Added 2026-11-28 (tasks20 T016-T020): modules for controllers that had no permission check.
        ("Approval","Approvals"),("Production","Production and Bulk Oils"),("Document","Documents"),("Search","Global Search"),("Integration","Integration"),("Labor","Labor Management"),("Safety","Safety, HSE and Environmental Monitoring"),("Workflow","Workflows"),("Equipment","Equipment"),("Notification","Notifications")
    ];
    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        foreach (var module in Modules)
            foreach (var operation in Operations)
            {
                var code = $"{module.Code}.{operation}";
                if (await context.Permissions.IgnoreQueryFilters().AnyAsync(x => x.Code == code, cancellationToken))
                    continue;
                context.Permissions.Add(new Permission(code, $"{operation} {module.Name}", $"{operation} operation for {module.Name}.", true, module.Code, operation));
            }
        await context.SaveChangesAsync(cancellationToken);
    }
}
