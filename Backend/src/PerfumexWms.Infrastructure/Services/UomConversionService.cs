using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class UomConversionService(AppDbContext db) : IUomConversionService
{
    public async Task<decimal> ConvertToBaseUomAsync(Guid itemId, Guid fromUomId, decimal quantity, CancellationToken cancellationToken = default)
    {
        if (quantity == 0) return 0;

        // Find direct conversion where FromUomId matches and ToUom is the item's base unit
        var conversion = await db.ItemUomConversions
            .AsNoTracking()
            .Include(c => c.ToUom)
            .Where(c => c.ItemId == itemId && c.FromUomId == fromUomId && c.IsActive)
            .FirstOrDefaultAsync(cancellationToken);

        if (conversion != null)
        {
            return Math.Round(quantity * conversion.ConversionFactor, 4);
        }

        // Try inverse conversion
        var inverse = await db.ItemUomConversions
            .AsNoTracking()
            .Include(c => c.FromUom)
            .Where(c => c.ItemId == itemId && c.ToUomId == fromUomId && c.IsActive)
            .FirstOrDefaultAsync(cancellationToken);

        if (inverse != null && inverse.ConversionFactor > 0)
        {
            return Math.Round(quantity / inverse.ConversionFactor, 4);
        }

        throw new AppException("uom_conversion_missing", $"No conversion factor defined for SKU {itemId} from UOM {fromUomId}.", 400);
    }

    public async Task<decimal> ConvertAsync(Guid itemId, Guid fromUomId, Guid toUomId, decimal quantity, CancellationToken cancellationToken = default)
    {
        if (fromUomId == toUomId || quantity == 0) return quantity;

        // 1. Direct conversion
        var direct = await db.ItemUomConversions
            .AsNoTracking()
            .Where(c => c.ItemId == itemId && c.FromUomId == fromUomId && c.ToUomId == toUomId && c.IsActive)
            .FirstOrDefaultAsync(cancellationToken);

        if (direct != null)
        {
            return Math.Round(quantity * direct.ConversionFactor, 4);
        }

        // 2. Inverse conversion
        var inverse = await db.ItemUomConversions
            .AsNoTracking()
            .Where(c => c.ItemId == itemId && c.FromUomId == toUomId && c.ToUomId == fromUomId && c.IsActive)
            .FirstOrDefaultAsync(cancellationToken);

        if (inverse != null && inverse.ConversionFactor > 0)
        {
            return Math.Round(quantity / inverse.ConversionFactor, 4);
        }

        throw new AppException("uom_conversion_missing", $"No conversion factor configured for SKU {itemId} between UOM {fromUomId} and {toUomId}.", 400);
    }

    public async Task<IReadOnlyList<ItemUomConversionDto>> GetConversionsForItemAsync(Guid itemId, CancellationToken cancellationToken = default)
    {
        var list = await db.ItemUomConversions
            .AsNoTracking()
            .Include(c => c.FromUom)
            .Include(c => c.ToUom)
            .Where(c => c.ItemId == itemId)
            .OrderBy(c => c.FromUom!.Code)
            .ToListAsync(cancellationToken);

        return list.Select(c => new ItemUomConversionDto(
            c.Id,
            c.ItemId,
            c.FromUomId,
            c.FromUom?.Code ?? string.Empty,
            c.FromUom?.Name ?? string.Empty,
            c.ToUomId,
            c.ToUom?.Code ?? string.Empty,
            c.ToUom?.Name ?? string.Empty,
            c.ConversionFactor,
            c.Notes,
            c.IsActive)).ToList();
    }
}
