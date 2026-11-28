using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Organization;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Identity;

/// <summary>Changes a user's password after verifying the existing credential.</summary>
public sealed class PasswordChangeService(AppDbContext db, PasswordSecurityService passwords)
{
    public async Task<bool> ChangeAsync(Guid userId, string currentPassword, string newPassword, CancellationToken cancellationToken = default)
    {
        var errors = passwords.Validate(newPassword);
        if (errors.Count > 0) throw new ArgumentException(string.Join(" ", errors), nameof(newPassword));
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId && x.IsActive, cancellationToken);
        if (user is null || user.PasswordHash is null || !passwords.Verify(user.PasswordHash, currentPassword)) return false;
        user.ChangePassword(passwords.Hash(newPassword), DateTime.UtcNow);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    /// <summary>True when the user must set a new password before getting a session.</summary>
    public Task<bool> IsRequiredAsync(Guid userId, CancellationToken cancellationToken = default) =>
        db.Users.IgnoreQueryFilters().Where(x => x.Id == userId && !x.IsDeleted).Select(x => x.MustChangePassword).SingleOrDefaultAsync(cancellationToken);

    /// <summary>
    /// Sets the new password of a user who must change it (first sign-in of the seeded admin). The caller already proved the
    /// current password at login and holds the short-lived password-change token, so only the new password is asked for.
    /// </summary>
    public async Task ChangeRequiredAsync(Guid userId, string? newPassword, CancellationToken cancellationToken = default)
    {
        // The challenge token carries no company scope, so the tenant query filters are skipped; the user is found by id only.
        var user = await db.Users.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == userId && x.IsActive && !x.IsDeleted, cancellationToken)
            ?? throw new AppException("user_not_found", MessageKeys.NotFound, 404);
        if (!user.MustChangePassword) throw new AppException("password_change_not_required", MessageKeys.PasswordChangeNotRequired, 409);
        if (string.IsNullOrEmpty(newPassword)) throw OrganizationRules.Invalid("newPassword", MessageKeys.Required);
        if (passwords.Validate(newPassword).Count > 0) throw OrganizationRules.Invalid("newPassword", MessageKeys.PasswordPolicy);
        if (passwords.Verify(user.PasswordHash, newPassword)) throw OrganizationRules.Invalid("newPassword", MessageKeys.PasswordReused);
        user.ChangePassword(passwords.Hash(newPassword), DateTime.UtcNow);
        await db.SaveChangesAsync(cancellationToken);
    }
}
