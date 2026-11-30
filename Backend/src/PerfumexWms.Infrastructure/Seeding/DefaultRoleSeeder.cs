using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Seeding;

public sealed class DefaultRoleSeeder : IdempotentSeeder
{
    public override int Order => 20;
    private static readonly (string Code, string Name, string[] Modules)[] Roles = [
        ("SYSTEM_ADMIN","System Admin",["Auth","Settings","Platform","Company","Branch","Warehouse","User","Role","Permission","Audit","Item","Category","Brand","Supplier","Customer","Location","Barcode","Batch","Authenticity","Receiving","QC","Putaway","Inventory","Transfer","Decanting","SalesOrder","Picking","Packing","Shipping","Return","CycleCount","Recall","Report","Allocations","Dispatch","Exceptions","Inbound","Kitting","Packaging","Replenishment","Reservations","SalesOrders","Serial","Shipments","Tasks","Transfers","Waves","ProductCondition","GiftSet","Approval","Production","Document","Search","Integration","Labor","Safety","Workflow","Equipment","Notification"]),
        ("COMPANY_ADMIN","Company Admin",["Company","Branch","Warehouse","User","Role","Permission","Audit","Item","Category","Brand","Supplier","Customer","Location","Barcode","Batch","Authenticity","Receiving","QC","Putaway","Inventory","Transfer","Decanting","SalesOrder","Picking","Packing","Shipping","Return","CycleCount","Recall","Report","Allocations","Dispatch","Exceptions","Inbound","Kitting","Packaging","Replenishment","Reservations","SalesOrders","Serial","Shipments","Tasks","Transfers","Waves","ProductCondition","GiftSet","Approval","Production","Document","Search","Integration","Labor","Safety","Workflow","Equipment","Notification"]),
        ("WAREHOUSE_MANAGER","Warehouse Manager",["Warehouse","Location","User","Audit","Receiving","Inbound","QC","Putaway","Inventory","Transfer","Picking","Packing","Shipping","Return","CycleCount","Recall","Report","Allocations","Dispatch","Exceptions","Kitting","Packaging","Replenishment","Reservations","SalesOrders","Serial","Shipments","Tasks","Transfers","Waves","ProductCondition","GiftSet","Approval","Production","Document","Search","Labor","Safety","Workflow","Equipment"]),
        ("WAREHOUSE_SUPERVISOR","Warehouse Supervisor",["Warehouse","Location","Audit","Receiving","Inbound","QC","Putaway","Inventory","Transfer","Picking","Packing","Shipping","Return","CycleCount","Report","Allocations","Dispatch","Exceptions","Packaging","Tasks","Waves","Approval","Document","Search","Labor","Safety","Equipment"]),
        ("RECEIVING_OPERATOR","Receiving Operator",["Receiving","Inbound","Batch","Barcode","Document","Search"]),
        ("QC_INSPECTOR","QC Inspector",["QC","Batch","Authenticity","Document","Search"]),
        ("PUTAWAY_OPERATOR","Putaway Operator",["Putaway","Location","Inventory","Search"]),
        ("INVENTORY_CONTROLLER","Inventory Controller",["Inventory","Transfer","CycleCount","Recall","Batch","Approval","Production","Search"]),
        ("PICKER","Picker",["Picking","Inventory","Barcode","Search"]),
        ("PACKER","Packer",["Packing","Barcode","Search"]),
        ("SHIPPING_OPERATOR","Shipping Operator",["Shipping","Packing","Barcode","Shipments","Dispatch","Document","Search"]),
        ("SUPPLIER_COORDINATOR","Supplier Coordinator",["Supplier","Receiving","Inbound","Return","Document","Search"]),
        ("BRAND_MANAGER","Brand Manager",["Brand","Item","Supplier","Batch","Authenticity","Search"]),
        ("AUTHENTICITY_REVIEWER","Authenticity Reviewer",["Authenticity","Brand","Supplier","Batch","Search"]),
        ("DECANTING_OPERATOR","Decanting Operator",["Decanting","Inventory","Batch","Production","Search"]),
        ("SAFETY_OFFICER","Safety Officer",["Warehouse","Location","Inventory","Audit","Safety","Equipment","Search"]),
        ("AUDITOR","Auditor",["Audit","Report","Inventory","Receiving","Inbound","QC","Transfer","Return","Shipping","User","Role","Approval","Document","Safety","Search"])
    ];
    // tasks20 T154 (F73): v1 gave every built-in role except the admins View only, so no operator could do their job. These are the
    // working permissions per role. Approvals stay with supervisors and managers, never with the person who did the work (four eyes).
    // A code not in the catalog is skipped.
    private static readonly Dictionary<string, string[]> Work = new()
    {
        ["WAREHOUSE_MANAGER"] = ["Inbound.Create","Inbound.Edit","Inbound.GRN.Post","Inbound.Variances.Approve","Inbound.Returns.Approve","Inventory.Approve","Inventory.ApproveStatusChange",
            "Transfers.Approve","Transfers.Close","Transfers.Reconcile","Return.Approve","Decanting.Approve","Approval.Approve","SalesOrders.Confirm","SalesOrders.CreditRelease",
            "Recall.Edit","CycleCount.Edit","Tasks.Assign","Tasks.Manage","Waves.Create","Waves.Edit","Report.Schedule","Report.Edit","Exceptions.Resolve","Exceptions.Close","Location.Edit","Safety.Edit"],
        ["WAREHOUSE_SUPERVISOR"] = ["Inbound.Variances.Approve","Inventory.ApproveStatusChange","Inventory.Approve","Return.Approve","Approval.Approve","Tasks.Assign","Tasks.Manage",
            "Waves.Create","Waves.Edit","CycleCount.Edit","Exceptions.Resolve","Exceptions.Report","Dispatch.Create","Dispatch.Edit"],
        ["RECEIVING_OPERATOR"] = ["Inbound.Create","Inbound.Edit","Inbound.Receiving.Start","Inbound.Receiving.Execute","Inbound.Appointments.Schedule","Inbound.Appointments.Update",
            "Batch.Create","Serial.Create","Document.Edit","Exceptions.Report"],
        ["QC_INSPECTOR"] = ["Quality.Inspections.Create","Quality.Inspections.Execute","Quality.NCR.Create","Quality.Authenticity.Create","Quality.Authenticity.Manage","Document.Edit","Exceptions.Report"],
        ["PUTAWAY_OPERATOR"] = ["Putaway.Execute","Putaway.Generate","Tasks.Execute","Inventory.Relocate","Exceptions.Report"],
        ["INVENTORY_CONTROLLER"] = ["CycleCount.Edit","Inventory.Create","Inventory.StatusChange","Inventory.Relocate","Transfers.Create","Transfers.Dispatch","Transfers.Receive","Recall.Edit","Production.Edit"],
        ["PICKER"] = ["Picking.Edit","Tasks.Execute","Exceptions.Report"],
        ["PACKER"] = ["Packing.Edit","Kitting.Create","Exceptions.Report"],
        ["SHIPPING_OPERATOR"] = ["Shipments.Create","Shipments.Edit","Dispatch.Create","Dispatch.Edit","Document.Edit","Exceptions.Report"],
        ["SUPPLIER_COORDINATOR"] = ["Supplier.Edit","Inbound.Create","Inbound.Edit","Inbound.Appointments.Schedule","Inbound.Returns.Create","Document.Edit"],
        ["BRAND_MANAGER"] = ["Brand.Edit","Item.Edit","Item.Create","Batch.Edit"],
        ["AUTHENTICITY_REVIEWER"] = ["Quality.Authenticity.Manage","Quality.Authenticity.Approve"],
        ["DECANTING_OPERATOR"] = ["Decanting.Edit","Production.Edit","Exceptions.Report"],
        ["SAFETY_OFFICER"] = ["Safety.Edit","Equipment.Edit","Exceptions.Report"],
        ["AUDITOR"] = ["Report.View","Audit.View"],
    };

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        var available = await context.Permissions.AsNoTracking().Where(x => x.IsActive).Select(x => new { x.Id, x.Module, x.Operation }).ToListAsync(cancellationToken);
        foreach (var definition in Roles)
        {
            var role = await context.Roles.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Code == definition.Code, cancellationToken);
            if (role is null)
            {
                role = new Role(definition.Code, definition.Name, $"Built-in role: {definition.Name}.", true, true);
                role.MarkAsSeeded();
                context.Roles.Add(role);
                await context.SaveChangesAsync(cancellationToken);
            }
            else if (!role.IsSeeded)
                continue;
            if (!role.IsActive)
                continue;
            var grantAllOperations = definition.Code is "SYSTEM_ADMIN" or "COMPANY_ADMIN";
            foreach (var permission in available.Where(x => definition.Modules.Contains(x.Module, StringComparer.Ordinal) && (grantAllOperations || x.Operation == "View")))
            {
                var assigned = await context.RolePermissions.IgnoreQueryFilters().AnyAsync(x => x.RoleId == role.Id && x.PermissionId == permission.Id, cancellationToken);
                if (!assigned)
                    context.RolePermissions.Add(new RolePermission(role.Id, permission.Id));
            }
            if (Work.TryGetValue(definition.Code, out var codes))
            {
                var ids = await context.Permissions.AsNoTracking().Where(x => x.IsActive && codes.Contains(x.Code)).Select(x => x.Id).ToListAsync(cancellationToken);
                foreach (var id in ids)
                    if (!await context.RolePermissions.IgnoreQueryFilters().AnyAsync(x => x.RoleId == role.Id && x.PermissionId == id, cancellationToken))
                        context.RolePermissions.Add(new RolePermission(role.Id, id));
            }
            await context.SaveChangesAsync(cancellationToken);
        }
    }
}
