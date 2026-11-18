namespace PerfumexWms.Application.MasterData;

public sealed record BrandDto(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    string? LogoUrl,
    string? CountryCode,
    Guid? ManufacturerId,
    string? ManufacturerName,
    string? Website,
    string? Classification,
    string? Description,
    bool IsActive,
    int SuppliersCount,
    int DocumentsCount);

public sealed record CreateBrandRequest(
    string Code,
    string Name,
    string? NameAr = null,
    string? CountryCode = null,
    Guid? ManufacturerId = null,
    string? Website = null,
    string? Classification = null,
    string? Description = null);

public sealed record UpdateBrandRequest(
    string Name,
    string? NameAr = null,
    string? LogoUrl = null,
    string? CountryCode = null,
    Guid? ManufacturerId = null,
    string? Website = null,
    string? Classification = null,
    string? Description = null,
    bool IsActive = true,
    string? Code = null);

public sealed record QuickCreateBrandRequest(
    string Code,
    string Name,
    string? NameAr = null,
    string? CountryCode = null,
    Guid? ManufacturerId = null);

public sealed record BrandSupplierDto(
    Guid Id,
    Guid BrandId,
    Guid SupplierId,
    string SupplierName,
    string RelationshipType,
    bool IsAuthorized,
    string? ContractNumber,
    DateTime? StartDate,
    DateTime? EndDate,
    string? Notes,
    bool IsActive);

public sealed record AddBrandSupplierRequest(
    Guid SupplierId,
    string SupplierName,
    string RelationshipType = "AuthorizedDistributor",
    bool IsAuthorized = true,
    string? ContractNumber = null,
    DateTime? StartDate = null,
    DateTime? EndDate = null,
    string? Notes = null);

public sealed record BrandDocumentDto(
    Guid Id,
    Guid BrandId,
    string DocumentType,
    string Title,
    string? DocumentNumber,
    string FileUrl,
    string FileName,
    long FileSize,
    DateTime? IssueDate,
    DateTime? ExpiryDate,
    string VerificationStatus,
    string? VerifiedBy,
    DateTime? VerifiedAt,
    string? VerificationNotes,
    string? Notes);

public sealed record AddBrandDocumentRequest(
    string DocumentType,
    string Title,
    string? DocumentNumber,
    string FileUrl,
    string FileName,
    long FileSize,
    DateTime? IssueDate = null,
    DateTime? ExpiryDate = null,
    string VerificationStatus = "NotReviewed",
    string? Notes = null);

public sealed record VerifyBrandDocumentRequest(
    string VerificationStatus,
    string? Notes = null);

public sealed record BrandHistoryDto(
    DateTime Timestamp,
    string? User,
    string Action,
    string Summary);
