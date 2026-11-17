using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Quality;

public sealed class QcInspection : BaseEntity
{
    private readonly List<QcInspectionLine> _lines = [];

    private QcInspection() { }

    public QcInspection(
        string inspectionNumber,
        Guid grnId,
        Guid templateId,
        Guid itemId,
        decimal totalReceivedQuantity,
        int sampleSize,
        Guid? batchId = null,
        Guid? inspectorUserId = null,
        string? notes = null)
    {
        InspectionNumber = inspectionNumber;
        GrnId = grnId;
        TemplateId = templateId;
        ItemId = itemId;
        TotalReceivedQuantity = totalReceivedQuantity;
        SampleSize = sampleSize;
        BatchId = batchId;
        InspectorUserId = inspectorUserId;
        Notes = notes;
        Outcome = "Pending"; // Pending, Accepted, Rejected, Quarantined, PartiallyAccepted, ConditionalRelease
    }

    public string InspectionNumber { get; private set; } = null!;
    public Guid GrnId { get; private set; }
    public Guid TemplateId { get; private set; }
    public Guid ItemId { get; private set; }
    public Guid? BatchId { get; private set; }
    public decimal TotalReceivedQuantity { get; private set; }
    public int SampleSize { get; private set; }
    public decimal AcceptedQuantity { get; private set; }
    public decimal RejectedQuantity { get; private set; }
    public decimal QuarantinedQuantity { get; private set; }
    public string Outcome { get; private set; } = "Pending";
    public Guid? InspectorUserId { get; private set; }
    public DateTime? CompletedAt { get; private set; }
    public bool RequiresApprovalForRelease { get; private set; }
    public string? ApprovedByUserId { get; private set; }
    public DateTime? ApprovedAt { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<QcInspectionLine> Lines => _lines.AsReadOnly();

    public void AddChecklistResult(Guid checklistItemId, bool passed, string? notes = null, string? photoUrl = null)
    {
        _lines.Add(new QcInspectionLine(Id, checklistItemId, passed, notes, photoUrl));
    }

    public void RecordQuantitiesSplit(decimal accepted, decimal rejected, decimal quarantined, string outcome, bool requiresApproval = false)
    {
        AcceptedQuantity = accepted;
        RejectedQuantity = rejected;
        QuarantinedQuantity = quarantined;
        Outcome = outcome;
        RequiresApprovalForRelease = requiresApproval;
        CompletedAt = DateTime.UtcNow;
    }

    public void ApproveConditionalRelease(string userId)
    {
        ApprovedByUserId = userId;
        ApprovedAt = DateTime.UtcNow;
        Outcome = "ConditionalRelease";
    }
}

public sealed class QcInspectionLine : BaseEntity
{
    private QcInspectionLine() { }

    public QcInspectionLine(
        Guid inspectionId,
        Guid checklistItemId,
        bool passed,
        string? notes = null,
        string? photoUrl = null)
    {
        InspectionId = inspectionId;
        ChecklistItemId = checklistItemId;
        Passed = passed;
        Notes = notes;
        PhotoUrl = photoUrl;
    }

    public Guid InspectionId { get; private set; }
    public Guid ChecklistItemId { get; private set; }
    public bool Passed { get; private set; }
    public string? Notes { get; private set; }
    public string? PhotoUrl { get; private set; }
}

public sealed class QuarantineRecord : BaseEntity
{
    private QuarantineRecord() { }

    public QuarantineRecord(
        Guid warehouseId,
        Guid locationId,
        Guid itemId,
        decimal quantity,
        Guid uomId,
        string reason,
        Guid? batchId = null,
        Guid? serialId = null,
        Guid? inspectionId = null,
        string? notes = null)
    {
        WarehouseId = warehouseId;
        LocationId = locationId;
        ItemId = itemId;
        Quantity = quantity;
        UomId = uomId;
        Reason = reason;
        BatchId = batchId;
        SerialId = serialId;
        InspectionId = inspectionId;
        Notes = notes;
        Status = "Quarantined"; // Quarantined, Released, Destroyed, ReturnedToSupplier
        QuarantinedAt = DateTime.UtcNow;
    }

    public Guid WarehouseId { get; private set; }
    public Guid LocationId { get; private set; }
    public Guid ItemId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SerialId { get; private set; }
    public decimal Quantity { get; private set; }
    public Guid UomId { get; private set; }
    public string Reason { get; private set; } = null!;
    public Guid? InspectionId { get; private set; }
    public string Status { get; private set; } = "Quarantined";
    public DateTime QuarantinedAt { get; private set; }
    public DateTime? ReleasedAt { get; private set; }
    public string? ReleasedByUserId { get; private set; }
    public string? Notes { get; private set; }

    public void Release(string userId, string notes)
    {
        Status = "Released";
        ReleasedAt = DateTime.UtcNow;
        ReleasedByUserId = userId;
        Notes = (Notes ?? "") + " | Release Notes: " + notes;
    }
}
