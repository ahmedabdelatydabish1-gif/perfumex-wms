namespace PerfumexWms.Application.Quality;

/// <summary>Certificate vs specification (tasks20 T191) and the supplier damage claim draft (T192).</summary>
public interface IQualityInsightsService
{
    Task<IReadOnlyList<ItemSpecificationDto>> ListSpecificationAsync(Guid itemId, CancellationToken ct = default);
    Task<ItemSpecificationDto> AddSpecificationAsync(Guid itemId, AddSpecificationRequest request, CancellationToken ct = default);
    /// <summary>Compares the values read from a certificate of analysis with the item's specification and highlights every difference.</summary>
    Task<CoaComparisonDto> CompareCertificateAsync(Guid itemId, CompareCertificateRequest request, CancellationToken ct = default);
    /// <summary>Drafts a damage description and a supplier claim from the GRN's damaged variances. A person edits and sends it.</summary>
    Task<SupplierClaimDraftDto> DraftDamageClaimAsync(Guid grnId, CancellationToken ct = default);
}

public sealed record AddSpecificationRequest(string Parameter, decimal? Min, decimal? Max, string? Unit, string? TextValue);
public sealed record ItemSpecificationDto(Guid Id, Guid ItemId, string Parameter, decimal? Min, decimal? Max, string? Unit, string? TextValue);
public sealed record CertificateValue(string Parameter, string Value);
public sealed record CompareCertificateRequest(string? BatchNumber, List<CertificateValue> Values);
/// <summary>Result: Within, OutOfRange, Different (text), Missing (on the certificate), NotInSpecification, Unreadable.</summary>
public sealed record CoaLineDto(string Parameter, string? Certificate, string Specification, string Result);
public sealed record CoaComparisonDto(Guid ItemId, string? BatchNumber, IReadOnlyList<CoaLineDto> Lines, int Differences, string Note);
public sealed record SupplierClaimDraftDto(Guid GrnId, string GrnNumber, string? SupplierName, string Description, string ClaimText, IReadOnlyList<string> Facts, string Note);
