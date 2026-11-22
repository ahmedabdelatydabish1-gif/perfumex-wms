using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using PerfumexWms.Application.Reports;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ReportExportService(IReportingService reporting) : IReportExportService
{
    public async Task<byte[]> ExportReportAsync(ReportExportRequest request, CancellationToken ct = default)
    {
        var filter = request.Filter ?? new ReportFilterDto();
        var reportType = request.ReportType.Trim().ToLowerInvariant();

        return reportType switch
        {
            "inventory" => ToCsv(
                ["كود الصنف", "اسم الصنف", "العلامة التجارية", "الفئة", "المخزن", "الموقع", "الدفعة", "الحالة", "الموجود", "المحجوز", "المتاح", "الوحدة"],
                await reporting.GetInventoryReportAsync(filter, ct),
                r => [r.Sku, r.ItemName, r.BrandName, r.CategoryName, r.WarehouseName, r.LocationCode, r.BatchNumber, r.Status, r.OnHandQuantity, r.ReservedQuantity, r.AvailableQuantity, r.Uom]),
            "inventory-aging" => ToCsv(
                ["كود الصنف", "اسم الصنف", "الدفعة", "تاريخ الصلاحية", "الأيام حتى الصلاحية", "الكمية", "المخزن", "مستوى التنبيه"],
                await reporting.GetInventoryAgingReportAsync(filter, ct),
                r => [r.Sku, r.ItemName, r.BatchNumber, r.ExpiryDate, r.DaysUntilExpiry, r.Quantity, r.WarehouseName, r.RiskLevel]),
            "brand" or "brand-authenticity" => ToCsv(
                ["العلامة التجارية", "بلد المنشأ", "عدد الأصناف"],
                await reporting.GetBrandAuthenticityReportAsync(filter, ct),
                r => [r.BrandName, r.CountryOfOrigin, r.TotalItems]),
            "inbound" => ToCsv(
                ["إشعار الشحن", "إشعار الاستلام", "المورد", "تاريخ الاستلام", "الكمية المتوقعة", "الكمية المستلمة", "الفرق", "نسبة الفرق"],
                await reporting.GetInboundReportAsync(filter, ct),
                r => [r.AsnNumber, r.GrnNumber, r.SupplierName, r.ReceivedDate, r.ExpectedQty, r.ReceivedQty, r.VarianceQty, r.VariancePercent]),
            "outbound" => ToCsv(
                ["رقم الطلب", "العميل", "تاريخ الطلب", "الحالة", "البنود المطلوبة"],
                await reporting.GetOutboundReportAsync(filter, ct),
                r => [r.OrderNumber, r.CustomerName, r.OrderDate, r.FulfillmentStatus, r.OrderedLines]),
            "transfers" => ToCsv(
                ["رقم التحويل", "من مخزن", "إلى مخزن", "الحالة", "الكمية المحولة", "فرق الكمية", "التاريخ"],
                await reporting.GetTransferReportAsync(filter, ct),
                r => [r.TransferNumber, r.SourceWarehouse, r.DestinationWarehouse, r.Status, r.TotalQuantity, r.VarianceQuantity, r.CreatedAt]),
            "perfume-ops" => ToCsv(
                ["نوع العملية", "رقم العملية", "كود الصنف المصدر", "الكمية المستخدمة", "الناتج", "الفاقد", "نسبة الفاقد", "تاريخ التنفيذ"],
                await reporting.GetPerfumeOpsReportAsync(filter, ct),
                r => [r.OperationType, r.ReferenceNumber, r.SourceSku, r.SourceQuantity, r.OutputQuantity, r.LossQuantity, r.LossPercentage, r.ExecutedAt]),
            "warehouse" => ToCsv(
                ["المخزن", "إجمالي المواقع", "المواقع المشغولة", "نسبة الإشغال"],
                await reporting.GetWarehouseReportAsync(filter, ct),
                r => [r.WarehouseName, r.TotalLocations, r.OccupiedLocations, r.UtilizationPercentage]),
            "counting" => ToCsv(
                ["رقم الجرد", "المخزن", "نطاق الجرد", "أصناف تم عدّها", "عدد الفروقات", "دقة الجرد", "تاريخ الإكمال"],
                await reporting.GetCountingReportAsync(filter, ct),
                r => [r.CountNumber, r.WarehouseName, r.CountType, r.TotalItemsCounted, r.DiscrepancyCount, r.InventoryAccuracyRate, r.CompletedAt]),
            "labor" => ToCsv(
                ["اسم المستخدم"],
                await reporting.GetLaborReportAsync(filter, ct),
                r => [r.EmployeeName]),
            _ => throw new ArgumentException($"Unsupported report type: {request.ReportType}", nameof(request.ReportType)),
        };
    }

    private static byte[] ToCsv<T>(string[] headers, IEnumerable<T> data, Func<T, object?[]> project)
    {
        var lines = new List<string[]> { headers };
        lines.AddRange(data.Select(row => project(row).Select(ToCell).ToArray()));
        var csv = string.Join("\r\n", lines.Select(row => string.Join(",", row.Select(EscapeCsv))));
        var body = Encoding.UTF8.GetBytes(csv);
        return Encoding.UTF8.GetPreamble().Concat(body).ToArray();
    }

    private static string ToCell(object? value) => value switch
    {
        null => string.Empty,
        DateTime date => date.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
        DateTimeOffset date => date.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
        IFormattable formatted => formatted.ToString(null, CultureInfo.InvariantCulture) ?? string.Empty,
        _ => value.ToString() ?? string.Empty,
    };

    private static string EscapeCsv(string value)
    {
        var escaped = value.Replace("\"", "\"\"");
        return escaped.IndexOfAny([',', '"', '\r', '\n']) >= 0 ? $"\"{escaped}\"" : escaped;
    }
}
