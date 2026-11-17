namespace PerfumexWms.Application.Reports;

public interface IReportingService
{
    Task<IReadOnlyList<InventoryReportRowDto>> GetInventoryReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<InventoryAgingReportRowDto>> GetInventoryAgingReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<BrandAuthenticityReportRowDto>> GetBrandAuthenticityReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<InboundReportRowDto>> GetInboundReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<OutboundReportRowDto>> GetOutboundReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<TransferReportRowDto>> GetTransferReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<PerfumeOpsReportRowDto>> GetPerfumeOpsReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<WarehouseReportRowDto>> GetWarehouseReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<CountingReportRowDto>> GetCountingReportAsync(ReportFilterDto filter, CancellationToken ct = default);
    Task<IReadOnlyList<LaborReportRowDto>> GetLaborReportAsync(ReportFilterDto filter, CancellationToken ct = default);
}
