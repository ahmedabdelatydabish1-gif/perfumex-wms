using PerfumexWms.Application.Lookups;

namespace PerfumexWms.Application.QuickCreate;

/// <summary>Minimal fields to create a warehouse from a form. Branch defaults to the caller's default branch.</summary>
public sealed record QuickCreateWarehouseRequest(string? Code, string? Name, Guid? BranchId, string? Type);

/// <summary>Result of the duplicate pre-check: which field clashes and with which existing record.</summary>
public sealed record DuplicateCheckResult(bool Exists, string? Field, Guid? ExistingId);

/// <summary>The quick-create contract every entity implements: a duplicate pre-check, then a create that returns the lookup item.</summary>
public interface IQuickCreator<TRequest>
    where TRequest : class
{
    Task<DuplicateCheckResult> CheckDuplicateAsync(string? code, string? name, CancellationToken cancellationToken = default);

    Task<LookupItem> CreateAsync(TRequest request, CancellationToken cancellationToken = default);
}
