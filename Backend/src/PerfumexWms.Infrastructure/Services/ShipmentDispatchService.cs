using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ShipmentDispatchService : IShipmentDispatchService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _stockPostingService;

    public ShipmentDispatchService(AppDbContext db, IStockPostingService stockPostingService)
    {
        _db = db;
        _stockPostingService = stockPostingService;
    }

    public async Task<ShipmentDto> CreateShipmentAsync(CreateShipmentRequest request, CancellationToken ct = default)
    {
        var order = await _db.SalesOrders
            .Include(o => o.Lines)
            .FirstOrDefaultAsync(o => o.Id == request.SalesOrderId, ct)
            ?? throw new NotFoundException("SalesOrder", request.SalesOrderId);

        // Prevent double shipping
        var existingShipment = await _db.Shipments
            .FirstOrDefaultAsync(s => s.SalesOrderId == request.SalesOrderId && s.Status != ShipmentStatus.Cancelled, ct);

        if (existingShipment != null)
        {
            throw new AppException("shipment_already_exists", $"A shipment ({existingShipment.ShipmentNumber}) already exists for Sales Order {order.OrderNumber}. Double shipping prevented.", 400);
        }

        string shipmentNum = $"SHP-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        var shipment = new Shipment(
            shipmentNum,
            request.SalesOrderId,
            request.WarehouseId,
            request.Carrier ?? order.Carrier,
            request.TrackingNumber,
            request.ShippingMethod,
            request.DestinationAddress ?? order.DeliveryAddress);

        // Find packages from packing order if available
        var packingOrder = await _db.PackingOrders
            .Include(p => p.Packages)
            .FirstOrDefaultAsync(p => p.SalesOrderId == request.SalesOrderId, ct);

        if (packingOrder != null)
        {
            shipment.UpdatePackageCount(packingOrder.TotalPackages, packingOrder.TotalWeight);
        }

        // Check for partial shipment
        decimal shippedQty = order.PickedQuantity;
        decimal totalOrdered = order.TotalQuantity;
        if (shippedQty < totalOrdered)
        {
            decimal remainingQty = totalOrdered - shippedQty;
            string backorderRef = $"BO-{order.OrderNumber}";
            var partialRecord = new PartialShipmentRecord(order.Id, shipment.Id, shippedQty, remainingQty, backorderRef);
            _db.PartialShipmentRecords.Add(partialRecord);
        }

        _db.Shipments.Add(shipment);
        await _db.SaveChangesAsync(ct);

        return MapShipmentToDto(shipment, order.OrderNumber);
    }

    public async Task<ShipmentDto> GetShipmentByIdAsync(Guid shipmentId, CancellationToken ct = default)
    {
        var shipment = await _db.Shipments
            .Include(s => s.SalesOrder)
            .FirstOrDefaultAsync(s => s.Id == shipmentId, ct)
            ?? throw new NotFoundException("Shipment", shipmentId);

        return MapShipmentToDto(shipment, shipment.SalesOrder?.OrderNumber ?? "");
    }

    public async Task<IReadOnlyCollection<ShipmentDto>> GetShipmentsAsync(
        Guid warehouseId,
        ShipmentStatus? status = null,
        CancellationToken ct = default)
    {
        var query = _db.Shipments.Include(s => s.SalesOrder).Where(s => s.WarehouseId == warehouseId);
        if (status.HasValue) query = query.Where(s => s.Status == status.Value);

        var list = await query.OrderByDescending(s => s.CreatedAt).ToListAsync(ct);
        return list.Select(s => MapShipmentToDto(s, s.SalesOrder?.OrderNumber ?? "")).ToList();
    }

    public async Task<ShipmentConsolidationDto> ConsolidateShipmentsAsync(
        ConsolidateShipmentsRequest request,
        CancellationToken ct = default)
    {
        if (request.ShipmentIds.Count == 0)
        {
            throw new AppException("empty_consolidation", "At least one shipment is required for consolidation.", 400);
        }

        var shipments = await _db.Shipments
            .Where(s => request.ShipmentIds.Contains(s.Id))
            .ToListAsync(ct);

        string consNum = $"CNS-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        var consolidation = new ShipmentConsolidation(consNum, request.Carrier, request.DestinationHub);
        _db.ShipmentConsolidations.Add(consolidation);

        foreach (var s in shipments)
        {
            s.AssignConsolidation(consolidation.Id);
        }

        await _db.SaveChangesAsync(ct);

        return new ShipmentConsolidationDto(
            consolidation.Id,
            consolidation.ConsolidationNumber,
            consolidation.Carrier,
            consolidation.DestinationHub,
            consolidation.Status);
    }

    public async Task<LoadingSessionDto> StartLoadingSessionAsync(
        CreateLoadingSessionRequest request,
        CancellationToken ct = default)
    {
        var shipment = await _db.Shipments.FirstOrDefaultAsync(s => s.Id == request.ShipmentId, ct)
            ?? throw new NotFoundException("Shipment", request.ShipmentId);

        // tasks20 T142 (F47): the expected count is the packages packed for this order, not a number typed in.
        var expected = await PackagesOfOrder(shipment.SalesOrderId).CountAsync(ct);
        if (expected == 0)
            throw new AppException("nothing_packed", "No packages are packed for this shipment's order.", 409);
        string sesNum = $"LOD-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        var session = new LoadingSession(sesNum, shipment.Id, request.VehicleNumber, expected);

        shipment.StartLoading();
        _db.LoadingSessions.Add(session);
        await _db.SaveChangesAsync(ct);

        return MapLoadingSessionToDto(session);
    }

    public async Task<LoadingSessionDto> ScanLoadingPackageAsync(
        ScanLoadingPackageRequest request,
        CancellationToken ct = default)
    {
        var session = await _db.LoadingSessions.FirstOrDefaultAsync(s => s.Id == request.LoadingSessionId, ct)
            ?? throw new NotFoundException("LoadingSession", request.LoadingSessionId);

        if (session.Status != "Open")
        {
            throw new AppException("session_closed", "Loading session is already closed.", 400);
        }

        var shipmentOrderId = await _db.Shipments.Where(s => s.Id == session.ShipmentId).Select(s => s.SalesOrderId).FirstAsync(ct);
        var barcode = request.ScannedPackageBarcode.Trim();
        // Only a package of this shipment's order goes on this truck, and each one counts once (v1 counted any scan).
        if (!await PackagesOfOrder(shipmentOrderId).AnyAsync(p => p.PackageBarcode == barcode, ct))
            throw new AppException("package_not_in_shipment", $"Package {barcode} does not belong to this shipment.", 409);
        if (!session.Load(barcode))
            throw new AppException("package_already_loaded", $"Package {barcode} is already on the truck.", 409);
        await _db.SaveChangesAsync(ct);

        return MapLoadingSessionToDto(session);
    }

    public async Task<LoadingSessionDto> CloseLoadingSessionAsync(Guid loadingSessionId, CancellationToken ct = default)
    {
        var session = await _db.LoadingSessions.FirstOrDefaultAsync(s => s.Id == loadingSessionId, ct)
            ?? throw new NotFoundException("LoadingSession", loadingSessionId);

        // tasks20 T168 (F55): a camera pallet or carton count that differs from the packed packages blocks closing until a person
        // resolves it (POST /api/v1/vision/events/{id}/resolve).
        var openMismatch = await _db.VisionEvents.AnyAsync(e => e.LoadingSessionId == session.Id && e.Outcome == "Mismatch" && e.ResolvedAt == null, ct);
        if (openMismatch)
            throw new AppException("vision_count_mismatch", "The camera count does not match the shipment. A person must resolve it before the loading is closed.", 409);

        session.Close();
        await _db.SaveChangesAsync(ct);

        return MapLoadingSessionToDto(session);
    }

    public async Task<DispatchDto> DispatchShipmentAsync(
        CreateDispatchRequest request,
        CancellationToken ct = default)
    {
        var shipment = await _db.Shipments
            .Include(s => s.SalesOrder).ThenInclude(o => o.Lines).ThenInclude(l => l.Item)
            .FirstOrDefaultAsync(s => s.Id == request.ShipmentId, ct)
            ?? throw new NotFoundException("Shipment", request.ShipmentId);

        if (shipment.Status == ShipmentStatus.Shipped)
        {
            throw new AppException("shipment_already_shipped", "Shipment has already been dispatched. Double shipping prevented.", 400);
        }

        // No truck leaves before the full match: a closed loading session with every packed package scanned (tasks20 T142).
        var sessions = await _db.LoadingSessions.Where(l => l.ShipmentId == shipment.Id).ToListAsync(ct);
        if (!sessions.Any(l => l.FullyMatched))
            throw new AppException("loading_not_matched",
                "The truck cannot leave: the loading is not closed with every package of the shipment scanned.", 409);

        // tasks20 T144 (F45): the shipment plan is complete before dispatch: carrier, the vehicle that was loaded, driver and seal.
        var missing = new List<FieldError>();
        if (string.IsNullOrWhiteSpace(shipment.Carrier)) missing.Add(new FieldError("carrier", "required", "validation.required"));
        if (string.IsNullOrWhiteSpace(request.DriverName)) missing.Add(new FieldError("driverName", "required", "validation.required"));
        if (string.IsNullOrWhiteSpace(request.SealNumber)) missing.Add(new FieldError("sealNumber", "required", "validation.required"));
        if (string.IsNullOrWhiteSpace(request.VehicleNumber)
            || !sessions.Any(l => l.FullyMatched && string.Equals(l.VehicleNumber, request.VehicleNumber.Trim(), StringComparison.OrdinalIgnoreCase)))
            missing.Add(new FieldError("vehicleNumber", "not_loaded", "validation.invalid_value"));
        if (missing.Count > 0)
            throw new AppException("shipment_plan_incomplete", "validation.validation_failed", 400, missing);

        string dispNum = $"DSP-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        var dispatch = new Dispatch(
            dispNum,
            shipment.Id,
            request.VehicleNumber,
            request.DriverName,
            request.DriverPhone,
            request.SealNumber);

        shipment.MarkShipped();

        // Update sales order status to Shipped
        if (shipment.SalesOrder != null)
        {
            shipment.SalesOrder.SetStatus(SalesOrderStatus.Shipped);
            foreach (var line in shipment.SalesOrder.Lines)
            {
                line.Ship(line.PickedQuantity);
            }
        }

        _db.Dispatches.Add(dispatch);

        // Issue the shipped stock from where it was actually picked: staging if the pick moved it there, otherwise the pick location.
        // Dispatch and the stock issue are saved together, and a failed issue fails the dispatch.
        if (shipment.SalesOrder != null)
        {
            var lineById = shipment.SalesOrder.Lines.ToDictionary(l => l.Id);
            var lineIds = lineById.Keys.ToList();

            var pickedLines = await _db.PickingLines
                .Include(l => l.PickingTask)
                .Where(l => lineIds.Contains(l.SalesOrderLineId) && l.PickedQuantity > 0)
                .ToListAsync(ct);

            if (pickedLines.Count == 0 && lineById.Values.Any(l => l.PickedQuantity > 0))
            {
                throw new AppException("picked_stock_not_found",
                    "Picked quantities exist on the order but no picking lines were found, so the stock location is unknown. Dispatch was not recorded.", 409);
            }

            var items = pickedLines.Select(l => new PostStockItemRequest(
                ItemId: l.ItemId,
                Quantity: l.PickedQuantity,
                UomId: lineById[l.SalesOrderLineId].Item.BaseUomId,
                ProductVariantId: l.ProductVariantId,
                BatchId: l.BatchId,
                FromWarehouseId: shipment.WarehouseId,
                FromLocationId: l.PickingTask?.StagingLocationId ?? l.FromLocationId,
                Reason: $"Dispatch for Sales Order {shipment.SalesOrder.OrderNumber}")).ToList();

            if (items.Count > 0)
            {
                await _stockPostingService.PostTransactionAsync(new PostStockRequest(
                    TransactionNumber: $"DSP-TX-{dispNum}",
                    TransactionType: "Issue",
                    DocumentType: "Dispatch",
                    DocumentRef: dispNum,
                    Reason: "Outbound shipment dispatch",
                    Items: items), ct);
            }
        }

        // The shipped stock is no longer reserved: release the balance allocations this order still holds,
        // otherwise available stock stays understated after the order has shipped.
        var openAllocations = await _db.Allocations
            .Where(a => a.SalesOrderId == shipment.SalesOrderId &&
                        (a.Status == AllocationStatus.Allocated || a.Status == AllocationStatus.Picked))
            .ToListAsync(ct);

        foreach (var allocation in openAllocations)
        {
            var reservedBalance = await _db.StockBalances.FirstOrDefaultAsync(s =>
                s.WarehouseId == allocation.WarehouseId &&
                s.LocationId == allocation.LocationId &&
                s.ItemId == allocation.ItemId &&
                s.BatchId == allocation.BatchId, ct);

            reservedBalance?.Deallocate(allocation.AllocatedQuantity);
            allocation.MarkPicked();
        }

        await _db.SaveChangesAsync(ct);

        return new DispatchDto(
            dispatch.Id,
            dispatch.DispatchNumber,
            dispatch.ShipmentId,
            dispatch.VehicleNumber,
            dispatch.DriverName,
            dispatch.DriverPhone,
            dispatch.SealNumber,
            dispatch.DispatchedAt,
            dispatch.DispatchedBy);
    }

    private IQueryable<Package> PackagesOfOrder(Guid salesOrderId) =>
        from p in _db.Packages
        join o in _db.PackingOrders on p.PackingOrderId equals o.Id
        where o.SalesOrderId == salesOrderId
        select p;

    public async Task<DeliveryConfirmationDto> RecordDeliveryConfirmationAsync(
        RecordDeliveryConfirmationRequest request,
        CancellationToken ct = default)
    {
        var shipment = await _db.Shipments
            .Include(s => s.SalesOrder)
            .FirstOrDefaultAsync(s => s.Id == request.ShipmentId, ct)
            ?? throw new NotFoundException("Shipment", request.ShipmentId);

        // tasks20 T145 (F51): "Delivered" needs who received it and the photo or signature, on a shipment that left.
        if (request.Status == "Delivered")
        {
            if (shipment.Status != ShipmentStatus.Shipped)
                throw new AppException("shipment_not_shipped", "Only a dispatched shipment can be delivered.", 409);
            var missing = new List<FieldError>();
            if (string.IsNullOrWhiteSpace(request.ReceivedBy)) missing.Add(new FieldError("receivedBy", "required", "validation.required"));
            if (request.ProofDocumentId is not { } proof || !await _db.Set<PerfumexWms.Domain.Documents.Document>().AnyAsync(d => d.Id == proof, ct))
                missing.Add(new FieldError("proofDocumentId", "required", "validation.required"));
            if (missing.Count > 0) throw new AppException("proof_of_delivery_required", "validation.validation_failed", 400, missing);
        }

        var confirmation = new DeliveryConfirmation(
            request.ShipmentId,
            request.Status,
            request.ReceivedBy,
            request.DeliveryDate,
            request.ProofOfDeliveryNotes,
            request.CarrierStatusUpdate);

        if (request.Status == "Delivered")
        {
            shipment.MarkDelivered();
            if (shipment.SalesOrder != null)
            {
                shipment.SalesOrder.SetStatus(SalesOrderStatus.Delivered);
            }
        }

        if (request.ProofDocumentId is { } proofId) confirmation.AttachProof(proofId);
        _db.DeliveryConfirmations.Add(confirmation);
        await _db.SaveChangesAsync(ct);

        return new DeliveryConfirmationDto(
            confirmation.Id,
            confirmation.ShipmentId,
            confirmation.Status,
            confirmation.ReceivedBy,
            confirmation.DeliveryDate,
            confirmation.ProofOfDeliveryNotes,
            confirmation.CarrierStatusUpdate);
    }

    private static ShipmentDto MapShipmentToDto(Shipment s, string salesOrderNumber) =>
        new ShipmentDto(
            s.Id,
            s.ShipmentNumber,
            s.SalesOrderId,
            salesOrderNumber,
            s.WarehouseId,
            s.Carrier,
            s.TrackingNumber,
            s.ShippingMethod,
            s.DestinationAddress,
            s.Status.ToString(),
            s.TotalPackages,
            s.TotalWeight,
            s.ConsolidationId,
            s.ShippedAt,
            s.DeliveredAt);

    private static LoadingSessionDto MapLoadingSessionToDto(LoadingSession l) =>
        new LoadingSessionDto(
            l.Id,
            l.SessionNumber,
            l.ShipmentId,
            l.VehicleNumber,
            l.TotalExpectedPackages,
            l.TotalLoadedPackages,
            l.Status);
}
