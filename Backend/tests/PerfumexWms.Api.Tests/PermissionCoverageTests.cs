using System.Reflection;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Application.Ai;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Seeding;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>
/// tasks20 T154: every permission an endpoint requires can be granted. A code no seeded permission covers (exactly or through
/// the operation equivalences of <see cref="CachedPermissionAuthorizer.MatchesPermission"/>) can only be reached by the admin roles.
/// </summary>
public class PermissionCoverageTests
{
    [Fact]
    public void Every_required_permission_is_covered_by_a_seeded_permission()
    {
        var seeded = PermissionCatalogSeeder.AllCodes().Concat(AiPermissions.All.Select(p => p.Code)).ToList();
        var required = typeof(BarcodesController).Assembly.GetTypes()
            .SelectMany(t => t.GetMethods().Cast<MemberInfo>().Append(t))
            .SelectMany(m => m.GetCustomAttributes<HasPermissionAttribute>())
            .Select(a => a.PermissionCode)
            .Distinct()
            .OrderBy(c => c)
            .ToList();

        var uncovered = required.Where(code => !seeded.Any(s => CachedPermissionAuthorizer.MatchesPermission(s, code))).ToList();

        Assert.True(uncovered.Count == 0, "No seeded permission grants: " + string.Join(", ", uncovered));
    }
}

/// <summary>tasks20 T125: releasing a credit hold is its own permission; confirming or editing orders does not include it.</summary>
public class CreditReleasePermissionTests
{
    [Fact]
    public void Credit_release_needs_its_own_permission()
    {
        var attribute = typeof(SalesOrdersController).GetMethod(nameof(SalesOrdersController.ReleaseCredit))!.GetCustomAttribute<HasPermissionAttribute>();
        Assert.Equal("SalesOrders.CreditRelease", attribute!.PermissionCode);
        foreach (var other in new[] { "SalesOrders.Approve", "SalesOrders.Edit", "SalesOrders.Create", "SalesOrders.Execute", "SalesOrders.View" })
            Assert.False(CachedPermissionAuthorizer.MatchesPermission(other, "SalesOrders.CreditRelease"), other);
        Assert.Contains("SalesOrders.CreditRelease", PermissionCatalogSeeder.AllCodes());
    }
}
