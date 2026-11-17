namespace PerfumexWms.Application.Organization;

/// <summary>One page of a list: { items, total, page, pageSize }.</summary>
public sealed record OrganizationPage<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public sealed record CompanyDto(
    Guid Id,
    string Code,
    string Name,
    string? LegalName,
    string? TaxRegistrationNumber,
    string? VatNumber,
    string? Address,
    string? CountryCode,
    string? BaseCurrencyCode,
    string? ContactName,
    string? ContactEmail,
    string? ContactPhone,
    bool IsActive,
    Guid? CountryId,
    Guid? BaseCurrencyId);

public sealed record CompanyRequest(
    string? Code,
    string? Name,
    string? LegalName,
    string? TaxRegistrationNumber,
    string? VatNumber,
    string? Address,
    Guid? CountryId,
    Guid? BaseCurrencyId,
    string? ContactName,
    string? ContactEmail,
    string? ContactPhone,
    bool IsActive = true);

public sealed record BranchDto(
    Guid Id,
    Guid CompanyId,
    string Code,
    string Name,
    string? Address,
    Guid? ManagerUserId,
    string? ContactName,
    string? ContactEmail,
    string? ContactPhone,
    bool IsActive);

public sealed record BranchRequest(
    Guid? CompanyId,
    string? Code,
    string? Name,
    string? Address,
    Guid? ManagerUserId,
    string? ContactName,
    string? ContactEmail,
    string? ContactPhone,
    bool IsActive = true);

public sealed record WarehouseDto(
    Guid Id,
    Guid CompanyId,
    Guid BranchId,
    string Code,
    string Name,
    string Type,
    string? Address,
    Guid? ManagerUserId,
    decimal? Capacity,
    bool IsActive);

public sealed record WarehouseRequest(
    Guid? CompanyId,
    Guid? BranchId,
    string? Code,
    string? Name,
    string? Type,
    string? Address,
    Guid? ManagerUserId,
    decimal? Capacity,
    bool IsActive = true);

/// <summary>A branch the user may work in. The company is part of the pair because branch codes are only unique inside one company.</summary>
public sealed record BranchScope(Guid CompanyId, Guid BranchId);

public sealed record UserDefaultsDto(Guid? CompanyId, Guid? BranchId, Guid? WarehouseId, string Language);

public sealed record UserListItem(Guid Id, string UserName, string Email, string DisplayName, bool IsActive);

public sealed record UserDetail(
    Guid Id,
    string UserName,
    string Email,
    string DisplayName,
    bool IsActive,
    IReadOnlyList<Guid> RoleIds,
    IReadOnlyList<Guid> CompanyIds,
    IReadOnlyList<BranchScope> Branches,
    IReadOnlyList<Guid> WarehouseIds,
    UserDefaultsDto Defaults);

/// <summary>Create and update body for a user. The password and user name are used on create only.</summary>
public sealed record UserRequest(
    string? UserName,
    string? Email,
    string? DisplayName,
    string? InitialPassword,
    bool IsActive,
    IReadOnlyList<Guid>? RoleIds,
    IReadOnlyList<Guid>? CompanyIds,
    IReadOnlyList<BranchScope>? Branches,
    IReadOnlyList<Guid>? WarehouseIds,
    Guid? DefaultCompanyId,
    Guid? DefaultBranchId,
    Guid? DefaultWarehouseId,
    string? Language);
