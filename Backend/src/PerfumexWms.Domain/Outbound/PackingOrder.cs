using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Outbound;

public enum PackingOrderStatus
{
    Pending = 1,
    Packing = 2,
    Completed = 3,
    Cancelled = 4
}

public sealed class PackingOrder : BaseEntity
{
    private readonly List<Package> _packages = [];

    private PackingOrder() { }

    public PackingOrder(
        string packingOrderNumber,
        Guid salesOrderId,
        Guid warehouseId,
        string? packingStation = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(packingOrderNumber)) throw new ArgumentException("Packing order number is required.", nameof(packingOrderNumber));
        if (salesOrderId == Guid.Empty) throw new ArgumentException("Sales Order ID is required.", nameof(salesOrderId));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));

        PackingOrderNumber = packingOrderNumber.Trim().ToUpperInvariant();
        SalesOrderId = salesOrderId;
        WarehouseId = warehouseId;
        PackingStation = packingStation;
        Status = PackingOrderStatus.Pending;
        Notes = notes;
    }

    public string PackingOrderNumber { get; private set; } = string.Empty;
    public Guid SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }
    public string? PackingStation { get; private set; }
    public PackingOrderStatus Status { get; private set; }
    public int TotalPackages { get; private set; }
    public decimal TotalWeight { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<Package> Packages => _packages.AsReadOnly();

    public Package AddPackage(
        string packageBarcode,
        Guid? packageTypeId = null,
        decimal estimatedWeight = 0)
    {
        var package = new Package(Id, packageBarcode, packageTypeId, estimatedWeight);
        _packages.Add(package);
        TotalPackages = _packages.Count;
        return package;
    }

    public void Start() => Status = PackingOrderStatus.Packing;

    public void Complete()
    {
        Status = PackingOrderStatus.Completed;
        CompletedAt = DateTimeOffset.UtcNow;
        TotalWeight = _packages.Sum(p => p.GrossWeight);
    }
}

public enum PackageStatus
{
    Open = 1,
    Sealed = 2,
    Damaged = 3
}

public sealed class Package : BaseEntity
{
    private readonly List<PackageContent> _contents = [];

    private Package() { }

    internal Package(
        Guid packingOrderId,
        string packageBarcode,
        Guid? packageTypeId = null,
        decimal estimatedWeight = 0)
    {
        PackingOrderId = packingOrderId;
        PackageBarcode = packageBarcode.Trim().ToUpperInvariant();
        PackageTypeId = packageTypeId;
        EstimatedWeight = estimatedWeight;
        Status = PackageStatus.Open;
    }

    public Guid PackingOrderId { get; private set; }
    public PackingOrder? PackingOrder { get; private set; }
    public string PackageBarcode { get; private set; } = string.Empty;
    public Guid? PackageTypeId { get; private set; }
    public PackageType? PackageType { get; private set; }
    public decimal Length { get; private set; }
    public decimal Width { get; private set; }
    public decimal Height { get; private set; }
    public decimal TareWeight { get; private set; }
    public decimal GrossWeight { get; private set; }
    public decimal EstimatedWeight { get; private set; }
    public PackageStatus Status { get; private set; }
    public DateTimeOffset? SealedAt { get; private set; }

    public IReadOnlyCollection<PackageContent> Contents => _contents.AsReadOnly();

    public void AddContent(Guid itemId, decimal quantity, Guid? variantId = null, Guid? batchId = null, Guid? serialId = null)
    {
        var content = new PackageContent(Id, itemId, quantity, variantId, batchId, serialId);
        _contents.Add(content);
    }

    public void Seal(decimal actualWeight)
    {
        GrossWeight = actualWeight;
        Status = PackageStatus.Sealed;
        SealedAt = DateTimeOffset.UtcNow;
    }
}

public sealed class PackageContent : BaseEntity
{
    private PackageContent() { }

    internal PackageContent(
        Guid packageId,
        Guid itemId,
        decimal quantity,
        Guid? productVariantId = null,
        Guid? batchId = null,
        Guid? serialId = null)
    {
        PackageId = packageId;
        ItemId = itemId;
        Quantity = quantity;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        SerialId = serialId;
    }

    public Guid PackageId { get; private set; }
    public Package? Package { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }
    public Guid? SerialId { get; private set; }
    public decimal Quantity { get; private set; }
}

public sealed class PackageType : BaseEntity
{
    private PackageType() { }

    public PackageType(
        string code,
        string name,
        decimal innerLength,
        decimal innerWidth,
        decimal innerHeight,
        decimal maxWeight,
        decimal tareWeight = 0,
        bool isFragileSuitable = true,
        bool isActive = true)
    {
        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        InnerLength = innerLength;
        InnerWidth = innerWidth;
        InnerHeight = innerHeight;
        MaxWeight = maxWeight;
        TareWeight = tareWeight;
        IsFragileSuitable = isFragileSuitable;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public decimal InnerLength { get; private set; }
    public decimal InnerWidth { get; private set; }
    public decimal InnerHeight { get; private set; }
    public decimal MaxWeight { get; private set; }
    public decimal TareWeight { get; private set; }
    public bool IsFragileSuitable { get; private set; }
    public bool IsActive { get; private set; }

    /// <summary>Padding of the carton (tasks20 T174): None, BubbleWrap, Foam, Divider. Fragile goods need padding other than None.</summary>
    public string PaddingType { get; private set; } = "None";

    public void SetPadding(string paddingType)
    {
        if (paddingType is not ("None" or "BubbleWrap" or "Foam" or "Divider")) throw new ArgumentException("Unknown padding type.", nameof(paddingType));
        PaddingType = paddingType;
        IsFragileSuitable = paddingType != "None";
    }
}

public sealed class PackageValidationRule : BaseEntity, IWarehouseScoped
{
    private PackageValidationRule() { }

    public PackageValidationRule(
        Guid warehouseId,
        Guid companyId,
        decimal weightTolerancePercentage = 5.0m,
        bool requireScanAllItems = true,
        bool enforceFragilityBox = true,
        bool isActive = true)
    {
        WarehouseId = warehouseId;
        CompanyId = companyId;
        WeightTolerancePercentage = weightTolerancePercentage;
        RequireScanAllItems = requireScanAllItems;
        EnforceFragilityBox = enforceFragilityBox;
        IsActive = isActive;
    }

    public Guid WarehouseId { get; private set; }
    public Guid CompanyId { get; private set; }
    public decimal WeightTolerancePercentage { get; private set; }
    public bool RequireScanAllItems { get; private set; }
    public bool EnforceFragilityBox { get; private set; }
    public bool IsActive { get; private set; }
}
