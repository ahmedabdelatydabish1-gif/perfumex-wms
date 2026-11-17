using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class SerialService(AppDbContext db) : ISerialService
{
    public async Task<SerialDto> GetByNumberAsync(Guid itemId, string number, CancellationToken cancellationToken = default)
    {
        var s = await db.Serials
            .Include(x => x.Item)
            .Include(x => x.ProductVariant)
            .Include(x => x.Batch)
            .Include(x => x.Warehouse)
            .Include(x => x.Location)
            .FirstOrDefaultAsync(x => x.ItemId == itemId && x.Number == number.Trim(), cancellationToken)
            ?? throw new AppException("serial_not_found", $"Serial {number} not found for item.", 404);

        return ToDto(s);
    }

    public async Task<SerialDto> RegisterSerialAsync(CreateSerialRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.Number))
            throw new AppException("serial_number_required", "Serial number is required.", 400);

        if (await db.Serials.AnyAsync(s => s.ItemId == request.ItemId && s.Number == request.Number.Trim(), cancellationToken))
            throw new AppException("serial_exists", $"Serial {request.Number} already registered for this item.", 409);

        var serial = new Serial(
            request.Number,
            request.ItemId,
            request.BatchId,
            request.ReceiptRef,
            request.WarehouseId,
            request.LocationId,
            request.Status,
            request.ProductVariantId,
            request.Notes);

        db.Serials.Add(serial);
        await db.SaveChangesAsync(cancellationToken);

        return await GetByNumberAsync(serial.ItemId, serial.Number, cancellationToken);
    }

    public async Task<SerialTrackingTimelineDto> GetSerialTimelineAsync(string serialNumber, CancellationToken cancellationToken = default)
    {
        var serial = await db.Serials
            .Include(x => x.Item)
            .Include(x => x.ProductVariant)
            .Include(x => x.Batch)
            .Include(x => x.Warehouse)
            .Include(x => x.Location)
            .FirstOrDefaultAsync(x => x.Number == serialNumber.Trim(), cancellationToken)
            ?? throw new AppException("serial_not_found", $"Serial {serialNumber} not found.", 404);

        var movements = await db.StockMovements
            .Include(m => m.FromLocation)
            .Include(m => m.ToLocation)
            .Include(m => m.FromStockStatus)
            .Include(m => m.ToStockStatus)
            .Where(m => m.SerialId == serial.Id)
            .OrderBy(m => m.Timestamp)
            .ToListAsync(cancellationToken);

        var history = movements.Select(m => new SerialMovementEventDto(
            m.Id,
            m.Type,
            m.Timestamp,
            m.DocumentRef,
            m.FromLocation?.Barcode,
            m.ToLocation?.Barcode,
            m.FromStockStatus?.Name,
            m.ToStockStatus?.Name,
            m.UserId,
            m.Reason)).ToList();

        return new SerialTrackingTimelineDto(ToDto(serial), history);
    }

    private static SerialDto ToDto(Serial s) => new(
        s.Id,
        s.Number,
        s.ItemId,
        s.Item?.Sku ?? string.Empty,
        s.Item?.NameEn ?? string.Empty,
        s.ProductVariantId,
        s.ProductVariant?.VariantSku,
        s.BatchId,
        s.Batch?.Number,
        s.ReceiptRef,
        s.WarehouseId,
        s.Warehouse?.Name,
        s.LocationId,
        s.Location?.Barcode,
        s.Status,
        s.Notes);
}
