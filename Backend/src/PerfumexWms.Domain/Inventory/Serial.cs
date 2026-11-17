using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Individual serial number tracking for high-value perfumes, unique bottles, or regulated goods.
/// </summary>
public sealed class Serial : BaseEntity
{
    private Serial() { }

    public Serial(
        string number,
        Guid itemId,
        Guid? batchId = null,
        string? receiptRef = null,
        Guid? warehouseId = null,
        Guid? locationId = null,
        string status = "Available",
        Guid? productVariantId = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(number)) throw new ArgumentException("Serial number is required.", nameof(number));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));

        Number = number.Trim();
        ItemId = itemId;
        BatchId = batchId;
        ReceiptRef = receiptRef?.Trim();
        WarehouseId = warehouseId;
        LocationId = locationId;
        Status = string.IsNullOrWhiteSpace(status) ? "Available" : status.Trim();
        ProductVariantId = productVariantId;
        Notes = notes?.Trim();
    }

    public string Number { get; private set; } = string.Empty;

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }

    public string? ReceiptRef { get; private set; }

    public Guid? WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }

    public Guid? LocationId { get; private set; }
    public Location? Location { get; private set; }

    public string Status { get; private set; } = "Available"; // Available, Allocated, Issued, Damaged, Quarantined, InTransit
    public string? Notes { get; private set; }

    public void UpdateLocation(Guid? warehouseId, Guid? locationId)
    {
        WarehouseId = warehouseId;
        LocationId = locationId;
    }

    public void UpdateStatus(string status, string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(status)) throw new ArgumentException("Status is required.", nameof(status));
        Status = status.Trim();
        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = string.IsNullOrWhiteSpace(Notes) ? notes.Trim() : $"{Notes} | {notes.Trim()}";
        }
    }

    public void AssignBatch(Guid batchId)
    {
        if (batchId == Guid.Empty) throw new ArgumentException("Batch is required.", nameof(batchId));
        BatchId = batchId;
    }

    public void SetReceiptRef(string? receiptRef)
    {
        ReceiptRef = receiptRef?.Trim();
    }
}
