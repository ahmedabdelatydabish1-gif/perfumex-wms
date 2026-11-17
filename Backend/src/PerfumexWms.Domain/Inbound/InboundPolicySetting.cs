using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class InboundPolicySetting : BaseEntity
{
    private InboundPolicySetting() { }

    public InboundPolicySetting(
        Guid warehouseId,
        bool allowUnplannedReceiving = false,
        bool requireApprovalForUnplannedReceiving = true,
        decimal overReceiptTolerancePercentage = 5.0m,
        bool autoRouteToUnderInspection = true,
        string? notes = null)
    {
        WarehouseId = warehouseId;
        AllowUnplannedReceiving = allowUnplannedReceiving;
        RequireApprovalForUnplannedReceiving = requireApprovalForUnplannedReceiving;
        OverReceiptTolerancePercentage = overReceiptTolerancePercentage;
        AutoRouteToUnderInspection = autoRouteToUnderInspection;
        Notes = notes;
    }

    public Guid WarehouseId { get; private set; }
    public bool AllowUnplannedReceiving { get; private set; }
    public bool RequireApprovalForUnplannedReceiving { get; private set; }
    public decimal OverReceiptTolerancePercentage { get; private set; }
    public bool AutoRouteToUnderInspection { get; private set; }
    public string? Notes { get; private set; }

    public void Update(bool allowUnplanned, bool reqApproval, decimal tolerance, bool autoRoute)
    {
        AllowUnplannedReceiving = allowUnplanned;
        RequireApprovalForUnplannedReceiving = reqApproval;
        OverReceiptTolerancePercentage = tolerance;
        AutoRouteToUnderInspection = autoRoute;
    }
}
