using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Hierarchical category tree for items, raw materials, packaging, cosmetics, and finished goods.
/// Supports inheritance of storage type, tracking method and default UOM defaults.
/// </summary>
public sealed class ItemCategory : BaseEntity
{
    private ItemCategory() { }

    public ItemCategory(
        string code,
        string name,
        string? nameAr = null,
        Guid? parentId = null,
        string? defaultStorageType = null,
        Guid? defaultTrackingMethodId = null,
        Guid? defaultUomId = null,
        string? description = null,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        ParentId = parentId;
        DefaultStorageType = string.IsNullOrWhiteSpace(defaultStorageType) ? null : defaultStorageType.Trim();
        DefaultTrackingMethodId = defaultTrackingMethodId;
        DefaultUomId = defaultUomId;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string NameEn => Name;
    public string? NameAr { get; private set; }
    public Guid? ParentId { get; private set; }
    public ItemCategory? Parent { get; private set; }
    public ICollection<ItemCategory> Children { get; private set; } = new List<ItemCategory>();

    public string? DefaultStorageType { get; private set; }
    public Guid? DefaultTrackingMethodId { get; private set; }
    public TrackingMethod? DefaultTrackingMethod { get; private set; }

    public Guid? DefaultUomId { get; private set; }
    public Uom? DefaultUom { get; private set; }

    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(
        string name,
        string? nameAr,
        Guid? parentId,
        string? defaultStorageType,
        Guid? defaultTrackingMethodId,
        Guid? defaultUomId,
        string? description,
        bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        ParentId = parentId;
        DefaultStorageType = string.IsNullOrWhiteSpace(defaultStorageType) ? null : defaultStorageType.Trim();
        DefaultTrackingMethodId = defaultTrackingMethodId;
        DefaultUomId = defaultUomId;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public void UpdateCode(string code)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        Code = code.Trim().ToUpperInvariant();
    }

    public void SetParent(Guid? parentId) => ParentId = parentId;
    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
