using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class SupplierPerformanceRecord : BaseEntity
{
    private SupplierPerformanceRecord() { }

    public SupplierPerformanceRecord(
        Guid supplierId,
        int periodYear,
        int periodMonth,
        int totalOrders,
        decimal onTimeDeliveryRate,
        decimal qcPassRate,
        decimal receivingAccuracyRate)
    {
        SupplierId = supplierId;
        PeriodYear = periodYear;
        PeriodMonth = periodMonth;
        TotalOrders = Math.Max(0, totalOrders);
        OnTimeDeliveryRate = Math.Clamp(onTimeDeliveryRate, 0, 100);
        QcPassRate = Math.Clamp(qcPassRate, 0, 100);
        ReceivingAccuracyRate = Math.Clamp(receivingAccuracyRate, 0, 100);
        CalculatedAtUtc = DateTime.UtcNow;
    }

    public Guid SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }
    public int PeriodYear { get; private set; }
    public int PeriodMonth { get; private set; }
    public int TotalOrders { get; private set; }
    public decimal OnTimeDeliveryRate { get; private set; }
    public decimal QcPassRate { get; private set; }
    public decimal ReceivingAccuracyRate { get; private set; }
    public DateTime CalculatedAtUtc { get; private set; } = DateTime.UtcNow;
}
