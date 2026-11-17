using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Identity;
/// <summary>Issues one-time reset credentials. The caller must deliver the returned token over a trusted channel.</summary>
public sealed class PasswordResetService(AppDbContext db, PasswordSecurityService passwords, IOptions<PasswordSecurityOptions> options)
{
    public async Task<string> IssueAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user=await db.Users.SingleOrDefaultAsync(x=>x.Id==userId && x.IsActive,cancellationToken)
            ?? throw new KeyNotFoundException("Active user was not found.");
        var raw=Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+','-').Replace('/','_');
        var digest=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
        var now=DateTime.UtcNow; var lifetime=options.Value.ResetTokenLifetime;
        if(lifetime<=TimeSpan.Zero || lifetime>TimeSpan.FromHours(24)) throw new InvalidOperationException("Reset-token lifetime must be greater than zero and no more than 24 hours.");
        db.PasswordResetTokens.Add(new PasswordResetToken(user.Id,digest,now.Add(lifetime)));
        await db.SaveChangesAsync(cancellationToken);
        return raw;
    }
    public async Task<bool> ResetAsync(string token, string newPassword, CancellationToken cancellationToken = default)
    {
        if(string.IsNullOrWhiteSpace(token)) return false;
        var errors=passwords.Validate(newPassword);
        if(errors.Count>0) throw new ArgumentException(string.Join(" ",errors),nameof(newPassword));
        var digest=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
        var reset=await db.PasswordResetTokens.Include(x=>x.User).SingleOrDefaultAsync(x=>x.TokenHash==digest,cancellationToken);
        var now=DateTime.UtcNow;
        if(reset is null || !reset.IsUsable(now) || !reset.User.IsActive) return false;
        reset.MarkUsed(now);
        reset.User.SetPasswordHash(passwords.Hash(newPassword),now);
        var outstanding=await db.PasswordResetTokens.Where(x=>x.UserId==reset.UserId && x.Id!=reset.Id && x.UsedAtUtc==null).ToListAsync(cancellationToken);
        foreach(var other in outstanding) if(other.IsUsable(now)) other.MarkUsed(now);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
