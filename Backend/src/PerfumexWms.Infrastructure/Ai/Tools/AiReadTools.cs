using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Ai.Tools;

// CP-1, the first read tools (tasks20 T064 to T075). Each wraps the service or the query of the screen that shows the same data
// and needs the same permission. AppDbContext applies the caller's company, branch and warehouse scope. Tools never write.

public abstract class AiToolBase : IAiTool
{
    public abstract string Name { get; }
    public virtual string Level => "read";
    public abstract string Permission { get; }
    public abstract string Description { get; }
    public abstract IReadOnlyList<AiToolParameter> Parameters { get; }
    public abstract Task<object?> RunAsync(AiToolArguments args, CancellationToken ct);

    protected static AiToolParameter P(string name, string type, bool required, string description) => new(name, type, required, description);

    /// <summary>A list cut to the limit, with the total so the model knows when it does not see everything.</summary>
    protected static object Page<T>(IReadOnlyCollection<T> all, int limit) => new { total = all.Count, returned = Math.Min(all.Count, limit), truncated = all.Count > limit, items = all.Take(limit).ToList() };

    /// <summary>For queries that fetched limit + 1 rows: says whether there are more, without a total.</summary>
    protected static object Capped<T>(IReadOnlyCollection<T> fetched, int limit) => new { returned = Math.Min(fetched.Count, limit), truncated = fetched.Count > limit, items = fetched.Take(limit).ToList() };
}

/// <summary>stock.available: on hand, reserved and available stock per location and batch (screen: Inventory, stock overview).</summary>
public sealed class StockAvailableTool(AppDbContext db) : AiToolBase
{
    public override string Name => "stock.available";
    public override string Permission => "Inventory.View";
    public override string Description => "Stock on hand, reserved and available per warehouse, location, batch and status for one item (by itemId or sku), or for a warehouse.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("itemId", "guid", false, "The item."), P("sku", "string", false, "The item SKU, when the id is not known."),
        P("warehouseId", "guid", false, "Limit to one warehouse."), P("batchId", "guid", false, "Limit to one batch."),
        P("availableOnly", "boolean", false, "Only rows in an available status with free quantity."), P("limit", "integer", false, "Rows to return (default 50, at most 200)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var itemId = args.Guid("itemId");
        var sku = args.String("sku", maxLength: 100);
        var warehouseId = args.Guid("warehouseId");
        if (itemId is null && sku is null && warehouseId is null) throw AiProblems.InvalidContract("Give itemId, sku or warehouseId.");
        var batchId = args.Guid("batchId");
        var availableOnly = args.Root.TryGetProperty("availableOnly", out var flag) && flag.ValueKind == System.Text.Json.JsonValueKind.True;
        var limit = args.Int("limit", 50, 1, 200);

        var q = db.StockBalances.AsNoTracking().Where(b => b.Quantity != 0);
        if (itemId.HasValue) q = q.Where(b => b.ItemId == itemId.Value);
        if (sku is not null) q = q.Where(b => b.Item.Sku == sku);
        if (warehouseId.HasValue) q = q.Where(b => b.WarehouseId == warehouseId.Value);
        if (batchId.HasValue) q = q.Where(b => b.BatchId == batchId.Value);
        if (availableOnly) q = q.Where(b => b.StockStatus.IsAvailable && b.Quantity - b.AllocatedQuantity > 0);

        var rows = await q
            .OrderBy(b => b.Item.Sku).ThenBy(b => b.Batch != null ? b.Batch.ExpiryDate : DateTime.MaxValue).ThenBy(b => b.Location.Code)
            .Select(b => new
            {
                itemId = b.ItemId,
                sku = b.Item.Sku,
                itemName = b.Item.NameEn,
                warehouseId = b.WarehouseId,
                locationId = b.LocationId,
                locationCode = b.Location.Code,
                batchId = b.BatchId,
                batchNumber = b.Batch != null ? b.Batch.Number : null,
                expiryDate = b.Batch != null ? b.Batch.ExpiryDate : null,
                status = b.StockStatus.Code,
                isAvailableStatus = b.StockStatus.IsAvailable,
                onHand = b.Quantity,
                reserved = b.AllocatedQuantity,
                available = b.StockStatus.IsAvailable ? b.Quantity - b.AllocatedQuantity : 0,
                uom = b.Uom.Code,
            })
            .ToListAsync(ct);

        return new
        {
            totals = new { onHand = rows.Sum(r => r.onHand), reserved = rows.Sum(r => r.reserved), available = rows.Sum(r => r.available) },
            rows = Page(rows, limit),
        };
    }
}

/// <summary>expiry.summary: stock near expiry and expired (screen: Expiry dashboard).</summary>
public sealed class ExpirySummaryTool(IExpiryAndAgingService expiry) : AiToolBase
{
    public override string Name => "expiry.summary";
    public override string Permission => "Inventory.View";
    public override string Description => "Expiry dashboard: quantities expired and expiring soon, by period, optionally for one warehouse.";
    public override IReadOnlyList<AiToolParameter> Parameters => [P("warehouseId", "guid", false, "Limit to one warehouse.")];
    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct) =>
        await expiry.GetExpiryDashboardAsync(args.Guid("warehouseId"), ct);
}

/// <summary>expiry.fefoList: which batches to use first for a quantity of an item (screen: Expiry, FEFO).</summary>
public sealed class ExpiryFefoListTool(IExpiryAndAgingService expiry) : AiToolBase
{
    public override string Name => "expiry.fefoList";
    public override string Permission => "Inventory.View";
    public override string Description => "First-expiry-first-out recommendation: the batches and locations to take a quantity of an item from.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("itemId", "guid", true, "The item."), P("requiredQuantity", "number", true, "The quantity needed."), P("warehouseId", "guid", false, "Limit to one warehouse."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var quantity = args.Decimal("requiredQuantity", required: true)!.Value;
        if (quantity <= 0) throw AiProblems.InvalidContract("'requiredQuantity' must be more than zero.");
        return await expiry.GetFefoRecommendationsAsync(args.Guid("itemId", required: true)!.Value, quantity, args.Guid("warehouseId"), ct);
    }
}

/// <summary>batch.trace: where a batch came from and where it went (screen: Batches, traceability).</summary>
public sealed class BatchTraceTool(IBatchService batches, AppDbContext db) : AiToolBase
{
    public override string Name => "batch.trace";
    public override string Permission => "Batch.View";
    public override string Description => "Traceability of one batch: receipt, movements, stock left and the customers it was shipped to. Give batchId, or batchNumber (with sku when the number is not unique).";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("batchId", "guid", false, "The batch."), P("batchNumber", "string", false, "The batch number."), P("sku", "string", false, "The item SKU, to tell batches with the same number apart."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var batchId = args.Guid("batchId");
        if (batchId is null)
        {
            var number = args.String("batchNumber", maxLength: 100) ?? throw AiProblems.InvalidContract("Give batchId or batchNumber.");
            var sku = args.String("sku", maxLength: 100);
            var matches = await db.Batches.AsNoTracking()
                .Where(b => b.Number == number && (sku == null || db.Items.Any(i => i.Id == b.ItemId && i.Sku == sku)))
                .Select(b => b.Id).Take(2).ToListAsync(ct);
            if (matches.Count == 0) throw new AppException("batch_not_found", Application.Localization.MessageKeys.NotFound, 404);
            if (matches.Count > 1) throw AiProblems.InvalidContract("More than one batch has this number: add sku.");
            batchId = matches[0];
        }
        return await batches.GetTraceabilityAsync(batchId.Value, ct);
    }
}

/// <summary>order.search: sales orders by customer, warehouse, status, dates or text (screen: Sales orders).</summary>
public sealed class OrderSearchTool(ISalesOrderService orders) : AiToolBase
{
    public override string Name => "order.search";
    public override string Permission => "SalesOrders.View";
    public override string Description => "Sales orders filtered by customer, warehouse, status, priority, dates or a search text (order number or reference).";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("customerId", "guid", false, "The customer."), P("warehouseId", "guid", false, "The warehouse."), P("status", "string", false, "Order status, for example Confirmed."),
        P("priority", "string", false, "Order priority."), P("search", "string", false, "Order number or external reference."),
        P("fromDate", "date", false, "Orders from this date."), P("toDate", "date", false, "Orders up to this date."), P("limit", "integer", false, "Orders to return (default 20, at most 100)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var from = args.Date("fromDate");
        var to = args.Date("toDate");
        var list = await orders.GetListAsync(new SalesOrderFilter(
            args.Guid("customerId"), args.Guid("warehouseId"), args.String("status", maxLength: 50), args.String("priority", maxLength: 50), null,
            from.HasValue ? new DateTimeOffset(from.Value, TimeSpan.Zero) : null, to.HasValue ? new DateTimeOffset(to.Value, TimeSpan.Zero) : null,
            args.String("search", maxLength: 100)), ct);
        var limit = args.Int("limit", 20, 1, 100);
        var summary = list.Select(o => new
        {
            o.Id, o.OrderNumber, o.ExternalReference, o.CustomerId, o.CustomerCode, o.CustomerName, o.WarehouseId, o.OrderDate, o.RequestedDeliveryDate,
            o.Status, o.Priority, o.TotalQuantity, o.AllocatedQuantity, o.PickedQuantity, o.ShippedQuantity, lines = o.Lines.Count,
        }).ToList();
        return Page(summary, limit);
    }
}

/// <summary>allocation.preview: which batches and locations an order would take, without reserving anything (dry run).</summary>
public sealed class AllocationPreviewTool(IAllocationService allocations) : AiToolBase
{
    public override string Name => "allocation.preview";
    public override string Level => "preview";
    public override string Permission => "Allocations.View";
    public override string Description => "Dry run of allocating a sales order: the batches and locations it would use. Reserves nothing.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("salesOrderId", "guid", true, "The sales order."), P("strategy", "string", false, "FIFO, FEFO, FixedLocation or BatchSpecific (default: the order's rule)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var orderId = args.Guid("salesOrderId", required: true)!.Value;
        AllocationStrategy? strategy = null;
        if (args.String("strategy", maxLength: 30) is { } text)
        {
            if (!Enum.TryParse<AllocationStrategy>(text, ignoreCase: true, out var parsed) || !Enum.IsDefined(parsed))
                throw AiProblems.InvalidContract("'strategy' must be FIFO, FEFO, FixedLocation or BatchSpecific.");
            strategy = parsed;
        }
        return await allocations.PreviewAllocationAsync(orderId, strategy, ct);
    }
}

/// <summary>replenishment.evaluate: which pick faces are at or below minimum and where to refill them from (read-only).</summary>
public sealed class ReplenishmentEvaluateTool(IReplenishmentEngine engine) : AiToolBase
{
    public override string Name => "replenishment.evaluate";
    public override string Permission => "Replenishment.View";
    public override string Description => "Evaluates the replenishment rules of a warehouse without creating tasks: locations at or below minimum, the quantity needed and the first-expiry source to fill them.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("warehouseId", "guid", true, "The warehouse."), P("strategy", "string", false, "Only rules of this strategy (MinMax, FixedQuantity, PickFace, ...)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct) =>
        await engine.EvaluateNeedsAsync(args.Guid("warehouseId", required: true)!.Value, args.String("strategy", maxLength: 50), ct);
}

/// <summary>warehouse.heatmap: occupancy by zone and the fullest locations (screen: Warehouse map).</summary>
public sealed class WarehouseHeatmapTool(IWarehouseMapService map) : AiToolBase
{
    public override string Name => "warehouse.heatmap";
    public override string Permission => "Warehouse.View";
    public override string Description => "Occupancy of a warehouse: per zone the number of locations, average and maximum occupancy, and the fullest locations.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("warehouseId", "guid", true, "The warehouse."), P("top", "integer", false, "Fullest locations to list per zone (default 5, at most 50)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var top = args.Int("top", 5, 1, 50);
        var zones = await map.GetHeatmapAsync(args.Guid("warehouseId", required: true)!.Value, ct);
        return zones.Select(z => new
        {
            z.ZoneId, z.ZoneCode, z.ZoneName, z.Type,
            locations = z.Locations.Count,
            averageOccupancyPercent = z.Locations.Count == 0 ? 0 : Math.Round(z.Locations.Average(l => l.OccupancyPercent), 1),
            maxOccupancyPercent = z.Locations.Count == 0 ? 0 : z.Locations.Max(l => l.OccupancyPercent),
            notAvailable = z.Locations.Count(l => l.Status != "Available"),
            fullest = z.Locations.OrderByDescending(l => l.OccupancyPercent).Take(top)
                .Select(l => new { l.LocationId, l.Code, l.Status, l.OccupancyPercent, l.UsedCapacity, l.Capacity }).ToList(),
        }).ToList();
    }
}

/// <summary>exceptions.list: warehouse exceptions (damage, shortage, discrepancy) of a warehouse (screen: Exceptions).</summary>
public sealed class ExceptionsListTool(IExceptionService exceptions) : AiToolBase
{
    public override string Name => "exceptions.list";
    public override string Permission => "Exceptions.View";
    public override string Description => "Warehouse exceptions of one warehouse, optionally by status (Open, Assigned, Resolved, Closed).";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("warehouseId", "guid", true, "The warehouse."), P("status", "string", false, "Exception status."), P("limit", "integer", false, "Exceptions to return (default 20, at most 100)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var list = await exceptions.GetExceptionsAsync(args.Guid("warehouseId", required: true)!.Value, args.String("status", maxLength: 50), ct);
        return Page(list, args.Int("limit", 20, 1, 100));
    }
}

/// <summary>kpi.summary: the warehouse KPIs over a period (screen: KPI dashboard).</summary>
public sealed class KpiSummaryTool(AppDbContext db) : AiToolBase
{
    public override string Name => "kpi.summary";
    public override string Permission => "Report.View";
    public override string Description => "Warehouse KPIs calculated from data. Today only space utilization: the share of active locations that hold stock. The KPIs in notCalculated have no data source yet and must not be stated.";
    public override IReadOnlyList<AiToolParameter> Parameters => [P("warehouseId", "guid", false, "Limit to one warehouse (default: every warehouse the caller can see).")];

    /// <summary>
    /// The v1 KPI service (KpiEngineService) returns fixed numbers for every KPI, and its space utilization counts locations whose
    /// status is Occupied, which no stock movement sets (0% on a warehouse full of stock). The AI must never state invented or
    /// misleading business numbers (CLAUDE.md rule 4), so this tool calculates the one KPI it can from the stock itself and names
    /// the rest as not calculated, until F69 (tasks20 T151) gives each KPI one definition and one source.
    /// </summary>
    public static readonly string[] NotCalculated =
    [
        "inventoryAccuracyRate", "receivingAccuracyRate", "pickingAccuracyRate", "orderFulfillmentRate", "averagePutawayMinutes", "orderCycleTimeHours",
        "taskCompletionRate", "supplierOnTimeDeliveryRate", "qcPassRate", "decantingYieldRate", "damageRate", "returnRate",
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var warehouseId = args.Guid("warehouseId");
        var locations = db.Locations.AsNoTracking().Where(l => l.IsActive);
        if (warehouseId.HasValue) locations = locations.Where(l => l.WarehouseId == warehouseId.Value);
        var total = await locations.CountAsync(ct);
        var withStock = await locations.CountAsync(l => db.StockBalances.Any(b => b.LocationId == l.Id && b.Quantity > 0), ct);
        return new
        {
            spaceUtilizationRate = total == 0 ? (decimal?)null : Math.Round(100m * withStock / total, 1),
            locationsWithStock = withStock,
            locations = total,
            definition = "active locations holding stock / active locations",
            notCalculated = NotCalculated,
        };
    }
}

/// <summary>item.search: items by SKU, name or barcode (screen: Items).</summary>
public sealed class ItemSearchTool(AppDbContext db) : AiToolBase
{
    public override string Name => "item.search";
    public override string Permission => "Item.View";
    public override string Description => "Finds items by SKU, English or Arabic name, or barcode.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("search", "string", true, "Text to look for (at least 2 characters)."), P("limit", "integer", false, "Items to return (default 10, at most 50)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var search = args.String("search", required: true, maxLength: 100)!;
        if (search.Length < 2) throw AiProblems.InvalidContract("'search' needs at least 2 characters.");
        var limit = args.Int("limit", 10, 1, 50);
        var items = await db.Items.AsNoTracking()
            .Where(i => !i.IsDraft && (i.Sku.Contains(search) || i.NameEn.Contains(search) || (i.NameAr != null && i.NameAr.Contains(search)) || (i.Barcode != null && i.Barcode == search)))
            .OrderBy(i => i.Sku)
            .Select(i => new { i.Id, i.Sku, i.NameEn, i.NameAr, i.Barcode, i.Size, i.Concentration, i.StorageType, i.Status, i.BrandId, i.CategoryId })
            .Take(limit + 1)
            .ToListAsync(ct);
        return Capped(items, limit);
    }
}

/// <summary>customer.search: customers by code or name (screen: Customers).</summary>
public sealed class CustomerSearchTool(AppDbContext db) : AiToolBase
{
    public override string Name => "customer.search";
    public override string Permission => "Customer.View";
    public override string Description => "Finds customers by code or English or Arabic name, with their minimum remaining shelf life rule.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
    [
        P("search", "string", true, "Text to look for (at least 2 characters)."), P("limit", "integer", false, "Customers to return (default 10, at most 50)."),
    ];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var search = args.String("search", required: true, maxLength: 100)!;
        if (search.Length < 2) throw AiProblems.InvalidContract("'search' needs at least 2 characters.");
        var limit = args.Int("limit", 10, 1, 50);
        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.Code.Contains(search) || c.NameEn.Contains(search) || (c.NameAr != null && c.NameAr.Contains(search)))
            .OrderBy(c => c.Code)
            .Select(c => new { c.Id, c.Code, c.NameEn, c.NameAr, c.Type, c.City, c.CountryCode, c.Status, c.MinimumRemainingShelfLifeDays })
            .Take(limit + 1)
            .ToListAsync(ct);
        return Capped(customers, limit);
    }
}

/// <summary>supplier.risk: each supplier's risk score from its own history (tasks20 T193, F14; screen: supplier risk).</summary>
public sealed class SupplierRiskTool(PerfumexWms.Application.Insights.IInsightsService insights) : AiToolBase
{
    public override string Name => "supplier.risk";
    public override string Permission => "Supplier.View";
    public override string Description => "Supplier risk from the supplier's own receipts: late arrivals, short goods-receipt lines and QC rejected quantity, with the stated weights. A score, not a judgement: a person decides.";
    public override IReadOnlyList<AiToolParameter> Parameters =>
        [P("days", "integer", false, "Period in days (default 180, 30 to 730)."), P("limit", "integer", false, "Suppliers to return (default 10, at most 50).")];

    public override async Task<object?> RunAsync(AiToolArguments args, CancellationToken ct)
    {
        var rows = await insights.SupplierRiskAsync(args.Int("days", 180, 30, 730), ct);
        return Page(rows, args.Int("limit", 10, 1, 50));
    }
}
