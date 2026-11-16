namespace PerfumexWms.Application.Abstractions;

/// <summary>The user performing the current operation, used for the audit trail.</summary>
public interface ICurrentUser
{
    string UserId { get; }
}
