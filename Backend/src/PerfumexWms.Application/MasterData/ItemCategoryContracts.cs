namespace PerfumexWms.Application.MasterData;

public sealed record ItemCategoryDto(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    Guid? ParentId,
    string? ParentName,
    string? DefaultStorageType,
    Guid? DefaultTrackingMethodId,
    string? DefaultTrackingMethodName,
    Guid? DefaultUomId,
    string? DefaultUomCode,
    string? Description,
    bool IsActive,
    int ChildrenCount);

public sealed record ItemCategoryTreeNode(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    Guid? ParentId,
    string? DefaultStorageType,
    Guid? DefaultTrackingMethodId,
    Guid? DefaultUomId,
    bool IsActive,
    IReadOnlyList<ItemCategoryTreeNode> Children);

public sealed record CreateItemCategoryRequest(
    string Code,
    string Name,
    string? NameAr = null,
    Guid? ParentId = null,
    string? DefaultStorageType = null,
    Guid? DefaultTrackingMethodId = null,
    Guid? DefaultUomId = null,
    string? Description = null);

public sealed record UpdateItemCategoryRequest(
    string Name,
    string? NameAr = null,
    Guid? ParentId = null,
    string? DefaultStorageType = null,
    Guid? DefaultTrackingMethodId = null,
    Guid? DefaultUomId = null,
    string? Description = null,
    bool IsActive = true,
    string? Code = null);

public sealed record QuickCreateCategoryRequest(
    string Code,
    string Name,
    string? NameAr = null,
    Guid? ParentId = null);
