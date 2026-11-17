using Microsoft.EntityFrameworkCore;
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
        user.SetPasswordHash(passwords.Hash(newPassword), DateTime.UtcNow);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
