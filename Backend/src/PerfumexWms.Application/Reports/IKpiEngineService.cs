namespace PerfumexWms.Application.Reports;

public interface IKpiEngineService
{
    Task<KpiSummaryDto> CalculateKpisAsync(Guid? warehouseId = null, DateTime? from = null, DateTime? to = null, CancellationToken ct = default);
}
