using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Domain.Companies;
namespace PerfumexWms.Infrastructure.Persistence;

public sealed class AuditTrailInterceptor(ICurrentUser current, IHttpContextAccessor http) : SaveChangesInterceptor
{
    /// <summary>
    /// The records whose every change is written to the audit trail. v1 audited only identity and organisation records;
    /// sales orders (credit hold and release, tasks20 T125), customers (credit limits), items (list prices), suppliers and ASNs
    /// were added on 29 Nov 2026. More business records follow with T152.
    /// </summary>
    private static readonly HashSet<string> AuditedTypes = new(StringComparer.Ordinal)
    {
        "User", "Company", "Branch", "Warehouse", "Role", "Permission", "UserRole", "RolePermission", "UserCompany", "UserBranch",
        "UserWarehouse", "UserDefaults", "UserMfa", "EntityDraft", "InputTemplate",
        "SalesOrder", "Customer", "Item", "Supplier", "Asn", "Batch",
    };

    private static bool Sensitive(string n) => new[] { "password", "token", "secret", "credential", "recoverycode", "signingkey", "privatekey", "apikey" }.Any(x => n.Contains(x, StringComparison.OrdinalIgnoreCase)); public override InterceptionResult<int> SavingChanges(DbContextEventData e, InterceptionResult<int> r)
    {
        Capture(e.Context);
        return r;
    }
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData e, InterceptionResult<int> r, CancellationToken ct = default)
    {
        Capture(e.Context);
        return ValueTask.FromResult(r);
    }
    private void Capture(DbContext? db)
    {
        if (db is null)
            return;
        if (db.ChangeTracker.Entries<AuditTrailEntry>().Any(x => x.State is EntityState.Modified or EntityState.Deleted) || db.ChangeTracker.Entries<LoginAuditEvent>().Any(x => x.State is EntityState.Modified or EntityState.Deleted))
            throw new InvalidOperationException("Audit records are append-only.");
        var h = http.HttpContext;
        var reason = h?.Request.Headers["X-Audit-Reason"].ToString();
        if (reason?.Length > 500)
            reason = reason[..500];
        var now = DateTime.UtcNow;
        foreach (var e in db.ChangeTracker.Entries().Where(e => e.Entity is BaseEntity && e.Entity is not LoginAuditEvent && e.Entity is not RefreshToken && e.Entity is not UserDevice && e.Entity is not UserSession && (e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)).ToArray())
        {
            var keys = e.Properties.Where(x => x.Metadata.IsPrimaryKey()).ToDictionary(x => x.Metadata.Name, x => x.CurrentValue);
            var record = string.Join(",", keys.OrderBy(x => x.Key).Select(x => $"{x.Key}={x.Value}"));
            var oldV = new Dictionary<string, object?>();
            var newV = new Dictionary<string, object?>();
            foreach (var p in e.Properties.Where(x => !x.Metadata.IsPrimaryKey() && x.Metadata.Name != nameof(BaseEntity.RowVersion)))
            {
                if (e.State == EntityState.Modified && !p.IsModified)
                    continue;
                oldV[p.Metadata.Name] = Sensitive(p.Metadata.Name) ? "[REDACTED]" : e.State == EntityState.Added ? null : p.OriginalValue;
                newV[p.Metadata.Name] = Sensitive(p.Metadata.Name) ? "[REDACTED]" : e.State == EntityState.Deleted ? null : p.CurrentValue;
            }
            if (oldV.Count == 0 && newV.Count == 0)
                continue;
            var type = e.Metadata.ClrType.Name;
            var module = type switch
            {
                "Company" => "Company",
                "Branch" => "Branch",
                "Warehouse" => "Warehouse",
                "Role" or "RolePermission" or "UserRole" => "Role",
                "Permission" => "Permission",
                "User" or "UserCompany" or "UserBranch" or "UserWarehouse" or "UserDefaults" or "UserDevice" or "UserSession" => "User",
                "UserMfa" => "Auth",
                _ => type
            };
            Guid? G(string n) => e.Properties.FirstOrDefault(x => x.Metadata.Name == n)?.CurrentValue is Guid g && g != Guid.Empty ? g : null;
            var op = e.State == EntityState.Added ? "Created" : e.State == EntityState.Deleted ? "Deleted" : "Updated";
            if (e.Entity is BaseEntity b && b.IsDeleted && e.State == EntityState.Modified)
                op = "Deleted";
            var actor = current.UserId;
            if (actor == "system" && e.Entity is UserSession us)
                actor = us.UserId.ToString("D");
            if (actor == "system" && e.Entity is UserDevice ud)
                actor = ud.UserId.ToString("D");
            if (actor == "system" && e.Entity is User targetUser)
                actor = targetUser.Id.ToString("D");
            if (AuditedTypes.Contains(type))
                db.Set<AuditTrailEntry>().Add(new(Guid.NewGuid(), now, actor, h?.User.FindFirst("sid")?.Value, h?.Connection.RemoteIpAddress?.ToString(), e.Metadata.GetTableName() ?? type, module, record, op, oldV.Count == 0 ? null : JsonSerializer.Serialize(oldV), newV.Count == 0 ? null : JsonSerializer.Serialize(newV), reason, G("CompanyId") ?? G("DefaultCompanyId") ?? (e.Entity is Company ? G("Id") : null) ?? (current.CompanyIds.Count == 1 ? current.CompanyIds.First() : null), G("BranchId") ?? G("DefaultBranchId") ?? (e.Entity is Branch ? G("Id") : null), G("WarehouseId") ?? (e.Entity is PerfumexWms.Domain.Warehouses.Warehouse ? G("Id") : null) ?? G("DefaultWarehouseId")));
        }
    }
}
