using System.Security.Claims;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Outbound;

namespace PerfumexWms.Application.Ai;

/// <summary>CP-3 Extract (docs/AI_HOOKUP.md): the kinds built so far.</summary>
public static class AiExtractKinds
{
    public const string Asn = "asn";
    public const string SalesOrder = "sales-order";
    public static readonly string[] Built = [Asn, SalesOrder];
}

/// <summary>Below this confidence a person must confirm the draft before it is saved (tasks20 T117).</summary>
public static class AiExtractRules
{
    public const double ConfirmBelow = 0.8;
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(1);
}

/// <summary>
/// <c>POST /api/v1/ai/extract</c>: read an uploaded document (<see cref="DocumentId"/>, from <c>POST /api/v1/documents/upload</c>)
/// or a pasted message (<see cref="Text"/>, sales orders) into a draft. <see cref="WarehouseId"/> is the warehouse the draft is for
/// (the user's active warehouse); the document does not decide it.
/// </summary>
public sealed record RunAiExtractRequest(string Kind, Guid? DocumentId, string? Text, Guid? WarehouseId, string? Locale);

/// <summary>
/// One value of the draft and where it came from. <see cref="Path"/> names the draft property (<c>supplierId</c>,
/// <c>lines[0].itemId</c>); <see cref="Read"/> is the text the reader found; <see cref="Value"/> what the draft holds
/// (an id after matching, or null when nothing matched); <see cref="Evidence"/> the line of the document it came from.
/// </summary>
public sealed record AiExtractFieldDto(string Path, string? Read, string? Value, double Confidence, string? Evidence, string? MatchedName, string? Note);

/// <summary>The v1 <see cref="CreateAsnRequest"/> with every property nullable: a field not found stays null (T116).</summary>
public sealed record AsnDraftDto(
    Guid? SupplierId,
    string? PoReference,
    DateTime? ExpectedArrivalDate,
    Guid? WarehouseId,
    string? VehicleInfo,
    string? ShippingReference,
    string? CarrierName,
    string? Notes,
    List<AsnLineDraftDto> Lines);

/// <summary>The v1 <see cref="CreateAsnLineRequest"/> with every property nullable.</summary>
public sealed record AsnLineDraftDto(
    Guid? ItemId,
    decimal? ExpectedQuantity,
    Guid? UomId,
    Guid? ProductVariantId,
    string? ExpectedBatchCode,
    DateTime? ExpectedExpiryDate,
    string? Notes);

/// <summary>The v1 <see cref="CreateSalesOrderRequest"/> with every property nullable.</summary>
public sealed record SalesOrderDraftDto(
    Guid? CustomerId,
    Guid? WarehouseId,
    DateTimeOffset? OrderDate,
    DateTimeOffset? RequestedDeliveryDate,
    string? Priority,
    string? ExternalReference,
    string? BatchRequirement,
    string? RequiredBatchNumber,
    int? MinRemainingShelfLifeDays,
    string? ShippingInstructions,
    string? DeliveryAddress,
    string? Carrier,
    string? Notes,
    List<SalesOrderLineDraftDto> Lines);

/// <summary>The v1 <see cref="CreateSalesOrderLineRequest"/> with every property nullable.</summary>
public sealed record SalesOrderLineDraftDto(
    Guid? ItemId,
    decimal? Quantity,
    Guid? UomId,
    Guid? ProductVariantId,
    string? SpecificBatchNumber,
    int? MinRemainingShelfLifeDays,
    string? Notes,
    decimal? UnitPrice = null);

/// <summary>
/// The extraction. <see cref="Draft"/> is an <see cref="AsnDraftDto"/> or a <see cref="SalesOrderDraftDto"/>.
/// <see cref="Confidence"/> is the lowest confidence of the required values (a required value not found counts 0);
/// <see cref="NeedsConfirmation"/> is true below <see cref="AiExtractRules.ConfirmBelow"/>. Nothing is saved: a person saves
/// the draft (edited or not) with <see cref="ExtractionId"/> before <see cref="ExpiresAt"/>.
/// </summary>
public sealed record AiExtractResultDto(
    Guid ExtractionId,
    string Kind,
    Guid? DocumentId,
    string Mode,
    string? Source,
    object Draft,
    IReadOnlyList<AiExtractFieldDto> Fields,
    double Confidence,
    bool NeedsConfirmation,
    IReadOnlyList<string> Notes,
    DateTime ExpiresAt);

/// <summary>A person saves the draft as a Draft ASN. <see cref="ConfirmedByPerson"/> must be true when the extraction needed confirmation.</summary>
public sealed record SaveAsnDraftRequest(Guid ExtractionId, CreateAsnRequest Asn, bool ConfirmedByPerson);

/// <summary>A person saves the draft as a Draft sales order.</summary>
public sealed record SaveSalesOrderDraftRequest(Guid ExtractionId, CreateSalesOrderRequest Order, bool ConfirmedByPerson);

public sealed record AiDraftSavedDto(string Kind, Guid Id, string Number, string Status, bool CreatedByAi, Guid? SourceDocumentId);

public interface IAiExtractService
{
    Task<AiExtractResultDto> ExtractAsync(RunAiExtractRequest request, ClaimsPrincipal caller, CancellationToken ct = default);
    Task<AiDraftSavedDto> SaveAsnAsync(SaveAsnDraftRequest request, ClaimsPrincipal caller, CancellationToken ct = default);
    Task<AiDraftSavedDto> SaveSalesOrderAsync(SaveSalesOrderDraftRequest request, ClaimsPrincipal caller, CancellationToken ct = default);
}

/// <summary>Stores uploaded document files outside the web root and reads them back for extraction.</summary>
public interface IDocumentFileStore
{
    Task<StoredDocumentFile> SaveAsync(Stream content, string fileName, string contentType, string documentType, Guid? ownerId, CancellationToken ct = default);
    /// <summary>The file of a document, or null when it has no stored file (a v1 metadata-only document).</summary>
    Task<DocumentFileContent?> ReadAsync(Guid documentId, CancellationToken ct = default);
}

public sealed record StoredDocumentFile(Guid Id, string Title, string DocumentType, string ContentType, long FileSizeBytes, string Checksum);

public sealed record DocumentFileContent(Guid Id, string FileName, string ContentType, byte[] Bytes, Guid? OwnerId);
