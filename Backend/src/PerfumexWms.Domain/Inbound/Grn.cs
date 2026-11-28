using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class Grn : BaseEntity
{
    private readonly List<GrnLine> _lines = [];
    private readonly List<ReceivingVariance> _variances = [];

    private Grn() { }

    public Grn(
        string grnNumber,
        Guid warehouseId,
        Guid? supplierId,
        Guid? asnId = null,
        Guid? receivingSessionId = null,
        string? poReference = null,
        string? invoiceNumber = null,
        string? deliveryNoteNumber = null,
        bool isUnplanned = false,
        string? notes = null)
    {
        GrnNumber = grnNumber;
        WarehouseId = warehouseId;
        SupplierId = supplierId;
        AsnId = asnId;
        ReceivingSessionId = receivingSessionId;
        PoReference = poReference;
        InvoiceNumber = invoiceNumber;
        DeliveryNoteNumber = deliveryNoteNumber;
        IsUnplanned = isUnplanned;
        Notes = notes;
        PostingStatus = "Draft"; // Draft, Posted, Cancelled
        ReceivedAt = DateTime.UtcNow;
    }

    public string GrnNumber { get; private set; } = null!;
    public Guid WarehouseId { get; private set; }
    public Guid? SupplierId { get; private set; }
    public PerfumexWms.Domain.MasterData.Supplier? Supplier { get; set; }
    public Guid? AsnId { get; private set; }
    public Asn? Asn { get; set; }
    public Guid? ReceivingSessionId { get; private set; }
    public string? PoReference { get; private set; }
    public string? InvoiceNumber { get; private set; }
    public string? DeliveryNoteNumber { get; private set; }
    public bool IsUnplanned { get; private set; }
    public DateTime ReceivedAt { get; private set; }
    public string PostingStatus { get; private set; } = "Draft";
    public Guid? PostedStockTransactionId { get; private set; }
    public string? Notes { get; private set; }
    public decimal TotalExpectedQuantity => Lines.Sum(l => l.ExpectedQuantity);
    public decimal TotalReceivedQuantity => Lines.Sum(l => l.ReceivedQuantity);
    public decimal TotalVarianceQuantity => Math.Max(0, TotalExpectedQuantity - TotalReceivedQuantity);

    public IReadOnlyCollection<GrnLine> Lines => _lines.AsReadOnly();
    public IReadOnlyCollection<ReceivingVariance> Variances => _variances.AsReadOnly();

    public void AddLine(GrnLine line)
    {
        _lines.Add(line);
    }

    public void AddVariance(ReceivingVariance variance)
    {
        _variances.Add(variance);
    }

    /// <summary>Records the supplier document references given when the GRN is posted. A blank value keeps the current one.</summary>
    public void RecordReferences(string? poReference, string? invoiceNumber, string? deliveryNoteNumber)
    {
        if (!string.IsNullOrWhiteSpace(poReference)) PoReference = poReference.Trim();
        if (!string.IsNullOrWhiteSpace(invoiceNumber)) InvoiceNumber = invoiceNumber.Trim();
        if (!string.IsNullOrWhiteSpace(deliveryNoteNumber)) DeliveryNoteNumber = deliveryNoteNumber.Trim();
    }

    public void MarkPosted(Guid transactionId)
    {
        PostingStatus = "Posted";
        PostedStockTransactionId = transactionId;
    }
}

public sealed class GrnLine : BaseEntity
{
    private GrnLine() { }

    public GrnLine(
        Guid grnId,
        Guid itemId,
        decimal receivedQuantity,
        Guid uomId,
        Guid? productVariantId = null,
        Guid? batchId = null,
        string? batchNumber = null,
        DateTime? manufacturingDate = null,
        DateTime? expiryDate = null,
        Guid? serialId = null,
        string? serialNumber = null,
        Guid? destinationLocationId = null,
        Guid? initialStockStatusId = null,
        Guid? productConditionId = null,
        Guid? packagingUnitId = null,
        decimal expectedQuantity = 0,
        string? notes = null)
    {
        GrnId = grnId;
        ItemId = itemId;
        ReceivedQuantity = receivedQuantity;
        UomId = uomId;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        BatchNumber = batchNumber;
        ManufacturingDate = manufacturingDate;
        ExpiryDate = expiryDate;
        SerialId = serialId;
        SerialNumber = serialNumber;
        DestinationLocationId = destinationLocationId;
        InitialStockStatusId = initialStockStatusId;
        ProductConditionId = productConditionId;
        PackagingUnitId = packagingUnitId;
        ExpectedQuantity = expectedQuantity;
        Notes = notes;
    }

    public Guid GrnId { get; private set; }
    public Guid ItemId { get; private set; }
    public PerfumexWms.Domain.MasterData.Item? Item { get; set; }
    public string ItemSku => Item?.Sku ?? string.Empty;
    public string ItemName => Item?.NameEn ?? string.Empty;
    public Guid? ProductVariantId { get; private set; }
    public decimal ExpectedQuantity { get; private set; }
    public decimal ReceivedQuantity { get; private set; }
    public Guid UomId { get; private set; }
    public Guid? BatchId { get; private set; }
    public string? BatchNumber { get; private set; }
    public DateTime? ManufacturingDate { get; private set; }
    public DateTime? ExpiryDate { get; private set; }
    public Guid? SerialId { get; private set; }
    public string? SerialNumber { get; private set; }
    public Guid? DestinationLocationId { get; private set; }
    public Guid? InitialStockStatusId { get; private set; }
    public Guid? ProductConditionId { get; private set; }
    public Guid? PackagingUnitId { get; private set; }
    public string? Notes { get; private set; }
}

public sealed class ReceivingVariance : BaseEntity
{
    private ReceivingVariance() { }

    public ReceivingVariance(
        Guid grnId,
        Guid itemId,
        decimal expectedQuantity,
        decimal receivedQuantity,
        Guid uomId,
        string varianceType, // Shortage, Overage, Damaged, ExpiredOnArrival, MissingBatch, UnregisteredSerial
        decimal varianceQuantity,
        bool requiresApproval = false,
        string? notes = null)
    {
        GrnId = grnId;
        ItemId = itemId;
        ExpectedQuantity = expectedQuantity;
        ReceivedQuantity = receivedQuantity;
        UomId = uomId;
        VarianceType = varianceType;
        VarianceQuantity = varianceQuantity;
        RequiresApproval = requiresApproval;
        ApprovalStatus = requiresApproval ? "PendingApproval" : "Accepted";
        Notes = notes;
    }

    public Guid GrnId { get; private set; }
    public Guid ItemId { get; private set; }
    public PerfumexWms.Domain.MasterData.Item? Item { get; set; }
    public string ItemSku => Item?.Sku ?? string.Empty;
    public string ItemName => Item?.NameEn ?? string.Empty;
    public decimal ExpectedQuantity { get; private set; }
    public decimal ReceivedQuantity { get; private set; }
    public Guid UomId { get; private set; }
    public string VarianceType { get; private set; } = null!;
    public decimal VarianceQuantity { get; private set; }
    public bool RequiresApproval { get; private set; }
    public string ApprovalStatus { get; private set; } = "Accepted"; // PendingApproval, Approved, Rejected
    public string? ApprovedByUserId { get; private set; }
    public DateTime? ApprovedAt { get; private set; }
    public string? Notes { get; private set; }

    public void Approve(string userId)
    {
        ApprovalStatus = "Approved";
        ApprovedByUserId = userId;
        ApprovedAt = DateTime.UtcNow;
    }

    public void Reject(string userId, string reason)
    {
        ApprovalStatus = "Rejected";
        ApprovedByUserId = userId;
        ApprovedAt = DateTime.UtcNow;
        Notes = (Notes ?? "") + " | Rejection Reason: " + reason;
    }
}
