using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class PackingKittingService : IPackingKittingService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _stockPostingService;

    public PackingKittingService(AppDbContext db, IStockPostingService stockPostingService, Microsoft.Extensions.Configuration.IConfiguration? configuration = null)
    {
        if (configuration?["GS1:CompanyPrefix"] is { Length: > 0 } prefix) _gs1Prefix = prefix.Trim();
        _db = db;
        _stockPostingService = stockPostingService;
    }

    public async Task<PackingOrderDto> GetOrCreatePackingOrderForSalesOrderAsync(
        Guid salesOrderId,
        string? packingStation = null,
        CancellationToken ct = default)
    {
        var order = await _db.SalesOrders
            .FirstOrDefaultAsync(o => o.Id == salesOrderId, ct)
            ?? throw new NotFoundException("SalesOrder", salesOrderId);

        var existing = await _db.PackingOrders
            .Include(p => p.Packages).ThenInclude(pkg => pkg.Contents).ThenInclude(c => c.Item)
            .Include(p => p.Packages).ThenInclude(pkg => pkg.Contents).ThenInclude(c => c.Batch)
            .Include(p => p.Packages).ThenInclude(pkg => pkg.PackageType)
            .FirstOrDefaultAsync(p => p.SalesOrderId == salesOrderId, ct);

        if (existing != null)
        {
            return MapPackingOrderToDto(existing, order.OrderNumber);
        }

        string orderNum = $"PCK-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        var packingOrder = new PackingOrder(orderNum, salesOrderId, order.WarehouseId, packingStation);
        _db.PackingOrders.Add(packingOrder);
        await _db.SaveChangesAsync(ct);

        return MapPackingOrderToDto(packingOrder, order.OrderNumber);
    }

    private string _gs1Prefix = "6290000";

    /// <summary>Dangerous-goods text for perfumes and alcohol-based products (UN 1266, class 3). Shown only when a person flagged an item flammable.</summary>
    public const string FlammableWarning = "UN1266 PERFUMERY PRODUCTS - CLASS 3 FLAMMABLE LIQUID";

    public async Task<ShippingLabelDto> GetShippingLabelAsync(Guid packageId, CancellationToken ct = default)
    {
        var pkg = await _db.Packages.AsNoTracking().Include(p => p.PackingOrder).FirstOrDefaultAsync(p => p.Id == packageId, ct)
            ?? throw new NotFoundException("Package", packageId);
        var order = await _db.SalesOrders.AsNoTracking().Include(o => o.Customer).Include(o => o.Lines).ThenInclude(l => l.Item)
            .FirstAsync(o => o.Id == pkg.PackingOrder!.SalesOrderId, ct);
        var hazardous = order.Lines.Any(l => l.Item != null && (l.Item.IsFlammable || l.Item.StorageType == "Flammable"));
        var sscc = pkg.PackageBarcode;
        var isSscc = sscc.Length == 18 && sscc.All(char.IsAsciiDigit);
        var shipTo = order.DeliveryAddress ?? order.Customer?.Address;
        var zpl = new System.Text.StringBuilder()
            .Append("^XA^CI28")
            .Append("^FO40,30^A0N,30,30^FDSHIP TO: ").Append(Zpl(order.Customer?.NameEn ?? "")).Append("^FS")
            .Append("^FO40,70^A0N,24,24^FD").Append(Zpl(shipTo ?? "")).Append("^FS")
            .Append("^FO40,110^A0N,24,24^FDORDER: ").Append(Zpl(order.OrderNumber)).Append("^FS");
        if (hazardous)
            zpl.Append("^FO40,150^GB720,60,4^FS^FO55,165^A0N,28,28^FD").Append(FlammableWarning).Append("^FS");
        // GS1-128 with AI (00): ">;>8" starts code C with FNC1, as the GS1 general specifications require.
        zpl.Append(isSscc ? $"^FO40,240^BY3^BCN,140,N,N,N^FD>;>800{sscc}^FS^FO40,390^A0N,28,28^FD(00) {sscc}^FS" : $"^FO40,240^BCN,140,Y,N,N^FD{Zpl(sscc)}^FS")
            .Append("^XZ");
        return new ShippingLabelDto(pkg.Id, sscc, order.OrderNumber, order.Customer?.NameEn ?? "", shipTo, hazardous, hazardous ? FlammableWarning : null, zpl.ToString());
    }

    private static string Zpl(string text) => text.Replace("^", " ").Replace("~", " ");

    public async Task<PackageDto> CreatePackageAsync(CreatePackageRequest request, CancellationToken ct = default)
    {
        var packingOrder = await _db.PackingOrders
            .Include(p => p.Packages)
            .FirstOrDefaultAsync(p => p.Id == request.PackingOrderId, ct)
            ?? throw new NotFoundException("PackingOrder", request.PackingOrderId);

        // tasks20 T143 (F44): every package is labelled with an SSCC (v1 gave it an internal PKG- code). The serial reference is the
        // next package number; the company prefix comes from config (GS1:CompanyPrefix; the demo value is not a licensed prefix).
        var next = await _db.Packages.CountAsync(ct) + 1;
        string barcode = PerfumexWms.Domain.Outbound.Sscc.Build('0', _gs1Prefix, next);
        var pkg = packingOrder.AddPackage(barcode, request.PackageTypeId, request.EstimatedWeight);

        await _db.SaveChangesAsync(ct);
        return MapPackageToDto(pkg);
    }

    public async Task<PackageDto> PackItemAsync(PackItemScanRequest request, CancellationToken ct = default)
    {
        var pkg = await _db.Packages
            .Include(p => p.PackingOrder)
            .Include(p => p.Contents)
            .FirstOrDefaultAsync(p => p.Id == request.PackageId, ct)
            ?? throw new NotFoundException("Package", request.PackageId);

        if (pkg.Status == PackageStatus.Sealed)
        {
            throw new AppException("package_already_sealed", "Cannot pack items into a sealed package.", 400);
        }

        var item = await _db.Items
            .FirstOrDefaultAsync(i => i.Sku == request.ScannedBarcode.Trim() || i.Barcode == request.ScannedBarcode.Trim(), ct)
            ?? throw new NotFoundException("Item", request.ScannedBarcode);

        // tasks20 T186/T187 (F43): pack check. A wrong item, size or version (a different SKU or variant) is refused, and so is more than
        // the order asks for. The variant is matched by its own barcode when the scan is a variant barcode.
        if (pkg.PackingOrder is { } packingOrder)
        {
            var scannedVariantId = await _db.ProductVariants.Where(v => v.ItemId == item.Id && v.Barcode == request.ScannedBarcode.Trim())
                .Select(v => (Guid?)v.Id).FirstOrDefaultAsync(ct);
            var orderLines = await _db.SalesOrderLines.Where(l => l.SalesOrderId == packingOrder.SalesOrderId && l.ItemId == item.Id).ToListAsync(ct);
            var matching = orderLines.Where(l => scannedVariantId == null || l.ProductVariantId == null || l.ProductVariantId == scannedVariantId).ToList();
            if (matching.Count == 0)
                throw new AppException("pack_wrong_item",
                    $"{item.Sku} is not on this order (wrong item, size or version). Put it back and scan the ordered one.", 409);
            var ordered = matching.Sum(l => l.OrderedQuantity);
            var packed = await (from c in _db.PackageContents
                                join p in _db.Packages on c.PackageId equals p.Id
                                where p.PackingOrderId == packingOrder.Id && c.ItemId == item.Id
                                select (decimal?)c.Quantity).SumAsync(ct) ?? 0;
            if (packed + request.Quantity > ordered)
                throw new AppException("pack_over_quantity", $"{item.Sku}: the order asks for {ordered}; {packed} already packed.", 409);
        }

        Guid? batchId = null;
        if (!string.IsNullOrWhiteSpace(request.ScannedBatchNumber))
        {
            var batch = await _db.Batches.FirstOrDefaultAsync(b => b.ItemId == item.Id && b.Number == request.ScannedBatchNumber.Trim(), ct)
                ?? throw new AppException("batch_not_found", $"Batch {request.ScannedBatchNumber.Trim()} was not found for item {item.Sku}.", 400);
            batchId = batch.Id;
        }

        pkg.AddContent(item.Id, request.Quantity, batchId: batchId);
        pkg.PackingOrder?.Start();

        await _db.SaveChangesAsync(ct);

        // Reload package contents with item and batch
        var reloadedPkg = await _db.Packages
            .Include(p => p.Contents).ThenInclude(c => c.Item)
            .Include(p => p.Contents).ThenInclude(c => c.Batch)
            .Include(p => p.PackageType)
            .FirstAsync(p => p.Id == pkg.Id, ct);

        return MapPackageToDto(reloadedPkg);
    }

    public async Task<PackageDto> SealPackageAsync(SealPackageRequest request, CancellationToken ct = default)
    {
        var pkg = await _db.Packages
            .Include(p => p.PackingOrder)
            .Include(p => p.Contents).ThenInclude(c => c.Item)
            .Include(p => p.PackageType)
            .FirstOrDefaultAsync(p => p.Id == request.PackageId, ct)
            ?? throw new NotFoundException("Package", request.PackageId);

        if (pkg.Contents.Count == 0)
        {
            throw new AppException("package_empty", "Cannot seal an empty package.", 400);
        }

        // Expected vs actual weight tolerance check
        if (pkg.EstimatedWeight > 0)
        {
            var rule = await _db.PackageValidationRules
                .FirstOrDefaultAsync(r => r.WarehouseId == pkg.PackingOrder!.WarehouseId && r.IsActive, ct);

            decimal tolerance = rule?.WeightTolerancePercentage ?? 10.0m;
            decimal diffPercent = Math.Abs(request.ActualWeight - pkg.EstimatedWeight) / pkg.EstimatedWeight * 100m;

            if (diffPercent > tolerance)
            {
                throw new AppException("weight_tolerance_exceeded", $"Actual weight ({request.ActualWeight}kg) exceeds tolerance of {tolerance}% vs estimated ({pkg.EstimatedWeight}kg).", 400);
            }
        }

        pkg.Seal(request.ActualWeight);
        await _db.SaveChangesAsync(ct);

        return MapPackageToDto(pkg);
    }

    public async Task<PackingOrderDto> CompletePackingOrderAsync(Guid packingOrderId, CancellationToken ct = default)
    {
        var packingOrder = await _db.PackingOrders
            .Include(p => p.Packages).ThenInclude(pkg => pkg.Contents).ThenInclude(c => c.Item)
            .Include(p => p.Packages).ThenInclude(pkg => pkg.Contents).ThenInclude(c => c.Batch)
            .Include(p => p.Packages).ThenInclude(pkg => pkg.PackageType)
            .FirstOrDefaultAsync(p => p.Id == packingOrderId, ct)
            ?? throw new NotFoundException("PackingOrder", packingOrderId);

        if (packingOrder.Packages.Any(p => p.Status == PackageStatus.Open))
        {
            throw new AppException("open_packages_remain", "All packages must be sealed before completing the packing order.", 400);
        }

        packingOrder.Complete();

        // Update sales order status to Packed
        var order = await _db.SalesOrders.FirstOrDefaultAsync(o => o.Id == packingOrder.SalesOrderId, ct);
        if (order != null)
        {
            order.SetStatus(SalesOrderStatus.Packed);
        }

        await _db.SaveChangesAsync(ct);
        return MapPackingOrderToDto(packingOrder, order?.OrderNumber ?? "");
    }

    public async Task<PackageTypeSuggestionDto> SuggestPackageTypeAsync(
        SuggestPackageTypeRequest request,
        CancellationToken ct = default)
    {
        var types = await _db.PackageTypes
            .Where(t => t.IsActive && t.MaxWeight >= request.TotalWeight)
            .OrderBy(t => t.MaxWeight)
            .ToListAsync(ct);

        if (request.ContainsFragile)
        {
            types = types.Where(t => t.IsFragileSuitable).ToList();
        }

        var selected = types.FirstOrDefault();
        if (selected == null)
        {
            return new PackageTypeSuggestionDto(
                Guid.Empty,
                "STANDARD-BOX",
                "Standard Box (Default)",
                request.TotalWeight + 5,
                true,
                "No specific package type matched required weight/fragility; default assigned.");
        }

        return new PackageTypeSuggestionDto(
            selected.Id,
            selected.Code,
            selected.Name,
            selected.MaxWeight,
            selected.IsFragileSuitable,
            $"Optimal capacity for total weight of {request.TotalWeight}kg and fragile protection suitability.");
    }

    public async Task<IReadOnlyCollection<KittingTemplateDto>> GetKittingTemplatesAsync(CancellationToken ct = default)
    {
        var templates = await _db.KittingTemplates
            .Include(t => t.OutputItem)
            .Include(t => t.OutputUom)
            .Include(t => t.Components).ThenInclude(c => c.ComponentItem)
            .Include(t => t.Components).ThenInclude(c => c.ComponentUom)
            .Where(t => t.IsActive)
            .ToListAsync(ct);

        return templates.Select(t => new KittingTemplateDto(
            t.Id,
            t.TemplateCode,
            t.Name,
            t.OutputItemId,
            t.OutputItem?.Sku ?? "",
            t.OutputItem?.NameEn ?? "",
            t.OutputUomId,
            t.OutputUom?.NameEn ?? "",
            t.AssemblyInstructions,
            t.IsActive,
            t.Components.Select(c => new KittingComponentDto(
                c.Id,
                c.ComponentItemId,
                c.ComponentItem?.Sku ?? "",
                c.ComponentItem?.NameEn ?? "",
                c.Quantity,
                c.ComponentUomId,
                c.ComponentUom?.NameEn ?? "",
                c.Notes)).ToList())).ToList();
    }

    public async Task<KittingSessionDto> ExecuteKittingAsync(
        ExecuteKittingSessionRequest request,
        CancellationToken ct = default)
    {
        var template = await _db.KittingTemplates
            .Include(t => t.OutputItem)
            .Include(t => t.Components).ThenInclude(c => c.ComponentItem)
            .FirstOrDefaultAsync(t => t.Id == request.KittingTemplateId, ct)
            ?? throw new NotFoundException("KittingTemplate", request.KittingTemplateId);

        // Check component availability
        foreach (var comp in template.Components)
        {
            decimal neededQty = comp.Quantity * request.QuantityToProduce;
            var availableStock = await _db.StockBalances
                .Where(sb => sb.WarehouseId == request.WarehouseId &&
                             sb.LocationId == request.SourceLocationId &&
                             sb.ItemId == comp.ComponentItemId &&
                             sb.StockStatus.IsAvailable)
                .SumAsync(sb => sb.Quantity - sb.AllocatedQuantity, ct);

            if (availableStock < neededQty)
            {
                throw new AppException("kitting_component_unavailable", $"Component {comp.ComponentItem?.Sku} is unavailable. Required: {neededQty}, Available: {availableStock}.", 400);
            }
        }

        string kitBarcode = request.KitBarcode ?? $"KIT-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..8].ToUpperInvariant()}";
        string sessionNum = $"KIT-SES-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";

        var session = new KittingSession(
            sessionNum,
            template.Id,
            request.WarehouseId,
            request.QuantityToProduce,
            kitBarcode);

        // Consume the components, then receive the assembled kit into stock (tasks20 T148, F35). Components leave stock: v1 also set
        // a target location on these lines, so the posting moved them to the kit location instead of consuming them. Each component
        // is taken from available balances of the source location, earliest expiry first, with its batch (batch tracking, T128).
        var itemsToPost = new List<PostStockItemRequest>();
        foreach (var c in template.Components)
        {
            var needed = c.Quantity * request.QuantityToProduce;
            var balances = await _db.StockBalances.Include(b => b.Batch).Include(b => b.StockStatus)
                .Where(b => b.WarehouseId == request.WarehouseId && b.LocationId == request.SourceLocationId && b.ItemId == c.ComponentItemId
                            && b.StockStatus.IsAvailable && b.Quantity - b.AllocatedQuantity > 0)
                .ToListAsync(ct);
            foreach (var b in balances.OrderBy(b => b.Batch?.ExpiryDate ?? DateTime.MaxValue))
            {
                if (needed <= 0) break;
                var take = Math.Min(needed, b.Quantity - b.AllocatedQuantity);
                itemsToPost.Add(new PostStockItemRequest(
                    ItemId: c.ComponentItemId, Quantity: take, UomId: b.UomId, BatchId: b.BatchId,
                    FromWarehouseId: request.WarehouseId, FromLocationId: request.SourceLocationId, FromStockStatusId: b.StockStatusId,
                    Reason: $"Kitting consumption for {kitBarcode}", TransactionType: "Issue"));
                needed -= take;
            }
        }

        await _stockPostingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: $"KIT-TX-{Guid.NewGuid().ToString()[..8].ToUpperInvariant()}",
            TransactionType: "Issue",
            DocumentType: "KittingSession",
            DocumentRef: sessionNum,
            Reason: "Kitting component consumption",
            Items: itemsToPost), ct);

        var availableStatusId = await _db.StockStatuses
            .Where(s => s.Code == "Available")
            .Select(s => (Guid?)s.Id)
            .FirstOrDefaultAsync(ct);

        await _stockPostingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: $"KIT-RCV-{Guid.NewGuid().ToString()[..8].ToUpperInvariant()}",
            TransactionType: "Receipt",
            DocumentType: "KittingSession",
            DocumentRef: sessionNum,
            Reason: "Kitting output receipt",
            Items: new List<PostStockItemRequest>
            {
                new PostStockItemRequest(
                    ItemId: template.OutputItemId,
                    Quantity: request.QuantityToProduce,
                    UomId: template.OutputUomId,
                    ToWarehouseId: request.WarehouseId,
                    ToLocationId: request.TargetLocationId,
                    ToStockStatusId: availableStatusId,
                    Reason: $"Kit {kitBarcode} produced")
            }), ct);

        session.RecordComponentBatches(System.Text.Json.JsonSerializer.Serialize(
            itemsToPost.Select(i => new KitComponentBatch(i.ItemId, i.BatchId, i.Quantity)).ToList()));
        session.Complete(request.QuantityToProduce);
        _db.KittingSessions.Add(session);
        await _db.SaveChangesAsync(ct);

        return new KittingSessionDto(
            session.Id,
            session.SessionNumber,
            session.KittingTemplateId,
            session.KitBarcode,
            session.QuantityToProduce,
            session.QuantityProduced,
            session.Status,
            session.CompletedAt);
    }

    private static PackingOrderDto MapPackingOrderToDto(PackingOrder p, string salesOrderNumber) =>
        new PackingOrderDto(
            p.Id,
            p.PackingOrderNumber,
            p.SalesOrderId,
            salesOrderNumber,
            p.WarehouseId,
            p.PackingStation,
            p.Status.ToString(),
            p.TotalPackages,
            p.TotalWeight,
            p.CompletedAt,
            p.Packages.Select(MapPackageToDto).ToList());

    private static PackageDto MapPackageToDto(Package pkg) =>
        new PackageDto(
            pkg.Id,
            pkg.PackingOrderId,
            pkg.PackageBarcode,
            pkg.PackageTypeId,
            pkg.PackageType?.Code,
            pkg.GrossWeight,
            pkg.EstimatedWeight,
            pkg.Status.ToString(),
            pkg.Contents.Select(c => new PackageContentDto(
                c.Id,
                c.ItemId,
                c.Item?.Sku ?? "",
                c.Item?.NameEn ?? "",
                c.Quantity,
                c.BatchId,
                c.Batch?.Number)).ToList());

    public async Task DisassembleKitAsync(DisassembleKitRequest request, CancellationToken ct = default)
    {
        if (request.Quantity <= 0) throw new AppException("quantity_invalid", "The quantity must be positive.", 400);
        if (string.IsNullOrWhiteSpace(request.Reason)) throw new AppException("reason_required", "A reason is required.", 400);
        var template = await _db.KittingTemplates.Include(t => t.Components)
            .FirstOrDefaultAsync(t => t.Id == request.KittingTemplateId, ct)
            ?? throw new NotFoundException("KittingTemplate", request.KittingTemplateId);
        var kitBalance = await _db.StockBalances.Include(b => b.StockStatus)
            .FirstOrDefaultAsync(b => b.WarehouseId == request.WarehouseId && b.LocationId == request.KitLocationId
                                      && b.ItemId == template.OutputItemId && b.StockStatus.IsAvailable
                                      && b.Quantity - b.AllocatedQuantity >= request.Quantity, ct)
            ?? throw new AppException("kit_unavailable", "Not enough free kits at that location.", 409);
        var availableStatusId = await _db.StockStatuses.Where(s => s.Code == "Available").Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct);
        var docRef = $"DIS-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        await _stockPostingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: docRef + "-OUT", TransactionType: "Issue", DocumentType: "KitDisassembly", DocumentRef: docRef,
            Reason: request.Reason,
            Items: new List<PostStockItemRequest> { new(template.OutputItemId, request.Quantity, kitBalance.UomId, BatchId: kitBalance.BatchId,
                FromWarehouseId: request.WarehouseId, FromLocationId: request.KitLocationId, FromStockStatusId: kitBalance.StockStatusId,
                Reason: request.Reason, TransactionType: "Issue") }), ct);
        // Each component comes back with the batch it was consumed from (recorded on the kitting sessions, tasks20 T148), newest
        // session first; v1-era kits with no record return without a batch, which the posting refuses for a batch-tracked item (T128).
        var sessions = await _db.KittingSessions.AsNoTracking()
            .Where(s => s.KittingTemplateId == template.Id && s.WarehouseId == request.WarehouseId && s.ComponentBatchesJson != "[]")
            .OrderByDescending(s => s.CreatedAt).ToListAsync(ct);
        var recorded = sessions
            .SelectMany(s => System.Text.Json.JsonSerializer.Deserialize<List<KitComponentBatch>>(s.ComponentBatchesJson) ?? [], (s, b) => (s.QuantityProduced, b))
            .ToList();
        var returns = new List<PostStockItemRequest>();
        foreach (var c in template.Components)
        {
            var needed = c.Quantity * request.Quantity;
            foreach (var (produced, b) in recorded.Where(r => r.b.ItemId == c.ComponentItemId && r.b.BatchId != null))
            {
                if (needed <= 0) break;
                var perKitFromBatch = produced > 0 ? b.Quantity / produced : 0;
                var take = Math.Min(needed, perKitFromBatch * request.Quantity);
                if (take <= 0) continue;
                returns.Add(new PostStockItemRequest(c.ComponentItemId, take, c.ComponentUomId, BatchId: b.BatchId,
                    ToWarehouseId: request.WarehouseId, ToLocationId: request.TargetLocationId, ToStockStatusId: availableStatusId, Reason: request.Reason));
                needed -= take;
            }
            if (needed > 0)
                returns.Add(new PostStockItemRequest(c.ComponentItemId, needed, c.ComponentUomId,
                    ToWarehouseId: request.WarehouseId, ToLocationId: request.TargetLocationId, ToStockStatusId: availableStatusId, Reason: request.Reason));
        }
        await _stockPostingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: docRef + "-IN", TransactionType: "Receipt", DocumentType: "KitDisassembly", DocumentRef: docRef,
            Reason: request.Reason, Items: returns), ct);
    }

    public async Task MarkNonSellableAsync(MarkNonSellableRequest request, CancellationToken ct = default)
    {
        if (request.TargetStatusCode is not ("Tester" or "Sample"))
            throw new AppException("status_not_allowed", "Only Tester or Sample is allowed here.", 400);
        if (request.Quantity <= 0) throw new AppException("quantity_invalid", "The quantity must be positive.", 400);
        if (string.IsNullOrWhiteSpace(request.Reason)) throw new AppException("reason_required", "A reason is required.", 400);
        var balance = await _db.StockBalances.Include(b => b.StockStatus).FirstOrDefaultAsync(b => b.Id == request.StockBalanceId, ct)
            ?? throw new NotFoundException("StockBalance", request.StockBalanceId);
        if (!balance.StockStatus.IsAvailable || balance.Quantity - balance.AllocatedQuantity < request.Quantity)
            throw new AppException("stock_unavailable", "Not enough free sellable stock on that balance.", 409);
        var targetId = await _db.StockStatuses.Where(s => s.Code == request.TargetStatusCode).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
            ?? throw new AppException("status_missing", $"Stock status {request.TargetStatusCode} is not set up.", 409);
        var docRef = $"NSL-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        await _stockPostingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: docRef, TransactionType: "StatusChange", DocumentType: "NonSellableSplit", DocumentRef: docRef,
            Reason: request.Reason,
            Items: new List<PostStockItemRequest> { new(balance.ItemId, request.Quantity, balance.UomId, BatchId: balance.BatchId,
                FromWarehouseId: balance.WarehouseId, ToWarehouseId: balance.WarehouseId, FromLocationId: balance.LocationId, ToLocationId: balance.LocationId,
                FromStockStatusId: balance.StockStatusId, ToStockStatusId: targetId, Reason: request.Reason, TransactionType: "StatusChange") }), ct);
    }
}

/// <summary>One consumed component batch of a kitting session (tasks20 T148).</summary>
public sealed record KitComponentBatch(Guid ItemId, Guid? BatchId, decimal Quantity);
