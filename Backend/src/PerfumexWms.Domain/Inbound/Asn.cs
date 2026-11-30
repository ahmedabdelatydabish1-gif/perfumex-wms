using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class Asn : BaseEntity
{
    private readonly List<AsnLine> _lines = [];

    private Asn() { }

    public Asn(
        string asnNumber,
        Guid supplierId,
        string? poReference,
        DateTime expectedArrivalDate,
        Guid warehouseId,
        string? vehicleInfo = null,
        string? shippingReference = null,
        string? carrierName = null,
        string? notes = null)
    {
        AsnNumber = asnNumber;
        SupplierId = supplierId;
        PoReference = poReference;
        ExpectedArrivalDate = expectedArrivalDate;
        WarehouseId = warehouseId;
        VehicleInfo = vehicleInfo;
        ShippingReference = shippingReference;
        CarrierName = carrierName;
        Notes = notes;
        Status = "Draft"; // Draft -> Submitted -> Expected -> Arrived -> ReceivingInProgress -> Completed / Cancelled
    }

    public string AsnNumber { get; private set; } = null!;
    public Guid SupplierId { get; private set; }
    public string? PoReference { get; private set; }
    public DateTime ExpectedArrivalDate { get; private set; }
    public Guid WarehouseId { get; private set; }
    public string? VehicleInfo { get; private set; }
    public string? ShippingReference { get; private set; }
    public string? CarrierName { get; private set; }
    public string Status { get; private set; } = "Draft";
    public string? Notes { get; private set; }
    public DateTime? ArrivedAt { get; private set; }
    public DateTime? CompletedAt { get; private set; }

    /// <summary>True when a person saved this draft from an AI extraction (CP-3, tasks20 T118); the person still decides everything after.</summary>
    public bool CreatedByAi { get; private set; }
    /// <summary>The uploaded document the AI read, when there was one.</summary>
    public Guid? SourceDocumentId { get; private set; }

    /// <summary>Who prepared the draft (the AI step, e.g. "AiExtract") and the user who confirmed and saved it (tasks20 T152, F71).</summary>
    public string? AiPreparedBy { get; private set; }
    public string? AiConfirmedBy { get; private set; }

    public void MarkCreatedByAi(Guid? sourceDocumentId, string preparedBy = "AiExtract", string? confirmedBy = null)
    {
        CreatedByAi = true;
        SourceDocumentId = sourceDocumentId;
        AiPreparedBy = preparedBy;
        AiConfirmedBy = confirmedBy;
    }

    public IReadOnlyCollection<AsnLine> Lines => _lines.AsReadOnly();

    public void AddLine(Guid itemId, decimal expectedQuantity, Guid uomId, Guid? productVariantId = null, string? expectedBatchCode = null, DateTime? expectedExpiryDate = null, string? notes = null)
    {
        _lines.Add(new AsnLine(Id, itemId, expectedQuantity, uomId, productVariantId, expectedBatchCode, expectedExpiryDate, notes));
    }

    public void TransitionStatus(string newStatus)
    {
        // State machine: Draft -> Submitted -> Expected -> Arrived -> ReceivingInProgress -> Completed / Cancelled
        Status = newStatus;
        if (newStatus == "Arrived") ArrivedAt = DateTime.UtcNow;
        if (newStatus == "Completed") CompletedAt = DateTime.UtcNow;
    }
}

public sealed class AsnLine : BaseEntity
{
    private AsnLine() { }

    public AsnLine(
        Guid asnId,
        Guid itemId,
        decimal expectedQuantity,
        Guid uomId,
        Guid? productVariantId = null,
        string? expectedBatchCode = null,
        DateTime? expectedExpiryDate = null,
        string? notes = null)
    {
        AsnId = asnId;
        ItemId = itemId;
        ExpectedQuantity = expectedQuantity;
        UomId = uomId;
        ProductVariantId = productVariantId;
        ExpectedBatchCode = expectedBatchCode;
        ExpectedExpiryDate = expectedExpiryDate;
        Notes = notes;
    }

    public Guid AsnId { get; private set; }
    public Guid ItemId { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public decimal ExpectedQuantity { get; private set; }
    public decimal ReceivedQuantity { get; private set; }
    public Guid UomId { get; private set; }
    public string? ExpectedBatchCode { get; private set; }
    public DateTime? ExpectedExpiryDate { get; private set; }
    public string? Notes { get; private set; }

    public void RecordReceived(decimal qty)
    {
        ReceivedQuantity += qty;
    }
}
