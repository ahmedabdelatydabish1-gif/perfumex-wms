using Microsoft.EntityFrameworkCore;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Identity;

public sealed class RefreshTokenService(AppDbContext db, TokenService tokens, UserSessionService sessions)
{
    public async Task<TokenPair?> IssueAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var created = await tokens.CreateAsync(userId, cancellationToken: cancellationToken);
        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        db.RefreshTokens.Add(created.Record);
        await sessions.RegisterSuccessfulLoginAsync(userId, created.Record.FamilyId, created.Record.ExpiresAtUtc, cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return created.Pair;
    }
    public async Task<TokenPair?> RotateAsync(string presented, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(presented))
            return null;
        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        var hash = TokenService.HashRefreshToken(presented);
        var current = await db.RefreshTokens.Include(x => x.User).SingleOrDefaultAsync(x => x.TokenHash == hash, cancellationToken);
        var now = DateTime.UtcNow;
        if (current is null)
        {
            await tx.CommitAsync(cancellationToken);
            return null;
        }
        if (!await sessions.IsSessionActiveAsync(current.UserId, current.FamilyId, cancellationToken))
        {
            await tx.CommitAsync(cancellationToken);
            return null;
        }
        if (current.RevokedAtUtc is not null)
        {
            var family = await db.RefreshTokens.Where(x => x.FamilyId == current.FamilyId && x.RevokedAtUtc == null).ToListAsync(cancellationToken);
            foreach (var token in family)
                token.Revoke(now);
            await sessions.RevokeSessionAsync(current.FamilyId, "refresh_token_reuse", cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
            return null;
        }
        if (!current.IsActive(now) || !current.User.IsActive)
        {
            current.Revoke(now);
            await db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
            return null;
        }
        var created = await tokens.CreateAsync(current.UserId, current.FamilyId, cancellationToken);
        current.Revoke(now, created.Record.TokenHash);
        db.RefreshTokens.Add(created.Record);
        try
        {
            await sessions.TouchSessionAsync(current.UserId, current.FamilyId, created.Record.ExpiresAtUtc, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
            return created.Pair;
        }
        catch (DbUpdateConcurrencyException) { await tx.RollbackAsync(cancellationToken); return null; }
    }
    public async Task<bool> RevokeAsync(string presented, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(presented))
            return false;
        var hash = TokenService.HashRefreshToken(presented);
        var record = await db.RefreshTokens.SingleOrDefaultAsync(x => x.TokenHash == hash, cancellationToken);
        if (record is null || record.RevokedAtUtc is not null)
            return false;
        record.Revoke(DateTime.UtcNow);
        await sessions.RevokeSessionAsync(record.FamilyId, "logout", cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
