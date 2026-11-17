namespace PerfumexWms.Infrastructure.Identity;
public sealed record MfaEnrollment(string Secret,string OtpauthUri,IReadOnlyList<string> RecoveryCodes);
