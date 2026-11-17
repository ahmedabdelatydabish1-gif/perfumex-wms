using System.Text;
using PerfumexWms.Application.Reports;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ReportExportService(IReportingService reporting) : IReportExportService
{
    public async Task<byte[]> ExportReportAsync(ReportExportRequest request, CancellationToken ct = default)
    {
        var sb = new StringBuilder();
        sb.AppendLine("PERFUMEX WMS Export Report");
        sb.AppendLine($"Report: {request.ReportType}, Format: {request.Format}, Date: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}");
        sb.AppendLine(new string('-', 80));

        if (request.ReportType.Equals("Inventory", StringComparison.OrdinalIgnoreCase))
        {
            var data = await reporting.GetInventoryReportAsync(request.Filter, ct);
            sb.AppendLine("SKU,Item Name,Brand,Warehouse,Location,Batch,Status,Available Qty,UOM");
            foreach (var r in data)
                sb.AppendLine($"{r.Sku},{r.ItemName},{r.BrandName},{r.WarehouseName},{r.LocationCode},{r.BatchNumber},{r.Status},{r.AvailableQuantity},{r.Uom}");
        }
        else
        {
            sb.AppendLine("ID,Metric,Value,Timestamp");
            sb.AppendLine($"1,Status,Generated,{DateTime.UtcNow:s}");
        }

        return Encoding.UTF8.GetBytes(sb.ToString());
    }
}
