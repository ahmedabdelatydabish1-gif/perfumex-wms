using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>
/// tasks20 T045, T046, T052: the nine AI permission codes and their grants to the built-in roles, the read-only AI_SERVICE role,
/// the svc-ai service account, and the default authority level of each action type (docs/AI_HOOKUP.md). Idempotent.
/// </summary>
public sealed class AiSeeder(PasswordSecurityService passwords, IOptions<AiFeaturesOptions> options, ILogger<AiSeeder> logger) : IdempotentSeeder
{
    public override int Order => 220;

    public const string ServiceRoleCode = "AI_SERVICE";
    public const string ServiceAccountUserName = "svc-ai";

    /// <summary>Modules the service account never reads, even with View: identities, security, settings and integrations.</summary>
    private static readonly HashSet<string> ServiceAccountExcludedModules = new(StringComparer.Ordinal)
    {
        "Auth", "Settings", "Platform", "User", "Role", "Permission", "Audit", "Integration",
    };

    /// <summary>
    /// The AI codes a person can hold: all nine except the two that belong to the service account. Admin roles pass every check
    /// by role, but they also need these as role rows: creating a user or editing a role allows granting only the codes the
    /// caller's own roles hold, so without them an admin could not give a PICKER (which holds Ai.Assistant.Use) to anyone.
    /// The service-only codes stay off, so no admin can hand the AI_SERVICE role to a person.
    /// </summary>
    public static readonly string[] HumanCodes = AiPermissions.All.Select(p => p.Code)
        .Where(code => code is not AiPermissions.CardsCreate and not AiPermissions.VisionEventsWrite).ToArray();

    /// <summary>AI rights of the built-in roles. Ai.Policy.Manage stays with the admins.</summary>
    private static readonly (string Role, string[] Codes)[] RoleGrants =
    [
        ("SYSTEM_ADMIN", HumanCodes),
        ("COMPANY_ADMIN", HumanCodes),
        ("WAREHOUSE_MANAGER", [AiPermissions.AssistantUse, AiPermissions.CardsView, AiPermissions.CardsDecide, AiPermissions.ExtractRun, AiPermissions.PlansRun, AiPermissions.VisionEventsView]),
        ("WAREHOUSE_SUPERVISOR", [AiPermissions.AssistantUse, AiPermissions.CardsView, AiPermissions.CardsDecide, AiPermissions.ExtractRun, AiPermissions.PlansRun, AiPermissions.VisionEventsView]),
        ("INVENTORY_CONTROLLER", [AiPermissions.AssistantUse, AiPermissions.CardsView, AiPermissions.CardsDecide]),
        ("RECEIVING_OPERATOR", [AiPermissions.AssistantUse, AiPermissions.ExtractRun]),
        ("SUPPLIER_COORDINATOR", [AiPermissions.AssistantUse, AiPermissions.ExtractRun]),
        ("SHIPPING_OPERATOR", [AiPermissions.AssistantUse, AiPermissions.VisionEventsView]),
        ("PUTAWAY_OPERATOR", [AiPermissions.AssistantUse]),
        ("PICKER", [AiPermissions.AssistantUse]),
        ("PACKER", [AiPermissions.AssistantUse, AiPermissions.VisionEventsView]),
        ("QC_INSPECTOR", [AiPermissions.AssistantUse]),
        ("SAFETY_OFFICER", [AiPermissions.CardsView, AiPermissions.VisionEventsView]),
        ("AUDITOR", [AiPermissions.CardsView, AiPermissions.VisionEventsView]),
    ];

    /// <summary>Default level per action type (docs/AI_HOOKUP.md). HumanOnly rows are locked.</summary>
    public static readonly (string ActionType, string Level)[] DefaultPolicy =
    [
        ("notify.send", AiAuthorityLevels.Auto),
        ("offer.draft", AiAuthorityLevels.Confirm),
        ("count.request", AiAuthorityLevels.Confirm),
        ("replenish.move", AiAuthorityLevels.Approve),
        ("order.hold", AiAuthorityLevels.Approve),
        ("quality.release", AiAuthorityLevels.HumanOnly),
        ("dg.classify", AiAuthorityLevels.HumanOnly),
        ("authenticity.judge", AiAuthorityLevels.HumanOnly),
        ("stock.adjust", AiAuthorityLevels.HumanOnly),
        ("recall.initiate", AiAuthorityLevels.HumanOnly),
        ("truck.release", AiAuthorityLevels.HumanOnly),
    ];

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        var ct = cancellationToken;

        // 1. The nine permission codes. Module is everything before the last dot (Ai.Cards, Vision.Events).
        foreach (var (code, name) in AiPermissions.All)
        {
            if (!await context.Permissions.IgnoreQueryFilters().AnyAsync(x => x.Code == code, ct))
                context.Permissions.Add(new Permission(code, name, $"{name}.", true, AiPermissions.ModuleOf(code), AiPermissions.OperationOf(code)));
        }
        await context.SaveChangesAsync(ct);
        var permissionIds = await context.Permissions.IgnoreQueryFilters().AsNoTracking().Where(x => x.IsActive && !x.IsDeleted)
            .ToDictionaryAsync(x => x.Code, x => x.Id, ct);

        // 2. Grants to the built-in roles (only roles the seeder owns: an admin may have edited the others).
        foreach (var (roleCode, codes) in RoleGrants)
        {
            var role = await context.Roles.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Code == roleCode && !x.IsDeleted, ct);
            if (role is null || !role.IsSeeded || !role.IsActive) continue;
            await GrantAsync(context, role.Id, codes.Select(code => permissionIds[code]), ct);
        }

        // 3. The service role: read-only (View) on the business modules, plus creating cards and writing vision events.
        var serviceRole = await context.Roles.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Code == ServiceRoleCode, ct);
        if (serviceRole is null)
        {
            serviceRole = new Role(ServiceRoleCode, "AI service account", "Built-in role of the svc-ai account: read-only, plus creating AI cards and writing vision events.", true, true);
            serviceRole.MarkAsSeeded();
            context.Roles.Add(serviceRole);
            await context.SaveChangesAsync(ct);
        }
        var readOnly = await context.Permissions.IgnoreQueryFilters().AsNoTracking()
            .Where(x => x.IsActive && !x.IsDeleted && x.Operation == "View")
            .Select(x => new { x.Id, x.Module })
            .ToListAsync(ct);
        var serviceGrants = readOnly.Where(x => !ServiceAccountExcludedModules.Contains(x.Module)).Select(x => x.Id)
            .Concat([permissionIds[AiPermissions.CardsCreate], permissionIds[AiPermissions.VisionEventsWrite]]);
        await GrantAsync(context, serviceRole.Id, serviceGrants, ct);

        // 4. The svc-ai account. Not IsSystemContext: it passes the same permission and data-scope checks as a person.
        var account = await context.Users.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.UserName == ServiceAccountUserName, ct);
        if (account is null)
        {
            account = new User(ServiceAccountUserName, "svc-ai@perfumex.local", "AI service account", isActive: true);
            context.Users.Add(account);
        }
        var secret = options.Value.ServiceAccountSecret;
        if (string.IsNullOrEmpty(account.PasswordHash) && !string.IsNullOrWhiteSpace(secret))
        {
            if (passwords.Validate(secret).Count > 0)
                throw new InvalidOperationException("AiFeatures:ServiceAccountSecret does not meet the password policy (12+ characters, upper, lower, digit, symbol).");
            account.SetPasswordHash(passwords.Hash(secret), DateTime.UtcNow);
        }
        else if (string.IsNullOrEmpty(account.PasswordHash))
        {
            logger.LogInformation("AiFeatures:ServiceAccountSecret is not set: svc-ai exists but cannot sign in.");
        }
        await context.SaveChangesAsync(ct);

        if (!await context.UserRoles.IgnoreQueryFilters().AnyAsync(x => x.UserId == account.Id && x.RoleId == serviceRole.Id && !x.IsDeleted, ct))
            context.UserRoles.Add(new UserRole(account.Id, serviceRole.Id));

        // Data scope: every company, branch and warehouse, so background jobs see what the people they serve see.
        var warehouses = await context.Warehouses.IgnoreQueryFilters().AsNoTracking().Where(x => !x.IsDeleted)
            .Select(x => new { x.Id, x.CompanyId, x.BranchId }).ToListAsync(ct);
        var companyIds = await context.Companies.IgnoreQueryFilters().AsNoTracking().Where(x => !x.IsDeleted).Select(x => x.Id).ToListAsync(ct);
        foreach (var companyId in companyIds)
        {
            if (!await context.UserCompanies.IgnoreQueryFilters().AnyAsync(x => x.UserId == account.Id && x.CompanyId == companyId && !x.IsDeleted, ct))
                context.UserCompanies.Add(new UserCompany(account.Id, companyId));
        }
        foreach (var branch in warehouses.Select(x => new { x.CompanyId, x.BranchId }).Distinct())
        {
            if (!await context.UserBranches.IgnoreQueryFilters().AnyAsync(x => x.UserId == account.Id && x.BranchId == branch.BranchId && !x.IsDeleted, ct))
                context.UserBranches.Add(new UserBranch(account.Id, branch.CompanyId, branch.BranchId));
        }
        foreach (var warehouse in warehouses)
        {
            if (!await context.UserWarehouses.IgnoreQueryFilters().AnyAsync(x => x.UserId == account.Id && x.WarehouseId == warehouse.Id && !x.IsDeleted, ct))
                context.UserWarehouses.Add(new UserWarehouse(account.Id, warehouse.CompanyId, warehouse.Id));
        }
        await context.SaveChangesAsync(ct);

        // 5. Default authority levels. An existing row keeps the level management set.
        foreach (var (actionType, level) in DefaultPolicy)
        {
            if (!await context.AiPolicies.IgnoreQueryFilters().AnyAsync(x => x.ActionType == actionType, ct))
                context.AiPolicies.Add(new AiPolicy(actionType, level, isLocked: level == AiAuthorityLevels.HumanOnly));
        }
        await context.SaveChangesAsync(ct);
    }

    private static async Task GrantAsync(AppDbContext context, Guid roleId, IEnumerable<Guid> permissionIds, CancellationToken ct)
    {
        var existing = await context.RolePermissions.IgnoreQueryFilters().Where(x => x.RoleId == roleId).Select(x => x.PermissionId).ToListAsync(ct);
        foreach (var permissionId in permissionIds.Distinct().Except(existing))
            context.RolePermissions.Add(new RolePermission(roleId, permissionId));
        await context.SaveChangesAsync(ct);
    }
}
