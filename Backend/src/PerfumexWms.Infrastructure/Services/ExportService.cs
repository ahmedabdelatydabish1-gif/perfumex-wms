using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.ImportExport;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ExportService(AppDbContext db) : IExportService
{
    public async Task<byte[]> ExportEntityListAsync(string entityType, CancellationToken ct = default)
    {
        if (!entityType.Equals("Items", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Export is currently supported for Items only.", nameof(entityType));

        var rows = await db.Items.AsNoTracking()
            .Include(item => item.Category)
            .Include(item => item.Brand)
            .Include(item => item.BaseUom)
            .Include(item => item.TrackingMethod)
            .OrderBy(item => item.Sku)
            .Take(5000)
            .ToListAsync(ct);

        var csv = new StringBuilder();
        csv.AppendLine("SKU,NameEn,NameAr,CategoryCode,BrandCode,BaseUom,Barcode,TrackingMethod,MinStock,MaxStock");
        foreach (var item in rows)
        {
            var values = new[]
            {
                item.Sku,
                item.NameEn,
                item.NameAr ?? string.Empty,
                item.Category?.Code ?? string.Empty,
                item.Brand?.Code ?? string.Empty,
                item.BaseUom?.Code ?? string.Empty,
                item.Barcode ?? string.Empty,
                item.TrackingMethod?.Code ?? string.Empty,
                item.MinStock?.ToString(CultureInfo.InvariantCulture) ?? string.Empty,
                item.MaxStock?.ToString(CultureInfo.InvariantCulture) ?? string.Empty,
            };
            csv.AppendLine(string.Join(",", values.Select(EscapeCsv)));
        }

        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        return encoding.GetPreamble().Concat(encoding.GetBytes(csv.ToString())).ToArray();
    }

    private static string EscapeCsv(string? value)
    {
        var text = value ?? string.Empty;
        if (!text.Contains(',') && !text.Contains('"') && !text.Contains('\r') && !text.Contains('\n')) return text;
        return $"\"{text.Replace("\"", "\"\"")}\"";
    }
}
