using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Outbound;

public sealed class KittingTemplate : BaseEntity
{
    private readonly List<KittingComponent> _components = [];

    private KittingTemplate() { }

    public KittingTemplate(
        string templateCode,
        string name,
        Guid outputItemId,
        Guid outputUomId,
        string? assemblyInstructions = null,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(templateCode)) throw new ArgumentException("Template code is required.", nameof(templateCode));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));
        if (outputItemId == Guid.Empty) throw new ArgumentException("Output item ID is required.", nameof(outputItemId));
        if (outputUomId == Guid.Empty) throw new ArgumentException("Output UOM ID is required.", nameof(outputUomId));

        TemplateCode = templateCode.Trim().ToUpperInvariant();
        Name = name.Trim();
        OutputItemId = outputItemId;
        OutputUomId = outputUomId;
        AssemblyInstructions = assemblyInstructions;
        IsActive = isActive;
    }

    public string TemplateCode { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public Guid OutputItemId { get; private set; }
    public Item? OutputItem { get; private set; }
    public Guid OutputUomId { get; private set; }
    public Uom? OutputUom { get; private set; }
    public string? AssemblyInstructions { get; private set; }
    public bool IsActive { get; private set; }

    public IReadOnlyCollection<KittingComponent> Components => _components.AsReadOnly();

    public void AddComponent(Guid componentItemId, decimal quantity, Guid componentUomId, string? notes = null)
    {
        _components.Add(new KittingComponent(Id, componentItemId, quantity, componentUomId, notes));
    }
}

public sealed class KittingComponent : BaseEntity
{
    private KittingComponent() { }

    internal KittingComponent(
        Guid kittingTemplateId,
        Guid componentItemId,
        decimal quantity,
        Guid componentUomId,
        string? notes = null)
    {
        KittingTemplateId = kittingTemplateId;
        ComponentItemId = componentItemId;
        Quantity = quantity;
        ComponentUomId = componentUomId;
        Notes = notes;
    }

    public Guid KittingTemplateId { get; private set; }
    public KittingTemplate? KittingTemplate { get; private set; }
    public Guid ComponentItemId { get; private set; }
    public Item? ComponentItem { get; private set; }
    public decimal Quantity { get; private set; }
    public Guid ComponentUomId { get; private set; }
    public Uom? ComponentUom { get; private set; }
    public string? Notes { get; private set; }
}

public sealed class KittingSession : BaseEntity
{
    private KittingSession() { }

    public KittingSession(
        string sessionNumber,
        Guid kittingTemplateId,
        Guid warehouseId,
        decimal quantityToProduce,
        string kitBarcode,
        string status = "Planned")
    {
        SessionNumber = sessionNumber.Trim().ToUpperInvariant();
        KittingTemplateId = kittingTemplateId;
        WarehouseId = warehouseId;
        QuantityToProduce = quantityToProduce;
        KitBarcode = kitBarcode.Trim().ToUpperInvariant();
        Status = status;
    }

    public string SessionNumber { get; private set; } = string.Empty;
    public Guid KittingTemplateId { get; private set; }
    public KittingTemplate? KittingTemplate { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }
    public decimal QuantityToProduce { get; private set; }
    public decimal QuantityProduced { get; private set; }
    public string KitBarcode { get; private set; } = string.Empty;
    public string Status { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }

    /// <summary>
    /// The batches consumed for this session's kits, as JSON [{ itemId, batchId, quantity }] (tasks20 T148): disassembly returns each
    /// component with its own batch, so batch tracking (T128) holds both ways.
    /// </summary>
    public string ComponentBatchesJson { get; private set; } = "[]";

    public void RecordComponentBatches(string json) => ComponentBatchesJson = json;

    public void Complete(decimal quantityProduced)
    {
        QuantityProduced = quantityProduced;
        Status = "Completed";
        CompletedAt = DateTimeOffset.UtcNow;
    }
}
