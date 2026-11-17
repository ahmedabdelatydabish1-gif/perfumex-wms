using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Identity;

public enum PasswordLoginResult { Authenticated, InvalidCredentials, LockedOut }

/// <summary>Verifies local credentials and persists failed-attempt lockout state.</summary>
public sealed class PasswordLoginService(AppDbContext db, PasswordSecurityService passwords, IOptions<PasswordSecurityOptions> options,UserSessionService sessions)
{
    public async Task<Guid?> FindAuthenticatedUserIdAsync(string userNameOrEmail, string password, CancellationToken cancellationToken = default)
    {
        var result = await VerifyAsync(userNameOrEmail, password, cancellationToken);
        if (result != PasswordLoginResult.Authenticated) return null;
        return await db.Users.IgnoreQueryFilters().Where(x => x.IsActive && (x.UserName == userNameOrEmail || x.Email == userNameOrEmail))
            .Select(x => (Guid?)x.Id).SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<PasswordLoginResult> VerifyAsync(string userNameOrEmail, string password, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(userNameOrEmail) || password is null) { await sessions.RecordFailedLoginAsync(null,userNameOrEmail,"invalid_credentials",cancellationToken); return PasswordLoginResult.InvalidCredentials; }
        var user = await db.Users.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.UserName == userNameOrEmail || x.Email == userNameOrEmail, cancellationToken);
        if (user is null || !user.IsActive || user.PasswordHash is null) { await sessions.RecordFailedLoginAsync(user?.Id,userNameOrEmail,"invalid_credentials",cancellationToken); return PasswordLoginResult.InvalidCredentials; }
        var now = DateTime.UtcNow;
        if (user.IsLockedOut(now)) { await sessions.RecordFailedLoginAsync(user.Id,userNameOrEmail,"locked_out",cancellationToken); return PasswordLoginResult.LockedOut; }
        if (!passwords.Verify(user.PasswordHash, password))
        {
            var policy = options.Value;
            user.RecordFailedLogin(now, policy.MaxFailedAttempts, policy.LockoutDuration);
            await db.SaveChangesAsync(cancellationToken);
            await sessions.RecordFailedLoginAsync(user.Id,userNameOrEmail,"invalid_credentials",cancellationToken);
            return user.IsLockedOut(now) ? PasswordLoginResult.LockedOut : PasswordLoginResult.InvalidCredentials;
        }
        user.RecordSuccessfulLogin();
        await db.SaveChangesAsync(cancellationToken);
        return PasswordLoginResult.Authenticated;
    }
}
