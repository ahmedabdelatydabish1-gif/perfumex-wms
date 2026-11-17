namespace PerfumexWms.Infrastructure.Identity;
public sealed class MfaOptions
{
    public const string SectionName="Authentication:Mfa";
    public string EncryptionKey { get; set; }=string.Empty;
    public string Issuer { get; set; }="PERFUMEX WMS";
    public int TotpStepSeconds { get; set; }=30;
    public int AllowedClockSkewSteps { get; set; }=1;
}
