using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Identity;
public sealed class UserMfa : BaseEntity
{
    private UserMfa() { }
    public UserMfa(Guid userId)
    {
        if(userId==Guid.Empty) throw new ArgumentException("User is required.",nameof(userId));
        UserId=userId;
    }
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public string? EncryptedTotpSecret { get; private set; }
    public bool IsEnabled { get; private set; }
    public DateTime? EnabledAtUtc { get; private set; }
    public long? LastAcceptedTotpStep { get; private set; }
    public string RecoveryCodeHashesJson { get; private set; } = "[]";
    public void SetPendingSecret(string encryptedSecret)
    {
        if(IsEnabled) throw new InvalidOperationException("MFA is already enabled.");
        if(string.IsNullOrWhiteSpace(encryptedSecret)) throw new ArgumentException("Encrypted secret is required.",nameof(encryptedSecret));
        EncryptedTotpSecret=encryptedSecret;
    }
    public void Enable(DateTime utcNow,IEnumerable<string> recoveryCodeHashes)
    {
        if(utcNow.Kind!=DateTimeKind.Utc) throw new ArgumentException("Timestamp must be UTC.",nameof(utcNow));
        if(string.IsNullOrWhiteSpace(EncryptedTotpSecret)) throw new InvalidOperationException("Start MFA enrollment first.");
        IsEnabled=true;EnabledAtUtc=utcNow;RecoveryCodeHashesJson=System.Text.Json.JsonSerializer.Serialize(recoveryCodeHashes.ToArray());
    }
    public void RecordTotpStep(long step)
    {
        if(LastAcceptedTotpStep is { } previous && step<=previous) throw new InvalidOperationException("TOTP code has already been used.");
        LastAcceptedTotpStep=step;
    }
    public bool ConsumeRecoveryCodeHash(string hash)
    {
        var hashes=System.Text.Json.JsonSerializer.Deserialize<List<string>>(RecoveryCodeHashesJson)??new List<string>();
        var index=hashes.FindIndex(x=>string.Equals(x,hash,StringComparison.Ordinal));
        if(index<0)return false;hashes.RemoveAt(index);RecoveryCodeHashesJson=System.Text.Json.JsonSerializer.Serialize(hashes);return true;
    }
    public void Disable()
    {
        IsEnabled=false;EncryptedTotpSecret=null;EnabledAtUtc=null;LastAcceptedTotpStep=null;RecoveryCodeHashesJson="[]";
    }
}
