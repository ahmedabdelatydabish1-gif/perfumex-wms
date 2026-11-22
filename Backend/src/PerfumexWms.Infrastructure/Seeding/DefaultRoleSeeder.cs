using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Seeding;
public sealed class DefaultRoleSeeder : IdempotentSeeder
{
    public override int Order => 20;
    private static readonly (string Code,string Name,string[] Modules)[] Roles = [
        ("SYSTEM_ADMIN","System Admin",["Auth","Settings","Platform","Company","Branch","Warehouse","User","Role","Permission","Audit","Item","Category","Brand","Supplier","Customer","Location","Barcode","Batch","Authenticity","Receiving","QC","Putaway","Inventory","Transfer","Decanting","SalesOrder","Picking","Packing","Shipping","Return","CycleCount","Recall","Report","Allocations","Dispatch","Exceptions","Inbound","Kitting","Packaging","Replenishment","Reservations","SalesOrders","Serial","Shipments","Tasks","Transfers","Waves","ProductCondition","GiftSet"]),
        ("COMPANY_ADMIN","Company Admin",["Company","Branch","Warehouse","User","Role","Permission","Audit","Item","Category","Brand","Supplier","Customer","Location","Barcode","Batch","Authenticity","Receiving","QC","Putaway","Inventory","Transfer","Decanting","SalesOrder","Picking","Packing","Shipping","Return","CycleCount","Recall","Report","Allocations","Dispatch","Exceptions","Inbound","Kitting","Packaging","Replenishment","Reservations","SalesOrders","Serial","Shipments","Tasks","Transfers","Waves","ProductCondition","GiftSet"]),
        ("WAREHOUSE_MANAGER","Warehouse Manager",["Warehouse","Location","User","Audit","Receiving","Inbound","QC","Putaway","Inventory","Transfer","Picking","Packing","Shipping","Return","CycleCount","Recall","Report","Allocations","Dispatch","Exceptions","Kitting","Packaging","Replenishment","Reservations","SalesOrders","Serial","Shipments","Tasks","Transfers","Waves","ProductCondition","GiftSet"]),
        ("WAREHOUSE_SUPERVISOR","Warehouse Supervisor",["Warehouse","Location","Audit","Receiving","Inbound","QC","Putaway","Inventory","Transfer","Picking","Packing","Shipping","Return","CycleCount","Report","Allocations","Dispatch","Exceptions","Packaging","Tasks","Waves"]),
        ("RECEIVING_OPERATOR","Receiving Operator",["Receiving","Inbound","Batch","Barcode"]),
        ("QC_INSPECTOR","QC Inspector",["QC","Batch","Authenticity"]),
        ("PUTAWAY_OPERATOR","Putaway Operator",["Putaway","Location","Inventory"]),
        ("INVENTORY_CONTROLLER","Inventory Controller",["Inventory","Transfer","CycleCount","Recall","Batch"]),
        ("PICKER","Picker",["Picking","Inventory","Barcode"]),
        ("PACKER","Packer",["Packing","Barcode"]),
        ("SHIPPING_OPERATOR","Shipping Operator",["Shipping","Packing","Barcode","Shipments","Dispatch"]),
        ("SUPPLIER_COORDINATOR","Supplier Coordinator",["Supplier","Receiving","Inbound","Return"]),
        ("BRAND_MANAGER","Brand Manager",["Brand","Item","Supplier","Batch","Authenticity"]),
        ("AUTHENTICITY_REVIEWER","Authenticity Reviewer",["Authenticity","Brand","Supplier","Batch"]),
        ("DECANTING_OPERATOR","Decanting Operator",["Decanting","Inventory","Batch"]),
        ("SAFETY_OFFICER","Safety Officer",["Warehouse","Location","Inventory","Audit"]),
        ("AUDITOR","Auditor",["Audit","Report","Inventory","Receiving","Inbound","QC","Transfer","Return","Shipping","User","Role"])
    ];
    public override async Task SeedAsync(AppDbContext context,CancellationToken cancellationToken)
    {
        var available=await context.Permissions.AsNoTracking().Where(x=>x.IsActive).Select(x=>new{x.Id,x.Module,x.Operation}).ToListAsync(cancellationToken);
        foreach(var definition in Roles)
        {
            var role=await context.Roles.IgnoreQueryFilters().SingleOrDefaultAsync(x=>x.Code==definition.Code,cancellationToken);
            if(role is null){role=new Role(definition.Code,definition.Name,$"Built-in role: {definition.Name}.",true,true);role.MarkAsSeeded();context.Roles.Add(role);await context.SaveChangesAsync(cancellationToken);}
            else if(!role.IsSeeded)continue;
            if(!role.IsActive)continue;
            var grantAllOperations=definition.Code is "SYSTEM_ADMIN" or "COMPANY_ADMIN";
            foreach(var permission in available.Where(x=>definition.Modules.Contains(x.Module,StringComparer.Ordinal)&&(grantAllOperations||x.Operation=="View")))
            {
                var assigned=await context.RolePermissions.IgnoreQueryFilters().AnyAsync(x=>x.RoleId==role.Id&&x.PermissionId==permission.Id,cancellationToken);
                if(!assigned)context.RolePermissions.Add(new RolePermission(role.Id,permission.Id));
            }
            await context.SaveChangesAsync(cancellationToken);
        }
    }
}
