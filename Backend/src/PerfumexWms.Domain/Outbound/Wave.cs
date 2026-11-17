using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Outbound;

public enum PickingMethod
{
    SingleOrder = 1,
    Batch = 2,
    Zone = 3,
    Cluster = 4
}

public enum WaveStatus
{
    Planned = 1,
    Released = 2,
    InPicking = 3,
    Completed = 4,
    Cancelled = 5
}

public sealed class Wave : BaseEntity
{
    private readonly List<WaveOrder> _orders = [];

    private Wave() { }

    public Wave(
        string waveNumber,
        Guid warehouseId,
        PickingMethod pickingMethod = PickingMethod.Batch,
        int priority = 1,
        string? assignedTeam = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(waveNumber)) throw new ArgumentException("Wave number is required.", nameof(waveNumber));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));

        WaveNumber = waveNumber.Trim().ToUpperInvariant();
        WarehouseId = warehouseId;
        PickingMethod = pickingMethod;
        Priority = priority;
        AssignedTeam = assignedTeam;
        Status = WaveStatus.Planned;
        Notes = notes;
    }

    public string WaveNumber { get; private set; } = string.Empty;
    public Guid WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }
    public PickingMethod PickingMethod { get; private set; }
    public WaveStatus Status { get; private set; }
    public int Priority { get; private set; }
    public string? AssignedTeam { get; private set; }
    public decimal TotalQuantity { get; private set; }
    public int TotalOrders { get; private set; }
    public int TotalLines { get; private set; }
    public DateTimeOffset? ReleasedAt { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<WaveOrder> Orders => _orders.AsReadOnly();

    public void AddOrder(Guid salesOrderId, int sequence)
    {
        if (Status != WaveStatus.Planned)
            throw new InvalidOperationException("Cannot add orders to a wave that is already released.");
        if (_orders.Any(o => o.SalesOrderId == salesOrderId)) return;

        _orders.Add(new WaveOrder(Id, salesOrderId, sequence));
        TotalOrders = _orders.Count;
    }

    public void Release()
    {
        if (Status != WaveStatus.Planned)
            throw new InvalidOperationException($"Cannot release wave in status {Status}.");
        if (_orders.Count == 0)
            throw new InvalidOperationException("Cannot release empty wave.");

        Status = WaveStatus.Released;
        ReleasedAt = DateTimeOffset.UtcNow;
    }

    public void StartPicking()
    {
        Status = WaveStatus.InPicking;
    }

    public void Complete()
    {
        Status = WaveStatus.Completed;
        CompletedAt = DateTimeOffset.UtcNow;
    }

    public void Cancel()
    {
        Status = WaveStatus.Cancelled;
    }

    public void SetTotals(decimal qty, int lines)
    {
        TotalQuantity = qty;
        TotalLines = lines;
    }
}

public sealed class WaveOrder : BaseEntity
{
    private WaveOrder() { }

    internal WaveOrder(Guid waveId, Guid salesOrderId, int sequenceOrder)
    {
        WaveId = waveId;
        SalesOrderId = salesOrderId;
        SequenceOrder = sequenceOrder;
        Status = "Assigned";
    }

    public Guid WaveId { get; private set; }
    public Wave? Wave { get; private set; }
    public Guid SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public int SequenceOrder { get; private set; }
    public string Status { get; private set; }

    public void MarkPicked() => Status = "Picked";
    public void MarkCompleted() => Status = "Completed";
}
