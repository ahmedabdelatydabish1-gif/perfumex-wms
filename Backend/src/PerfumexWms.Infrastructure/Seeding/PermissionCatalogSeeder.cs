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
    // Codes endpoints require that no module x operation pair above covers (found 29 Nov 2026 by PermissionCoverageTests): before,
    // only the admin roles could reach these endpoints.
    private static readonly (string Module, string Operation, string Name)[] Extra = [
        ("Exceptions", "Report", "Report warehouse exceptions"),
        ("Inbound.Returns", "Dispatch", "Dispatch supplier returns"),
        ("Inbound.Returns", "Pick", "Pick supplier returns"),
        ("Inventory", "Admin", "Administer stock posting and expiry rules"),
        ("Inventory", "StatusChange", "Request a stock status change"),
        ("Inventory", "ApproveStatusChange", "Approve a stock status change"),
        ("Inventory", "Relocate", "Relocate stock"),
        ("Packaging", "Admin", "Administer packaging units"),
        ("Packaging", "Move", "Move packaging units"),
        ("Tasks", "Assign", "Assign warehouse tasks"),
        ("Transfers", "Dispatch", "Dispatch transfers"),
        ("Transfers", "Receive", "Receive transfers"),
        ("Transfers", "Reconcile", "Reconcile transfers"),
        ("SalesOrders", "CreditRelease", "Release a sales order from credit hold"),
        ("Report", "Schedule", "Schedule reports for authorized users"),
    ];

    /// <summary>Every code this seeder creates (module x operation, and the extra codes).</summary>
    public static IEnumerable<string> AllCodes() =>
        Modules.SelectMany(m => Operations.Select(o => $"{m.Code}.{o}")).Concat(Extra.Select(e => $"{e.Module}.{e.Operation}"));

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
        foreach (var extra in Extra)
        {
            var code = $"{extra.Module}.{extra.Operation}";
            if (await context.Permissions.IgnoreQueryFilters().AnyAsync(x => x.Code == code, cancellationToken))
                continue;
            context.Permissions.Add(new Permission(code, extra.Name, extra.Name + ".", true, extra.Module, extra.Operation));
        }
        await context.SaveChangesAsync(cancellationToken);
    }
}
