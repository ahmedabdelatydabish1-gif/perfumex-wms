using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class CrossDockOrder : BaseEntity
{
    private CrossDockOrder() { }

    public CrossDockOrder(
        string crossDockNumber,
        Guid grnId,
        Guid salesOrderId,
        Guid itemId,
        decimal quantity,
        Guid uomId,
        Guid stagingLocationId,
        bool requiresQcPass = true,
        string? notes = null)
    {
        CrossDockNumber = crossDockNumber;
        GrnId = grnId;
        SalesOrderId = salesOrderId;
        ItemId = itemId;
        Quantity = quantity;
        UomId = uomId;
        StagingLocationId = stagingLocationId;
        RequiresQcPass = requiresQcPass;
        QcPassed = !requiresQcPass;
        Status = "PendingQc"; // PendingQc, ReadyForStaging, Staged, Dispatched, Cancelled
        Notes = notes;
    }

    public string CrossDockNumber { get; private set; } = null!;
    public Guid GrnId { get; private set; }
    public Guid SalesOrderId { get; private set; }
    public Guid ItemId { get; private set; }
    public decimal Quantity { get; private set; }
    public Guid UomId { get; private set; }
    public Guid StagingLocationId { get; private set; }
    public bool RequiresQcPass { get; private set; }
    public bool QcPassed { get; private set; }
    public string Status { get; private set; } = "PendingQc";
    public string? Notes { get; private set; }

    public void PassQc()
    {
        QcPassed = true;
        Status = "ReadyForStaging";
    }

    public void MarkStaged()
    {
        Status = "Staged";
    }
}
