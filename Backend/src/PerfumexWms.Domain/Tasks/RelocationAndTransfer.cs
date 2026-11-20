using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Tasks;

public class InternalTransfer : BaseEntity
{
    public string TransferNumber { get; private set; } = string.Empty;
    public Guid WarehouseId { get; private set; }
    public Guid SourceLocationId { get; private set; }
    public Guid DestinationLocationId { get; private set; }

    public Guid ItemId { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SerialId { get; private set; }
    public Guid? PackagingUnitId { get; private set; }
    public decimal Quantity { get; private set; }
    public Guid UomId { get; private set; }

    public string Status { get; private set; } = "Draft"; // Draft, Approved, InProgress, Completed, Cancelled
    public string ReasonCode { get; private set; } = "Relocation";
    public string? Notes { get; private set; }

    public Guid? RequestedByUserId { get; private set; }
    public Guid? ApprovedByUserId { get; private set; }
    public Guid? ExecutedByUserId { get; private set; }
    public Guid? PostedStockTransactionId { get; private set; }

    private InternalTransfer() { }

    public InternalTransfer(
        string transferNumber,
        Guid warehouseId,
        Guid sourceLocationId,
        Guid destinationLocationId,
        Guid itemId,
        decimal quantity,
        Guid uomId,
        string reasonCode = "Relocation",
        Guid? requestedByUserId = null,
        Guid? batchId = null)
    {
        TransferNumber = transferNumber;
        BatchId = batchId;
        WarehouseId = warehouseId;
        SourceLocationId = sourceLocationId;
        DestinationLocationId = destinationLocationId;
        ItemId = itemId;
        Quantity = quantity;
        UomId = uomId;
        ReasonCode = reasonCode;
        RequestedByUserId = requestedByUserId;
        Status = "Approved"; // Internal relocation within same warehouse approved by default
    }

    public void MarkCompleted(Guid executedByUserId, Guid postedStockTransactionId)
    {
        ExecutedByUserId = executedByUserId;
        PostedStockTransactionId = postedStockTransactionId;
        Status = "Completed";
    }

    public void Cancel(string reason)
    {
        Notes = reason;
        Status = "Cancelled";
    }
}

public class InterWarehouseTransfer : BaseEntity
{
    public string TransferNumber { get; private set; } = string.Empty;
    public Guid SourceWarehouseId { get; private set; }
    public PerfumexWms.Domain.Warehouses.Warehouse? SourceWarehouse { get; set; }
    public PerfumexWms.Domain.Warehouses.Warehouse? DestinationWarehouse { get; set; }
    public decimal TotalQuantity => Lines.Sum(l => l.RequestedQuantity);
    public decimal VarianceQuantity => Variances.Sum(v => v.VarianceQuantity);
    public Guid DestinationWarehouseId { get; private set; }

    public string Status { get; private set; } = "Draft"; 
    // Draft -> PendingApproval -> Approved -> Picking -> Dispatched -> InTransit -> PartiallyReceived -> Received -> Closed

    public string? ShippingCarrier { get; private set; }
    public string? TrackingNumber { get; private set; }
    public DateTime? ShippedAt { get; private set; }
    public DateTime? ReceivedAt { get; private set; }
    public DateTime? ClosedAt { get; private set; }

    public Guid? ApprovedByUserId { get; private set; }
    public Guid? PostedIssueTransactionId { get; private set; }
    public Guid? PostedReceiptTransactionId { get; private set; }
    public string? Notes { get; private set; }

    public ICollection<TransferLine> Lines { get; private set; } = new List<TransferLine>();
    public ICollection<TransferVariance> Variances { get; private set; } = new List<TransferVariance>();

    private InterWarehouseTransfer() { }

    public InterWarehouseTransfer(
        string transferNumber,
        Guid sourceWarehouseId,
        Guid destinationWarehouseId,
        string? notes = null)
    {
        TransferNumber = transferNumber;
        SourceWarehouseId = sourceWarehouseId;
        DestinationWarehouseId = destinationWarehouseId;
        Notes = notes;
        Status = "Draft";
    }

    public void AddLine(Guid itemId, decimal requestedQuantity, Guid uomId, Guid? batchId = null, Guid? serialId = null)
    {
        Lines.Add(new TransferLine(Id, itemId, requestedQuantity, uomId, batchId, serialId));
    }

    public void SubmitForApproval() => Status = "PendingApproval";

    public void Approve(Guid approvedByUserId)
    {
        ApprovedByUserId = approvedByUserId;
        Status = "Approved";
    }

    public void StartPicking() => Status = "Picking";

    public void Dispatch(string? carrier, string? tracking, Guid postedIssueTransactionId)
    {
        ShippingCarrier = carrier;
        TrackingNumber = tracking;
        PostedIssueTransactionId = postedIssueTransactionId;
        ShippedAt = DateTime.UtcNow;
        Status = "InTransit";

        foreach (var l in Lines)
            l.MarkShipped(l.RequestedQuantity);
    }

    public void MarkReceived(bool hasVariances, Guid? postedReceiptTransactionId)
    {
        ReceivedAt = DateTime.UtcNow;
        PostedReceiptTransactionId = postedReceiptTransactionId;
        Status = hasVariances ? "PartiallyReceived" : "Received";
    }

    public void Close(string? closureNotes = null)
    {
        ClosedAt = DateTime.UtcNow;
        Status = "Closed";
        if (closureNotes != null) Notes = $"{Notes} | Closed: {closureNotes}";
    }
}

public class TransferLine : BaseEntity
{
    public Guid InterWarehouseTransferId { get; private set; }
    public Guid ItemId { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SerialId { get; private set; }
    public decimal RequestedQuantity { get; private set; }
    public decimal ShippedQuantity { get; private set; }
    public decimal ReceivedQuantity { get; private set; }
    public Guid UomId { get; private set; }
    public string Status { get; private set; } = "Pending";

    private TransferLine() { }

    public TransferLine(Guid transferId, Guid itemId, decimal requestedQuantity, Guid uomId, Guid? batchId = null, Guid? serialId = null)
    {
        InterWarehouseTransferId = transferId;
        ItemId = itemId;
        RequestedQuantity = requestedQuantity;
        UomId = uomId;
        BatchId = batchId;
        SerialId = serialId;
    }

    public void MarkShipped(decimal qty)
    {
        ShippedQuantity = qty;
        Status = "Shipped";
    }

    public void RecordReceived(decimal qty)
    {
        ReceivedQuantity = qty;
        Status = (ReceivedQuantity >= ShippedQuantity) ? "Received" : "Variance";
    }
}

public class TransferVariance : BaseEntity
{
    public Guid InterWarehouseTransferId { get; private set; }
    public Guid TransferLineId { get; private set; }
    public Guid ItemId { get; private set; }
    public decimal ShippedQuantity { get; private set; }
    public decimal ReceivedQuantity { get; private set; }
    public decimal VarianceQuantity { get; private set; } // Shipped - Received
    public string InvestigationStatus { get; private set; } = "Open"; // Open, UnderInvestigation, LostConfirmed, ExceptionApproved, Resolved
    public string? RootCause { get; private set; }
    public string? ResolutionNotes { get; private set; }
    public Guid? ApprovedByUserId { get; private set; }

    private TransferVariance() { }

    public TransferVariance(Guid transferId, Guid lineId, Guid itemId, decimal shipped, decimal received)
    {
        InterWarehouseTransferId = transferId;
        TransferLineId = lineId;
        ItemId = itemId;
        ShippedQuantity = shipped;
        ReceivedQuantity = received;
        VarianceQuantity = shipped - received;
        InvestigationStatus = "Open";
    }

    public void Resolve(string status, string rootCause, string resolutionNotes, Guid approvedByUserId)
    {
        InvestigationStatus = status;
        RootCause = rootCause;
        ResolutionNotes = resolutionNotes;
        ApprovedByUserId = approvedByUserId;
    }
}
