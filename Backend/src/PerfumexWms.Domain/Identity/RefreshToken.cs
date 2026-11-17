using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Identity;
public sealed class RefreshToken : BaseEntity
{
    private RefreshToken() { }
    public RefreshToken(Guid userId, Guid familyId, string tokenHash, DateTime expiresAtUtc)
    {
        if(userId==Guid.Empty || familyId==Guid.Empty) throw new ArgumentException("User and family are required.");
        if(string.IsNullOrWhiteSpace(tokenHash) || tokenHash.Length!=64) throw new ArgumentException("Token hash must be SHA-256 hex.",nameof(tokenHash));
        if(expiresAtUtc.Kind!=DateTimeKind.Utc) throw new ArgumentException("Expiry must be UTC.",nameof(expiresAtUtc));
        UserId=userId; FamilyId=familyId; TokenHash=tokenHash; ExpiresAtUtc=expiresAtUtc;
    }
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public Guid FamilyId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; private set; }
    public DateTime? RevokedAtUtc { get; private set; }
    public string? ReplacedByTokenHash { get; private set; }
    public bool IsActive(DateTime utcNow) => RevokedAtUtc is null && ExpiresAtUtc>utcNow;
    public void Revoke(DateTime utcNow, string? replacedByTokenHash = null)
    {
        if(utcNow.Kind!=DateTimeKind.Utc) throw new ArgumentException("Timestamp must be UTC.",nameof(utcNow));
        if(RevokedAtUtc is not null) return;
        RevokedAtUtc=utcNow; ReplacedByTokenHash=replacedByTokenHash;
    }
}
