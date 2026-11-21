using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class SupplierReturn : BaseEntity
{
    private readonly List<SupplierReturnLine> _lines = [];

    private SupplierReturn() { }

    public SupplierReturn(
        string returnNumber,
        Guid supplierId,
        Guid warehouseId,
        Guid? originalGrnId,
        string reasonCode,
        string? notes = null)
    {
        ReturnNumber = returnNumber;
        SupplierId = supplierId;
        WarehouseId = warehouseId;
        OriginalGrnId = originalGrnId;
        ReasonCode = reasonCode;
        Notes = notes;
        Status = "Draft"; // Draft, Submitted, Approved, Picking, Picked, ConfirmedDispatched, Cancelled
    }

    public string ReturnNumber { get; private set; } = null!;
    public Guid SupplierId { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Guid? OriginalGrnId { get; private set; }
    public string ReasonCode { get; private set; } = null!;
    public string Status { get; private set; } = "Draft";
    public string? ApprovedByUserId { get; private set; }
    public DateTime? ApprovedAt { get; private set; }
    public Guid? PostedStockTransactionId { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<SupplierReturnLine> Lines => _lines.AsReadOnly();

    public void AddLine(Guid itemId, decimal quantity, Guid uomId, Guid? batchId = null, Guid? serialId = null, Guid? sourceLocationId = null, string? reason = null)
    {
        _lines.Add(new SupplierReturnLine(Id, itemId, quantity, uomId, batchId, serialId, sourceLocationId, reason));
    }

    public void Approve(string userId)
    {
        Status = "Approved";
        ApprovedByUserId = userId;
        ApprovedAt = DateTime.UtcNow;
    }

        public void ChangeSupplier(Guid supplierId)
    {
        SupplierId = supplierId;
    }

    public void AppendNotes(string newNotes)
    {
        if (string.IsNullOrWhiteSpace(newNotes)) return;
        Notes = string.IsNullOrWhiteSpace(Notes) ? newNotes.Trim() : $"{Notes.Trim()} | {newNotes.Trim()}";
    }

    public void ConfirmDispatch(Guid txId)
    {
        Status = "ConfirmedDispatched";
        PostedStockTransactionId = txId;
    }
}

public sealed class SupplierReturnLine : BaseEntity
{
    private SupplierReturnLine() { }

    public SupplierReturnLine(
        Guid supplierReturnId,
        Guid itemId,
        decimal quantity,
        Guid uomId,
        Guid? batchId = null,
        Guid? serialId = null,
        Guid? sourceLocationId = null,
        string? reason = null)
    {
        SupplierReturnId = supplierReturnId;
        ItemId = itemId;
        Quantity = quantity;
        UomId = uomId;
        BatchId = batchId;
        SerialId = serialId;
        SourceLocationId = sourceLocationId;
        Reason = reason;
    }

    public Guid SupplierReturnId { get; private set; }
    public Guid ItemId { get; private set; }
    public decimal Quantity { get; private set; }
    public Guid UomId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SerialId { get; private set; }
    public Guid? SourceLocationId { get; private set; }
    public string? Reason { get; private set; }
    public bool IsPicked { get; private set; }

    public void MarkPicked()
    {
        IsPicked = true;
    }
}
