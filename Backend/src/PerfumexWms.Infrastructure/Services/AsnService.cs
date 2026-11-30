using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Localization;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class AsnService : IAsnService
{
    private readonly AppDbContext _db;

    public AsnService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<AsnDto> CreateAsnAsync(CreateAsnRequest request, CancellationToken cancellationToken = default)
    {
        // Every reference must exist. v1 replaced a missing or unknown supplier, warehouse or item with the first row of
        // the table, which booked goods against records nobody chose (tasks20 T241); now the request is refused, naming the field.
        var errors = new List<FieldError>();
        if (request.SupplierId == Guid.Empty || !await _db.Suppliers.AnyAsync(s => s.Id == request.SupplierId, cancellationToken))
            errors.Add(new FieldError("supplierId", "not_found", MessageKeys.LookupNotFound));
        if (request.WarehouseId == Guid.Empty || !await _db.Warehouses.AnyAsync(w => w.Id == request.WarehouseId, cancellationToken))
            errors.Add(new FieldError("warehouseId", "not_found", MessageKeys.LookupNotFound));
        if (request.Lines is not { Count: > 0 })
            errors.Add(new FieldError("lines", "required", MessageKeys.Required));

        var lines = new List<(CreateAsnLineRequest Line, Guid UomId)>();
        for (var i = 0; i < (request.Lines?.Count ?? 0); i++)
        {
            var l = request.Lines![i];
            var item = l.ItemId == Guid.Empty ? null : await _db.Items.AsNoTracking().Where(x => x.Id == l.ItemId).Select(x => new { x.BaseUomId }).FirstOrDefaultAsync(cancellationToken);
            if (item is null) errors.Add(new FieldError($"lines[{i}].itemId", "not_found", MessageKeys.LookupNotFound));
            if (l.ExpectedQuantity <= 0) errors.Add(new FieldError($"lines[{i}].expectedQuantity", "invalid", MessageKeys.InvalidValue));
            // No unit given: the item's own base unit (a fact of the item, not a guess).
            var uomId = l.UomId == Guid.Empty ? item?.BaseUomId ?? Guid.Empty : l.UomId;
            if (item is not null && (uomId == Guid.Empty || !await _db.Uoms.AnyAsync(u => u.Id == uomId, cancellationToken)))
                errors.Add(new FieldError($"lines[{i}].uomId", "not_found", MessageKeys.LookupNotFound));
            lines.Add((l, uomId));
        }
        if (errors.Count > 0) throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, errors);

        var supplierId = request.SupplierId;
        var warehouseId = request.WarehouseId;
        var count = await _db.Asns.CountAsync(cancellationToken);
        var asnNumber = $"ASN-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var asn = new Asn(
            asnNumber,
            supplierId,
            request.PoReference,
            request.ExpectedArrivalDate,
            warehouseId,
            request.VehicleInfo,
            request.ShippingReference,
            request.CarrierName,
            request.Notes);

        foreach (var (l, uomId) in lines)
            asn.AddLine(l.ItemId, l.ExpectedQuantity, uomId, l.ProductVariantId, l.ExpectedBatchCode, l.ExpectedExpiryDate, l.Notes);

        _db.Asns.Add(asn);
        await _db.SaveChangesAsync(cancellationToken);

        // 3. Automatically schedule an Inbound Appointment so it reflects under Dock Appointments
        try
        {
            var dockLocation = await _db.Locations
                .FirstOrDefaultAsync(loc => loc.WarehouseId == warehouseId && (loc.Code == "R-01-01" || loc.Type == Domain.Warehouses.LocationType.Receiving || loc.StorageType == "Receiving"), cancellationToken)
                ?? await _db.Locations.FirstOrDefaultAsync(loc => loc.WarehouseId == warehouseId, cancellationToken);

            // The automatic booking takes the dock only when it is free in that window; otherwise a person books it.
            if (dockLocation != null && !await _db.InboundAppointments.AnyAsync(x => x.DockLocationId == dockLocation.Id && x.Status != "Cancelled"
                    && x.ScheduledStartTime < request.ExpectedArrivalDate.AddHours(2) && x.ScheduledEndTime > request.ExpectedArrivalDate, cancellationToken))
            {
                var apptCount = await _db.InboundAppointments.CountAsync(cancellationToken);
                var apptNumber = $"APP-{DateTime.UtcNow:yyyyMMdd}-{apptCount + 1:D4}";
                var startTime = request.ExpectedArrivalDate;
                if (startTime < DateTime.UtcNow) startTime = DateTime.UtcNow.AddHours(1);
                var endTime = startTime.AddHours(2);

                var totalQty = (int)request.Lines.Sum(x => x.ExpectedQuantity);

                var appt = new InboundAppointment(
                    apptNumber,
                    asn.Id,
                    warehouseId,
                    dockLocation.Id,
                    startTime,
                    endTime,
                    request.VehicleInfo,
                    null,
                    null,
                    Math.Max(1, totalQty / 50),
                    Math.Max(1, totalQty),
                    null,
                    $"موعد مجدول تلقائياً لإشعار الشحن {asn.AsnNumber} (مرجع أمر الشراء: {request.PoReference})");

                _db.InboundAppointments.Add(appt);
                await _db.SaveChangesAsync(cancellationToken);
            }
        }
        catch
        {
            // Safeguard: ASN is already saved and preserved even if appointment edge-case occurs
        }

        return await GetAsnByIdAsync(asn.Id, cancellationToken);
    }

    public async Task<AsnDto> GetAsnByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var asn = await _db.Asns
            .Include(x => x.Lines)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("asn_not_found", "ASN record not found.", 404);

        var supplier = await _db.Suppliers.FirstOrDefaultAsync(s => s.Id == asn.SupplierId, cancellationToken);
        var warehouse = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == asn.WarehouseId, cancellationToken);

        var linesDto = new List<AsnLineDto>();
        foreach (var l in asn.Lines)
        {
            var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == l.ItemId, cancellationToken);
            var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == l.UomId, cancellationToken);
            linesDto.Add(new AsnLineDto(
                l.Id, l.AsnId, l.ItemId, item?.Sku, item?.NameEn, l.ProductVariantId,
                l.ExpectedQuantity, l.ReceivedQuantity, l.UomId, uom?.Code,
                l.ExpectedBatchCode, l.ExpectedExpiryDate, l.Notes));
        }

        return new AsnDto(
            asn.Id, asn.AsnNumber, asn.SupplierId, supplier?.NameEn, asn.PoReference,
            asn.ExpectedArrivalDate, asn.WarehouseId, warehouse?.Name, asn.VehicleInfo,
            asn.ShippingReference, asn.CarrierName, asn.Status, asn.Notes,
            asn.ArrivedAt, asn.CompletedAt, linesDto);
    }

    public async Task<IReadOnlyList<AsnDto>> GetAsnsAsync(Guid? warehouseId = null, string? status = null, CancellationToken cancellationToken = default)
    {
        var query = _db.Asns.Include(x => x.Lines).AsQueryable();
        if (warehouseId.HasValue && warehouseId != Guid.Empty) query = query.Where(x => x.WarehouseId == warehouseId);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(x => x.Status == status);

        var list = await query.OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(cancellationToken);
        var result = new List<AsnDto>();
        foreach (var a in list)
        {
            result.Add(await GetAsnByIdAsync(a.Id, cancellationToken));
        }
        return result;
    }

    public async Task<AsnDto> TransitionStatusAsync(Guid id, string newStatus, CancellationToken cancellationToken = default)
    {
        var asn = await _db.Asns.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("asn_not_found", "ASN record not found.", 404);

        asn.TransitionStatus(newStatus);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetAsnByIdAsync(id, cancellationToken);
    }
}
