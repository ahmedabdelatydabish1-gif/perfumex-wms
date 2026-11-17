using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Defaults;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Defaults;

public sealed class MyDefaultsService(AppDbContext db, ICurrentUser currentUser, IOptions<MyDefaultsOptions> options) : IMyDefaultsService
{
    public async Task<MyDefaultsResponse> GetAsync(CancellationToken cancellationToken = default)
    {
        SavedDefaults? saved = null;
        if (Guid.TryParse(currentUser.UserId, out var userId))
        {
            saved = await db.UserDefaults.AsNoTracking()
                .Where(d => d.UserId == userId)
                .Select(d => new SavedDefaults(d.DefaultCompanyId, d.DefaultBranchId, d.DefaultWarehouseId, d.Language))
                .FirstOrDefaultAsync(cancellationToken);
        }

        // A saved default is used only while it is still inside the caller's scope. Otherwise a single assigned company is used.
        var companyId = InScope(saved?.CompanyId, currentUser.CompanyIds)
            ?? (currentUser.CompanyIds.Count == 1 ? currentUser.CompanyIds.Single() : (Guid?)null);

        Guid? branchId = null;
        var savedBranch = InScope(saved?.BranchId, currentUser.BranchIds);
        if (companyId is { } cid && savedBranch is { } bid && currentUser.CompanyBranchScopes.Contains((cid, bid)))
        {
            branchId = bid;
        }

        Guid? warehouseId = null;
        var savedWarehouse = InScope(saved?.WarehouseId, currentUser.WarehouseIds);
        if (companyId is { } wcid && savedWarehouse is { } wid && currentUser.CompanyWarehouseScopes.Contains((wcid, wid)))
        {
            warehouseId = wid;
        }

        string? currencyCode = null;
        if (companyId is { } currencyCompanyId)
        {
            currencyCode = await db.Companies.AsNoTracking()
                .Where(c => c.Id == currencyCompanyId)
                .Select(c => c.BaseCurrencyCode)
                .FirstOrDefaultAsync(cancellationToken);
        }

        var settings = options.Value;
        return new MyDefaultsResponse(
            companyId,
            branchId,
            warehouseId,
            currencyCode,
            saved?.Language ?? "en",
            settings.TimeZoneId,
            settings.ShiftCode);
    }

    private static Guid? InScope(Guid? id, IReadOnlyCollection<Guid> allowed) =>
        id is { } value && allowed.Contains(value) ? value : null;

    private sealed record SavedDefaults(Guid? CompanyId, Guid? BranchId, Guid? WarehouseId, string Language);
}
