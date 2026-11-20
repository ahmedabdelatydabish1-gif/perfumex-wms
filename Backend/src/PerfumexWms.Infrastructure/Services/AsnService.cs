using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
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
        // 1. Resolve Supplier if missing or empty
        var supplierId = request.SupplierId;
        if (supplierId == Guid.Empty || !await _db.Suppliers.AnyAsync(s => s.Id == supplierId, cancellationToken))
        {
            var firstSupplier = await _db.Suppliers.FirstOrDefaultAsync(cancellationToken);
            if (firstSupplier != null) supplierId = firstSupplier.Id;
        }

        // 2. Resolve Warehouse if missing or empty
        var warehouseId = request.WarehouseId;
        if (warehouseId == Guid.Empty || !await _db.Warehouses.AnyAsync(w => w.Id == warehouseId, cancellationToken))
        {
            var firstWh = await _db.Warehouses.FirstOrDefaultAsync(cancellationToken);
            if (firstWh != null) warehouseId = firstWh.Id;
        }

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

        var defaultUom = await _db.Uoms.FirstOrDefaultAsync(cancellationToken);
        var defaultItem = await _db.Items.FirstOrDefaultAsync(cancellationToken);

        foreach (var l in request.Lines)
        {
            var itemId = l.ItemId;
            if (itemId == Guid.Empty || !await _db.Items.AnyAsync(i => i.Id == itemId, cancellationToken))
            {
                if (defaultItem != null) itemId = defaultItem.Id;
            }

            var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == itemId, cancellationToken);
            var uomId = l.UomId;
            if (uomId == Guid.Empty)
            {
                uomId = item?.BaseUomId ?? defaultUom?.Id ?? Guid.Empty;
            }

            asn.AddLine(itemId, l.ExpectedQuantity, uomId, l.ProductVariantId, l.ExpectedBatchCode, l.ExpectedExpiryDate, l.Notes);
        }

        _db.Asns.Add(asn);
        await _db.SaveChangesAsync(cancellationToken);

        // 3. Automatically schedule an Inbound Appointment so it reflects under Dock Appointments
        try
        {
            var dockLocation = await _db.Locations
                .FirstOrDefaultAsync(loc => loc.WarehouseId == warehouseId && (loc.Code == "R-01-01" || loc.Type == Domain.Warehouses.LocationType.Receiving || loc.StorageType == "Receiving"), cancellationToken)
                ?? await _db.Locations.FirstOrDefaultAsync(loc => loc.WarehouseId == warehouseId, cancellationToken);

            if (dockLocation != null)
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
                    request.VehicleInfo ?? request.CarrierName ?? "شاحنة المورد",
                    request.CarrierName ?? "سائق المورد المعتمد",
                    null,
                    Math.Max(1, totalQty / 50),
                    Math.Max(1, totalQty),
                    "فريق الاستلام المستودعي",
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
