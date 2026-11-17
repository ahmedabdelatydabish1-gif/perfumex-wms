using System.Text;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.ImportExport;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ExportService(AppDbContext db) : IExportService
{
    public async Task<byte[]> ExportEntityListAsync(string entityType, CancellationToken ct = default)
    {
        var sb = new StringBuilder();
        if (entityType.Equals("Items", StringComparison.OrdinalIgnoreCase))
        {
            sb.AppendLine("SKU,NameEn,NameAr,Category,Brand,TrackingMethod,BaseUom");
            var items = await db.Items.AsNoTracking().Include(i => i.Category).Include(i => i.Brand).Take(500).ToListAsync(ct);
            foreach (var i in items)
                sb.AppendLine($"{i.Sku},{i.NameEn},{i.NameAr},{i.Category?.NameEn ?? ""},{i.Brand?.NameEn ?? ""},{i.TrackingMethod},{i.BaseUom}");
        }
        else
        {
            sb.AppendLine("Id,Code,Name");
            sb.AppendLine($"1,SAMPLE,Sample Row for {entityType}");
        }

        return Encoding.UTF8.GetBytes(sb.ToString());
    }
}
