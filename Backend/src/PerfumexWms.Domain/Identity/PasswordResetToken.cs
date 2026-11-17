using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Identity;
public sealed class PasswordResetToken : BaseEntity
{
    private PasswordResetToken() { }
    public PasswordResetToken(Guid userId, string tokenHash, DateTime expiresAtUtc)
    {
        if(userId==Guid.Empty) throw new ArgumentException("User is required.",nameof(userId));
        if(string.IsNullOrWhiteSpace(tokenHash) || tokenHash.Length>128) throw new ArgumentException("Token digest is invalid.",nameof(tokenHash));
        if(expiresAtUtc.Kind!=DateTimeKind.Utc) throw new ArgumentException("Expiry must be UTC.",nameof(expiresAtUtc));
        UserId=userId; TokenHash=tokenHash; ExpiresAtUtc=expiresAtUtc;
    }
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public string TokenHash { get; private set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; private set; }
    public DateTime? UsedAtUtc { get; private set; }
    public bool IsUsable(DateTime utcNow) => UsedAtUtc is null && ExpiresAtUtc>utcNow;
    public void MarkUsed(DateTime utcNow)
    {
        if(utcNow.Kind!=DateTimeKind.Utc) throw new ArgumentException("Timestamp must be UTC.",nameof(utcNow));
        if(UsedAtUtc is not null) throw new InvalidOperationException("Token has already been used.");
        UsedAtUtc=utcNow;
    }
}
