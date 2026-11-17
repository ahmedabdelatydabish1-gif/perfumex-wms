using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Warehouses;

public interface IRestrictedLocationService
{
    Task<LocationAccessCheckResult> ValidateAccessAsync(CheckLocationAccessRequest request, CancellationToken ct = default);
}

public sealed class RestrictedLocationService(AppDbContext db) : IRestrictedLocationService
{
    public async Task<LocationAccessCheckResult> ValidateAccessAsync(CheckLocationAccessRequest request, CancellationToken ct = default)
    {
        var restriction = await db.RestrictedLocations.FirstOrDefaultAsync(r => r.LocationId == request.LocationId && r.IsActive, ct);
        if (restriction == null)
        {
            // Unrestricted location
            await LogAuditAsync(request.LocationId, request.UserId, request.Operation, true, "Unrestricted access", ct);
            return new LocationAccessCheckResult(true, null);
        }

        // Check user ID match
        var allowedUsers = (restriction.AllowedUsers ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (allowedUsers.Contains(request.UserId, StringComparer.OrdinalIgnoreCase))
        {
            await LogAuditAsync(request.LocationId, request.UserId, request.Operation, true, "User explicitly permitted", ct);
            return new LocationAccessCheckResult(true, null);
        }

        // Check roles match
        var allowedRoles = (restriction.AllowedRoles ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var hasRole = request.UserRoles.Any(r => allowedRoles.Contains(r, StringComparer.OrdinalIgnoreCase));

        if (hasRole)
        {
            await LogAuditAsync(request.LocationId, request.UserId, request.Operation, true, "Role permitted", ct);
            return new LocationAccessCheckResult(true, null);
        }

        var reason = $"Access denied. Security Level: {restriction.SecurityLevel}. Requires authorized role or supervisor approval.";
        await LogAuditAsync(request.LocationId, request.UserId, request.Operation, false, reason, ct);
        return new LocationAccessCheckResult(false, reason);
    }

    private async Task LogAuditAsync(Guid locId, string userId, string op, bool allowed, string reason, CancellationToken ct)
    {
        var log = new LocationAccessLog(locId, userId, op, allowed, reason);
        db.LocationAccessLogs.Add(log);
        await db.SaveChangesAsync(ct);
    }
}
