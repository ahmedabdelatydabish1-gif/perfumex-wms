using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Quality;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ReceivingService : IReceivingService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _postingService;
    private readonly IQcInspectionService _qcService;
    private readonly INotificationService _notificationService;

    public ReceivingService(
        AppDbContext db,
        IStockPostingService postingService,
        IQcInspectionService qcService,
        INotificationService notificationService)
    {
        _db = db;
        _postingService = postingService;
        _qcService = qcService;
        _notificationService = notificationService;
    }

    public async Task<ReceivingSessionDto> StartSessionAsync(StartReceivingSessionRequest request, CancellationToken cancellationToken = default)
    {
        // P8-14: Unplanned receiving policy check
        if (request.IsUnplanned || (!request.AsnId.HasValue && !request.AppointmentId.HasValue))
        {
            var policy = await _db.InboundPolicySettings.FirstOrDefaultAsync(p => p.WarehouseId == request.WarehouseId, cancellationToken);
            if (policy != null && !policy.AllowUnplannedReceiving)
            {
                throw new AppException("unplanned_receiving_disallowed",
                    "Unplanned receiving is prohibited by warehouse policy. An approved ASN is strictly required.", 403);
            }
        }

        // Posting a GRN completes its ASN, so a new session on a completed ASN would receive (and post) the same goods twice.
        if (request.AsnId.HasValue)
        {
            var asn = await _db.Asns.FirstOrDefaultAsync(a => a.Id == request.AsnId.Value, cancellationToken)
                ?? throw new AppException("asn_not_found", "Advance shipping notice not found.", 404);
            if (asn.Status == "Completed")
            {
                throw new AppException("asn_already_received",
                    $"ASN {asn.AsnNumber} is already received (its GRN is posted). Start an unplanned receipt for extra goods.", 409);
            }

            if (asn.Status == "Cancelled")
            {
                throw new AppException("asn_cancelled", $"ASN {asn.AsnNumber} is cancelled and cannot be received.", 409);
            }
        }

        var count = await _db.ReceivingSessions.CountAsync(cancellationToken);
        var sessionNumber = $"REC-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var session = new ReceivingSession(
            sessionNumber,
            request.WarehouseId,
            request.AsnId,
            request.AppointmentId,
            request.ReceivingLocationId,
            isUnplanned: request.IsUnplanned,
            notes: request.Notes);

        _db.ReceivingSessions.Add(session);
        await _db.SaveChangesAsync(cancellationToken);

        var wh = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == session.WarehouseId, cancellationToken);
        var loc = session.ReceivingLocationId.HasValue ? await _db.Locations.FirstOrDefaultAsync(l => l.Id == session.ReceivingLocationId.Value, cancellationToken) : null;

        return new ReceivingSessionDto(
            session.Id, session.SessionNumber, session.WarehouseId, wh?.Name,
            session.AsnId, null, session.AppointmentId, null,
            session.ReceivingLocationId, loc?.Barcode, session.AssignedUserId,
            session.IsUnplanned, session.Status, session.StartedAt, session.CompletedAt, session.Notes);
    }

    public async Task<GrnLineDto> ReceiveLineByScanAsync(ReceiveLineScanRequest request, CancellationToken cancellationToken = default)
    {
        var session = await _db.ReceivingSessions.FirstOrDefaultAsync(x => x.Id == request.ReceivingSessionId, cancellationToken)
            ?? throw new AppException("session_not_found", "Receiving session not found.", 404);

        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == request.ItemId, cancellationToken)
            ?? throw new AppException("item_not_found", "Item not found.", 404);

        // P8-09: Enforce tracking rules:
        var trackingMethod = await _db.TrackingMethods.FirstOrDefaultAsync(t => t.Id == item.TrackingMethodId, cancellationToken);
        var trackingName = trackingMethod?.Name?.ToLowerInvariant() ?? "";

        // Batch tracking rule
        if (trackingName.Contains("batch") && string.IsNullOrWhiteSpace(request.BatchNumber))
        {
            throw new AppException("batch_required_for_receiving",
                $"Item {item.Sku} requires batch tracking. Batch number must be scanned/provided.", 400);
        }

        // Serial tracking rule
        if (trackingName.Contains("serial") && string.IsNullOrWhiteSpace(request.SerialNumber))
        {
            throw new AppException("serial_required_for_receiving",
                $"Item {item.Sku} requires individual serial number scanning.", 400);
        }

        // Expiry >= Manufacturing Date rule
        if (request.ExpiryDate.HasValue && request.ManufacturingDate.HasValue && request.ExpiryDate.Value < request.ManufacturingDate.Value)
        {
            throw new AppException("invalid_expiry_date",
                $"Expiry date ({request.ExpiryDate:yyyy-MM-dd}) cannot be earlier than manufacturing date ({request.ManufacturingDate:yyyy-MM-dd}).", 400);
        }

        // Duplicate serial check across database
        if (!string.IsNullOrWhiteSpace(request.SerialNumber))
        {
            var serialExists = await _db.Serials.AnyAsync(s => s.ItemId == item.Id && s.Number == request.SerialNumber.Trim(), cancellationToken);
            if (serialExists)
            {
                throw new AppException("duplicate_serial_number",
                    $"Serial number '{request.SerialNumber}' for SKU '{item.Sku}' already exists in inventory records.", 409);
            }
        }

        // Ensure active Draft GRN for this session exists
        var grn = await _db.Grns
            .Include(g => g.Lines)
            .Include(g => g.Variances)
            .FirstOrDefaultAsync(g => g.ReceivingSessionId == session.Id && g.PostingStatus == "Draft", cancellationToken);

        if (grn == null)
        {
            var grnCount = await _db.Grns.CountAsync(cancellationToken);
            var grnNumber = $"GRN-{DateTime.UtcNow:yyyyMMdd}-{grnCount + 1:D4}";

            Guid? supplierId = null;
            if (session.AsnId.HasValue)
            {
                var asn = await _db.Asns.FirstOrDefaultAsync(a => a.Id == session.AsnId.Value, cancellationToken);
                supplierId = asn?.SupplierId;
            }

            grn = new Grn(
                grnNumber,
                session.WarehouseId,
                supplierId,
                session.AsnId,
                session.Id,
                isUnplanned: session.IsUnplanned);

            _db.Grns.Add(grn);
            await _db.SaveChangesAsync(cancellationToken);
        }

        // Handle Batch creation/lookup
        Guid? batchId = null;
        if (!string.IsNullOrWhiteSpace(request.BatchNumber))
        {
            var batch = await _db.Batches.FirstOrDefaultAsync(b => b.ItemId == item.Id && b.Number == request.BatchNumber.Trim(), cancellationToken);
            if (batch == null)
            {
                batch = new Batch(
                    request.BatchNumber.Trim(),
                    item.Id,
                    brandId: item.BrandId,
                    manufacturingDate: request.ManufacturingDate,
                    expiryDate: request.ExpiryDate,
                    receivingDate: DateTime.UtcNow,
                    qcStatus: "UnderInspection");
                _db.Batches.Add(batch);
                await _db.SaveChangesAsync(cancellationToken);
            }
            batchId = batch.Id;
        }

        // Handle Serial registration
        Guid? serialId = null;
        if (!string.IsNullOrWhiteSpace(request.SerialNumber))
        {
            var serial = new Serial(
                request.SerialNumber.Trim(),
                item.Id,
                batchId: batchId,
                receiptRef: grn.GrnNumber,
                warehouseId: session.WarehouseId,
                locationId: request.DestinationLocationId ?? session.ReceivingLocationId,
                status: "Received");
            _db.Serials.Add(serial);
            await _db.SaveChangesAsync(cancellationToken);
            serialId = serial.Id;
        }

        // Expected quantity from ASN line if linked
        decimal expectedQty = 0;
        if (session.AsnId.HasValue)
        {
            var asnLine = await _db.AsnLines.FirstOrDefaultAsync(l => l.AsnId == session.AsnId.Value && l.ItemId == item.Id, cancellationToken);
            if (asnLine != null)
            {
                expectedQty = asnLine.ExpectedQuantity;
                asnLine.RecordReceived(request.Quantity);
            }
        }

        // Validate location product condition rules (temperature, storage type, capacity, hazards)
        var targetLocId = request.DestinationLocationId ?? session.ReceivingLocationId;
        if (targetLocId.HasValue)
        {
            var loc = await _db.Locations.Include(l => l.Zone).FirstOrDefaultAsync(l => l.Id == targetLocId.Value, cancellationToken);
            if (loc != null)
            {
                if (item.TemperatureMin.HasValue && loc.MaxTemperature.HasValue && item.TemperatureMin.Value > loc.MaxTemperature.Value)
                {
                    throw new AppException("temp_incompatible", $"Location '{loc.Code}' temperature ({loc.MaxTemperature}°C max) is below item minimum required ({item.TemperatureMin}°C).", 400);
                }
                if (item.TemperatureMax.HasValue && loc.MinTemperature.HasValue && item.TemperatureMax.Value < loc.MinTemperature.Value)
                {
                    throw new AppException("temp_incompatible", $"Location '{loc.Code}' temperature ({loc.MinTemperature}°C min) exceeds item maximum required ({item.TemperatureMax}°C).", 400);
                }

                var isStagingOrReceiving = loc.Type == LocationType.Receiving ||
                                           loc.Type == LocationType.Staging ||
                                           string.Equals(loc.StorageType, "Staging", StringComparison.OrdinalIgnoreCase) ||
                                           string.Equals(loc.StorageType, "Receiving", StringComparison.OrdinalIgnoreCase) ||
                                           (loc.Zone != null && (string.Equals(loc.Zone.Type, "Receiving", StringComparison.OrdinalIgnoreCase) ||
                                                                 string.Equals(loc.Zone.Type, "Staging", StringComparison.OrdinalIgnoreCase) ||
                                                                 string.Equals(loc.Zone.Code, "Z-RCV", StringComparison.OrdinalIgnoreCase) ||
                                                                 string.Equals(loc.Zone.Code, "Z-DSP", StringComparison.OrdinalIgnoreCase))) ||
                                           loc.Code.StartsWith("R-", StringComparison.OrdinalIgnoreCase) ||
                                           loc.Code.StartsWith("D-", StringComparison.OrdinalIgnoreCase) ||
                                           targetLocId == session.ReceivingLocationId;

                if (!isStagingOrReceiving && loc.Capacity.HasValue && (loc.UsedCapacity + request.Quantity > loc.Capacity.Value))
                {
                    throw new AppException("location_capacity_exceeded", $"Destination location '{loc.Code}' capacity limit ({loc.Capacity.Value}) would be exceeded.", 400);
                }
                if (!string.IsNullOrWhiteSpace(item.StorageType) && !string.IsNullOrWhiteSpace(loc.StorageType) &&
                    !string.Equals(loc.StorageType, "Ambient", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(item.StorageType, loc.StorageType, StringComparison.OrdinalIgnoreCase))
                {
                    throw new AppException("storage_type_incompatible", $"Location '{loc.Code}' storage type '{loc.StorageType}' is incompatible with item requirement '{item.StorageType}'.", 400);
                }
            }
        }

        if (request.ProductConditionId.HasValue)
        {
            var cond = await _db.ProductConditions.FirstOrDefaultAsync(c => c.Id == request.ProductConditionId.Value, cancellationToken);
            if (cond != null && !string.IsNullOrWhiteSpace(cond.AllowedOperations) && !cond.AllowedOperations.Contains("Receive", StringComparison.OrdinalIgnoreCase))
            {
                throw new AppException("product_condition_operation_not_allowed", $"Product condition '{cond.NameEn}' does not allow receiving operation.", 400);
            }
        }

        var grnLine = new GrnLine(
            grn.Id,
            item.Id,
            request.Quantity,
            request.UomId,
            request.ProductVariantId,
            batchId,
            request.BatchNumber,
            request.ManufacturingDate,
            request.ExpiryDate,
            serialId,
            request.SerialNumber,
            request.DestinationLocationId ?? session.ReceivingLocationId,
            expectedQuantity: expectedQty,
            notes: request.Notes);

        grn.AddLine(grnLine);
        _db.GrnLines.Add(grnLine);
        _db.Entry(grnLine).State = Microsoft.EntityFrameworkCore.EntityState.Added;

        // P8-10: Variance comparison & tolerance
        if (expectedQty > 0 && request.Quantity != expectedQty)
        {
            var varianceDelta = request.Quantity - expectedQty;
            var policy = await _db.InboundPolicySettings.FirstOrDefaultAsync(p => p.WarehouseId == session.WarehouseId, cancellationToken);
            var tolerance = policy?.OverReceiptTolerancePercentage ?? 5.0m;

            var varianceType = varianceDelta > 0 ? "Overage" : "Shortage";
            // tasks20 T141 (F10): outside the tolerance, a shortage needs approval too (v1 checked only overages).
            bool requiresApproval = NeedsVarianceApproval(expectedQty, request.Quantity, tolerance);

            var variance = new ReceivingVariance(
                grn.Id,
                item.Id,
                expectedQty,
                request.Quantity,
                request.UomId,
                varianceType,
                Math.Abs(varianceDelta),
                requiresApproval: requiresApproval,
                notes: requiresApproval ? $"{varianceType} exceeds the {tolerance}% tolerance. Approval required." : null);

            grn.AddVariance(variance);
            _db.ReceivingVariances.Add(variance);
            _db.Entry(variance).State = Microsoft.EntityFrameworkCore.EntityState.Added;
        }

        await _db.SaveChangesAsync(cancellationToken);

        var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == request.UomId, cancellationToken);
        var destLoc = grnLine.DestinationLocationId.HasValue ? await _db.Locations.FirstOrDefaultAsync(l => l.Id == grnLine.DestinationLocationId.Value, cancellationToken) : null;

        return new GrnLineDto(
            grnLine.Id, grnLine.GrnId, grnLine.ItemId, item.Sku, item.NameEn,
            grnLine.ProductVariantId, grnLine.ExpectedQuantity, grnLine.ReceivedQuantity,
            grnLine.UomId, uom?.Code, grnLine.BatchId, grnLine.BatchNumber,
            grnLine.ManufacturingDate, grnLine.ExpiryDate, grnLine.SerialId, grnLine.SerialNumber,
            grnLine.DestinationLocationId, destLoc?.Barcode, grnLine.Notes);
    }

    /// <summary>True when the received quantity differs from the expected one by more than the tolerance, either way.</summary>
    public static bool NeedsVarianceApproval(decimal expected, decimal received, decimal tolerancePercent) =>
        expected > 0 && Math.Abs(received - expected) / expected * 100m > tolerancePercent;

    public async Task<GrnDto> PostGrnAsync(PostGrnRequest request, CancellationToken cancellationToken = default)
    {
        var grn = await _db.Grns
            .Include(g => g.Lines)
            .Include(g => g.Variances)
            .FirstOrDefaultAsync(g => g.ReceivingSessionId == request.ReceivingSessionId && g.PostingStatus == "Draft", cancellationToken)
            ?? throw new AppException("draft_grn_not_found", "No active draft GRN found for this session.", 404);

        // Check if there are pending over-receipt approvals (P8-10)
        var pendingVariances = grn.Variances.Any(v => v.RequiresApproval && v.ApprovalStatus == "PendingApproval");
        if (pendingVariances)
        {
            throw new AppException("pending_overage_approval",
                "Cannot post GRN: One or more received lines exceed tolerance limits and are awaiting managerial approval.", 403);
        }

        // Determine destination status: UnderInspection default (P8-11)
        var underInspectionStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "UnderInspection", cancellationToken)
            ?? await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available", cancellationToken);

        if (grn.Lines.Any(l => !l.DestinationLocationId.HasValue))
        {
            throw new AppException("grn_line_location_required", "Every GRN line needs a destination location before the GRN can be posted.", 400);
        }

        var postItems = new List<PostStockItemRequest>();
        foreach (var l in grn.Lines)
        {
            postItems.Add(new PostStockItemRequest(
                l.ItemId,
                l.DestinationLocationId!.Value,
                l.ReceivedQuantity,
                l.UomId,
                l.ProductVariantId,
                l.BatchId,
                l.SerialId,
                underInspectionStatus?.Id,
                notes: $"GRN Receipt: {grn.GrnNumber}") with { ToWarehouseId = grn.WarehouseId });
        }

        var postResult = await _postingService.PostTransactionAsync(new PostStockTransactionRequest(
            grn.WarehouseId,
            "Receipt",
            grn.GrnNumber,
            postItems,
            reason: "Goods Receipt Note Posting",
            notes: request.Notes), cancellationToken);

        grn.RecordReferences(request.PoReference, request.InvoiceNumber, request.DeliveryNoteNumber);
        grn.MarkPosted(postResult.TransactionId);

        // Complete receiving session and ASN if applicable
        var session = await _db.ReceivingSessions.FirstOrDefaultAsync(s => s.Id == grn.ReceivingSessionId, cancellationToken);
        session?.Complete();

        if (grn.AsnId.HasValue)
        {
            var asn = await _db.Asns.FirstOrDefaultAsync(a => a.Id == grn.AsnId.Value, cancellationToken);
            asn?.TransitionStatus("Completed");

            // Synchronize with Inter-Warehouse Transfer if this ASN is linked to an IWT
            if (asn != null && !string.IsNullOrWhiteSpace(asn.PoReference))
            {
                var transfer = await _db.InterWarehouseTransfers
                    .Include(t => t.Lines)
                    .Include(t => t.Variances)
                    .FirstOrDefaultAsync(t => t.TransferNumber == asn.PoReference, cancellationToken);

                if (transfer != null)
                {
                    foreach (var grnLine in grn.Lines)
                    {
                        var tLine = transfer.Lines.FirstOrDefault(l => l.ItemId == grnLine.ItemId);
                        if (tLine != null)
                        {
                            tLine.RecordReceived(grnLine.ReceivedQuantity);
                        }
                    }

                    var allDone = transfer.Lines.All(l => l.ReceivedQuantity >= l.RequestedQuantity);
                    transfer.MarkReceived(!allDone, postResult.TransactionId);
                }
            }
        }

        // P8-11 & P9-06: Automatically trigger QC inspection task for received items
        foreach (var l in grn.Lines)
        {
            try
            {
                await _qcService.CreateInspectionFromGrnAsync(new CreateInspectionFromGrnRequest(
                    grn.Id, l.ItemId, l.BatchId, null, $"Auto-generated from GRN {grn.GrnNumber}"), cancellationToken);
            }
            catch
            {
                // QC inspection creation is non-blocking if template is missing
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        // Send Inbound Notification for posted GRN
        try
        {
            await _notificationService.SendNotificationAsync(new SendNotificationDto(
                Guid.Empty,
                $"GRN Posted: {grn.GrnNumber}",
                $"GRN {grn.GrnNumber} for shipment receipt has been posted with {grn.Lines.Count} line(s) and routed to Quality Inspection.",
                "InboundReceipt",
                PerfumexWms.Domain.Notifications.NotificationSeverity.Info), cancellationToken);
        }
        catch
        {
            // Non-blocking notification
        }

        return await GetGrnByIdAsync(grn.Id, cancellationToken);
    }

    public async Task<GrnDto> GetGrnByIdAsync(Guid grnId, CancellationToken cancellationToken = default)
    {
        var grn = await _db.Grns
            .Include(g => g.Lines)
            .Include(g => g.Variances)
            .FirstOrDefaultAsync(g => g.Id == grnId, cancellationToken)
            ?? throw new AppException("grn_not_found", "GRN not found.", 404);

        var wh = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == grn.WarehouseId, cancellationToken);
        var supplier = grn.SupplierId.HasValue ? await _db.Suppliers.FirstOrDefaultAsync(s => s.Id == grn.SupplierId.Value, cancellationToken) : null;
        var asn = grn.AsnId.HasValue ? await _db.Asns.FirstOrDefaultAsync(a => a.Id == grn.AsnId.Value, cancellationToken) : null;

        var lineDtos = new List<GrnLineDto>();
        foreach (var l in grn.Lines)
        {
            var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == l.ItemId, cancellationToken);
            var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == l.UomId, cancellationToken);
            var loc = l.DestinationLocationId.HasValue ? await _db.Locations.FirstOrDefaultAsync(x => x.Id == l.DestinationLocationId.Value, cancellationToken) : null;

            lineDtos.Add(new GrnLineDto(
                l.Id, l.GrnId, l.ItemId, item?.Sku, item?.NameEn, l.ProductVariantId,
                l.ExpectedQuantity, l.ReceivedQuantity, l.UomId, uom?.Code,
                l.BatchId, l.BatchNumber, l.ManufacturingDate, l.ExpiryDate,
                l.SerialId, l.SerialNumber, l.DestinationLocationId, loc?.Barcode, l.Notes));
        }

        var varianceDtos = new List<ReceivingVarianceDto>();
        foreach (var v in grn.Variances)
        {
            var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == v.ItemId, cancellationToken);
            var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == v.UomId, cancellationToken);

            varianceDtos.Add(new ReceivingVarianceDto(
                v.Id, v.GrnId, v.ItemId, item?.Sku, v.ExpectedQuantity, v.ReceivedQuantity,
                v.UomId, uom?.Code, v.VarianceType, v.VarianceQuantity, v.RequiresApproval,
                v.ApprovalStatus, v.ApprovedByUserId, v.ApprovedAt, v.Notes));
        }

        return new GrnDto(
            grn.Id, grn.GrnNumber, grn.WarehouseId, wh?.Name, grn.SupplierId, supplier?.NameEn,
            grn.AsnId, asn?.AsnNumber, grn.ReceivingSessionId, grn.PoReference, grn.InvoiceNumber,
            grn.DeliveryNoteNumber, grn.IsUnplanned, grn.ReceivedAt, grn.PostingStatus,
            grn.PostedStockTransactionId, grn.Notes, lineDtos, varianceDtos);
    }

    public async Task<IReadOnlyList<GrnDto>> GetGrnsAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default)
    {
        var query = _db.Grns.AsQueryable();
        if (warehouseId.HasValue && warehouseId != Guid.Empty) query = query.Where(g => g.WarehouseId == warehouseId);

        var list = await query.OrderByDescending(g => g.ReceivedAt).Take(100).ToListAsync(cancellationToken);
        var dtos = new List<GrnDto>();
        foreach (var grn in list)
        {
            dtos.Add(await GetGrnByIdAsync(grn.Id, cancellationToken));
        }
        return dtos;
    }

    public async Task ReviewVarianceAsync(Guid varianceId, bool approve, string? rejectionReason = null, CancellationToken cancellationToken = default)
    {
        var variance = await _db.ReceivingVariances.FirstOrDefaultAsync(v => v.Id == varianceId, cancellationToken)
            ?? throw new AppException("variance_not_found", "Receiving variance not found.", 404);

        if (approve)
        {
            variance.Approve("Manager");
        }
        else
        {
            variance.Reject("Manager", rejectionReason ?? "Rejected by Warehouse Operations Manager");
        }

        await _db.SaveChangesAsync(cancellationToken);
    }
}
