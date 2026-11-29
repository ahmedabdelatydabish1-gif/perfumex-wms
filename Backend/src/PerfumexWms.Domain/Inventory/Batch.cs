using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Batch / Lot entity for perfume and cosmetics traceability.
/// Tracks manufacturer and supplier batch numbers, expiry and QC status.
/// </summary>
public sealed class Batch : BaseEntity
{
    private Batch() { }

    public Batch(
        string number,
        Guid itemId,
        Guid? brandId = null,
        Guid? supplierId = null,
        Guid? manufacturerId = null,
        string? supplierBatchCode = null,
        string? internalBatchCode = null,
        DateTime? manufacturingDate = null,
        DateTime? expiryDate = null,
        DateTime? receivingDate = null,
        string qcStatus = "Pending",
        string status = "Active",
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(number)) throw new ArgumentException("Batch number is required.", nameof(number));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));

        Number = number.Trim();
        ItemId = itemId;
        BrandId = brandId;
        SupplierId = supplierId;
        ManufacturerId = manufacturerId;
        SupplierBatchCode = supplierBatchCode?.Trim();
        InternalBatchCode = internalBatchCode?.Trim() ?? Number;
        ManufacturingDate = manufacturingDate;
        ExpiryDate = expiryDate;
        ReceivingDate = receivingDate ?? DateTime.UtcNow;
        QcStatus = string.IsNullOrWhiteSpace(qcStatus) ? "Pending" : qcStatus.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
        Notes = notes?.Trim();
    }

    public string Number { get; private set; } = string.Empty;
    public string BatchNumber => Number;
    public PerfumexWms.Domain.Warehouses.Warehouse? Warehouse => null;
    public decimal TotalQuantity => 0m;
    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? BrandId { get; private set; }
    public Brand? Brand { get; private set; }

    public Guid? SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }

    public Guid? ManufacturerId { get; private set; }
    public Manufacturer? Manufacturer { get; private set; }

    public string? SupplierBatchCode { get; private set; }
    public string? InternalBatchCode { get; private set; }
    public DateTime? ManufacturingDate { get; private set; }
    public DateTime? ExpiryDate { get; private set; }
    public DateTime? ReceivingDate { get; private set; }

    public string QcStatus { get; private set; } = "Pending"; // Pending, Passed, Failed, Quarantined
    public string Status { get; private set; } = "Active";     // Active, Expired, Recalled, Depleted
    public string? Notes { get; private set; }

    public bool IsExpired => ExpiryDate.HasValue && ExpiryDate.Value < DateTime.UtcNow;

    /// <summary>The person's quality decision on the batch (tasks20 T133): who, when and why. Never set by the system on its own.</summary>
    public string? QualityDecisionBy { get; private set; }
    public DateTime? QualityDecisionAt { get; private set; }
    public string? QualityDecisionReason { get; private set; }

    public void RecordQualityDecision(bool release, string decidedBy, string reason)
    {
        if (string.IsNullOrWhiteSpace(decidedBy)) throw new ArgumentException("Who decides is required.", nameof(decidedBy));
        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5) throw new ArgumentException("A reason of at least 5 characters is required.", nameof(reason));
        if (Status == "Recalled" && release) throw new InvalidOperationException("A recalled batch cannot be released.");
        QcStatus = release ? "Passed" : "Failed";
        QualityDecisionBy = decidedBy.Trim();
        QualityDecisionAt = DateTime.UtcNow;
        QualityDecisionReason = reason.Trim().Length > 500 ? reason.Trim()[..500] : reason.Trim();
    }

    public void UpdateQcStatus(string qcStatus, string? notes = null)
    {
        QcStatus = qcStatus.Trim();
        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = string.IsNullOrWhiteSpace(Notes) ? notes.Trim() : $"{Notes} | {notes.Trim()}";
        }
    }

    public void SetStatus(string status)
    {
        Status = status.Trim();
    }

    public void UpdateDetails(
        string? supplierBatchCode,
        string? internalBatchCode,
        DateTime? manufacturingDate,
        DateTime? expiryDate,
        string? notes)
    {
        SupplierBatchCode = supplierBatchCode?.Trim();
        InternalBatchCode = internalBatchCode?.Trim() ?? Number;
        ManufacturingDate = manufacturingDate;
        ExpiryDate = expiryDate;
        Notes = notes?.Trim();
    }
}
