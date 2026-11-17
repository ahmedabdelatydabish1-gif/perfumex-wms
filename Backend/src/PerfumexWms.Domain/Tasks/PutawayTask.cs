using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Tasks;

public class PutawayTask : BaseEntity
{
    public Guid WarehouseTaskId { get; private set; }
    public Guid? GrnId { get; private set; }
    public Guid? GrnLineId { get; private set; }
    public Guid? QcInspectionId { get; private set; }

    public Guid SourceLocationId { get; private set; }
    public Guid SuggestedDestinationLocationId { get; private set; }
    public Guid? ActualDestinationLocationId { get; private set; }

    public Guid ItemId { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SerialId { get; private set; }
    public Guid? PackagingUnitId { get; private set; }
    public decimal Quantity { get; private set; }

    public string PutawayMethod { get; private set; } = "Direct"; // Direct, Staged, CrossDock
    public bool IsOverridden { get; private set; }
    public string? OverrideReason { get; private set; }
    public Guid? OverrideApprovedByUserId { get; private set; }

    public WarehouseTask? WarehouseTask { get; private set; }

    private PutawayTask() { }

    public PutawayTask(
        Guid warehouseTaskId,
        Guid sourceLocationId,
        Guid suggestedDestinationLocationId,
        Guid itemId,
        decimal quantity,
        Guid? grnId = null,
        Guid? qcInspectionId = null,
        Guid? batchId = null,
        Guid? serialId = null,
        Guid? packagingUnitId = null)
    {
        WarehouseTaskId = warehouseTaskId;
        SourceLocationId = sourceLocationId;
        SuggestedDestinationLocationId = suggestedDestinationLocationId;
        ItemId = itemId;
        Quantity = quantity;
        GrnId = grnId;
        QcInspectionId = qcInspectionId;
        BatchId = batchId;
        SerialId = serialId;
        PackagingUnitId = packagingUnitId;
    }

    public void ConfirmPutaway(Guid actualLocationId, string? overrideReason = null, Guid? overrideApprovedBy = null)
    {
        ActualDestinationLocationId = actualLocationId;
        if (actualLocationId != SuggestedDestinationLocationId)
        {
            IsOverridden = true;
            OverrideReason = overrideReason;
            OverrideApprovedByUserId = overrideApprovedBy;
        }
    }
}
