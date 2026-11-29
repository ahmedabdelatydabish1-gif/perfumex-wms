using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class SalesOrderService : ISalesOrderService
{
    private readonly AppDbContext _db;
    private readonly SalesOptions _sales;

    public SalesOrderService(AppDbContext db, IOptions<SalesOptions>? sales = null)
    {
        _db = db;
        _sales = sales?.Value ?? new SalesOptions();
        if (_sales.VatRate is < 0 or >= 1) throw new InvalidOperationException("Sales:VatRate must be from 0 to below 1 (0.05 = 5%).");
    }

    public async Task<SalesOrderDto> CreateAsync(CreateSalesOrderRequest request, CancellationToken ct = default)
    {
        // 1. Idempotency check on ExternalReference
        if (!string.IsNullOrWhiteSpace(request.ExternalReference))
        {
            var trimmedRef = request.ExternalReference.Trim();
            var existing = await _db.SalesOrders
                .Include(x => x.Customer)
                .Include(x => x.Lines)
                    .ThenInclude(l => l.Item)
                .Include(x => x.Lines)
                    .ThenInclude(l => l.Uom)
                .Include(x => x.Lines)
                    .ThenInclude(l => l.ProductVariant)
                .FirstOrDefaultAsync(x => x.ExternalReference == trimmedRef, ct);

            if (existing is not null)
            {
                return MapToDto(existing);
            }
        }

        // 2. Customer validation & shelf life rule
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.Id == request.CustomerId, ct);
        if (customer is null)
            throw new NotFoundException("Customer", request.CustomerId);
        if (customer.Status != "Active")
            throw new AppException("customer_inactive", "Customer is not in Active status.", 400);

        int customerMinShelfLife = customer.MinimumRemainingShelfLifeDays;
        int requestedShelfLife = request.MinRemainingShelfLifeDays ?? 0;

        if (requestedShelfLife > 0 && requestedShelfLife < customerMinShelfLife)
        {
            throw new AppException("shelf_life_rule_violated", $"Requested shelf life ({requestedShelfLife} days) is less than customer minimum policy ({customerMinShelfLife} days).", 400);
        }

        int effectiveOrderShelfLife = Math.Max(requestedShelfLife, customerMinShelfLife);

        // 3. Warehouse validation
        var warehouse = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == request.WarehouseId, ct);
        if (warehouse is null)
            throw new NotFoundException("Warehouse", request.WarehouseId);

        // 4. Lines validation
        if (request.Lines == null || request.Lines.Count == 0)
            throw new AppException("empty_order_lines", "Sales order must contain at least one line item.", 400);

        // Parse Priority
        var priority = SalesOrderPriority.Normal;
        if (!string.IsNullOrWhiteSpace(request.Priority) && Enum.TryParse<SalesOrderPriority>(request.Priority, true, out var p))
        {
            priority = p;
        }

        string orderNumber = $"SO-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

        var salesOrder = new SalesOrder(
            orderNumber,
            customer.Id,
            warehouse.Id,
            request.OrderDate ?? DateTimeOffset.UtcNow,
            request.RequestedDeliveryDate,
            priority,
            request.ExternalReference,
            request.BatchRequirement ?? "Any",
            request.RequiredBatchNumber,
            effectiveOrderShelfLife,
            request.ShippingInstructions,
            request.DeliveryAddress ?? customer.Address,
            request.Carrier,
            request.Notes);

        // Currency and VAT rate from config, stored on the order (tasks20 T122).
        salesOrder.SetPricing(_sales.CurrencyCode, _sales.VatRate);

        var priceErrors = new List<FieldError>();
        var lineIndex = -1;
        foreach (var l in request.Lines)
        {
            lineIndex++;
            if (l.Quantity <= 0)
                throw new AppException("invalid_line_quantity", $"Quantity for item {l.ItemId} must be greater than zero.", 400);

            var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == l.ItemId, ct);
            if (item is null)
                throw new NotFoundException("Item", l.ItemId);

            var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == l.UomId, ct);
            if (uom is null)
                throw new NotFoundException("UOM", l.UomId);

            if (l.ProductVariantId.HasValue && l.ProductVariantId.Value != Guid.Empty)
            {
                var variantExists = await _db.ProductVariants.AnyAsync(v => v.Id == l.ProductVariantId.Value && v.ItemId == item.Id, ct);
                if (!variantExists)
                    throw new AppException("invalid_variant", $"Variant {l.ProductVariantId} does not belong to Item {item.Sku}.", 400);
            }

            // The line's own price, else the item's list price; a line with neither is refused, never priced at 0.
            var unitPrice = l.UnitPrice ?? item.ListPrice;
            if (unitPrice is null) priceErrors.Add(new FieldError($"lines[{lineIndex}].unitPrice", "required", MessageKeys.Required));
            else if (unitPrice < 0) priceErrors.Add(new FieldError($"lines[{lineIndex}].unitPrice", "invalid", MessageKeys.InvalidValue));

            int lineShelfLife = l.MinRemainingShelfLifeDays ?? 0;
            if (lineShelfLife > 0 && lineShelfLife < customerMinShelfLife)
            {
                throw new AppException("line_shelf_life_violated", $"Line item {item.Sku} shelf life ({lineShelfLife} days) is less than customer minimum ({customerMinShelfLife} days).", 400);
            }

            salesOrder.AddLine(
                item.Id,
                l.Quantity,
                uom.Id,
                l.ProductVariantId,
                l.SpecificBatchNumber,
                Math.Max(lineShelfLife, effectiveOrderShelfLife),
                l.Notes,
                unitPrice ?? 0);
        }
        if (priceErrors.Count > 0) throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, priceErrors);

        _db.SalesOrders.Add(salesOrder);
        await _db.SaveChangesAsync(ct);

        return await GetByIdAsync(salesOrder.Id, ct);
    }

    public async Task<ImportSalesOrderResultDto> ImportSingleAsync(ImportSalesOrderRequest request, CancellationToken ct = default)
    {
        try
        {
            // Resolve Customer
            Guid customerId;
            if (request.CustomerId.HasValue && request.CustomerId.Value != Guid.Empty)
            {
                customerId = request.CustomerId.Value;
            }
            else if (!string.IsNullOrWhiteSpace(request.CustomerCode))
            {
                var cust = await _db.Customers.FirstOrDefaultAsync(c => c.Code == request.CustomerCode.Trim(), ct);
                if (cust is null)
                    return new ImportSalesOrderResultDto(request.ExternalReference, false, false, null, null, $"Customer code '{request.CustomerCode}' not found.");
                customerId = cust.Id;
            }
            else
            {
                var defaultCust = await _db.Customers.FirstOrDefaultAsync(c => c.Status == "Active", ct);
                if (defaultCust is null)
                    return new ImportSalesOrderResultDto(request.ExternalReference, false, false, null, null, "No default active customer found for import.");
                customerId = defaultCust.Id;
            }

            // Resolve Warehouse
            Guid warehouseId;
            if (request.WarehouseId.HasValue && request.WarehouseId.Value != Guid.Empty)
            {
                warehouseId = request.WarehouseId.Value;
            }
            else
            {
                var defaultWh = await _db.Warehouses.FirstOrDefaultAsync(ct);
                if (defaultWh is null)
                    return new ImportSalesOrderResultDto(request.ExternalReference, false, false, null, null, "No warehouse available.");
                warehouseId = defaultWh.Id;
            }

            var createReq = new CreateSalesOrderRequest(
                customerId,
                warehouseId,
                request.OrderDate,
                request.RequestedDeliveryDate,
                request.Priority,
                request.ExternalReference,
                request.BatchRequirement,
                null,
                request.MinRemainingShelfLifeDays,
                request.ShippingInstructions,
                request.DeliveryAddress,
                request.Carrier,
                request.Notes,
                request.Lines);

            // Check if already existed
            bool alreadyExisted = await _db.SalesOrders.AnyAsync(x => x.ExternalReference == request.ExternalReference.Trim(), ct);

            var result = await CreateAsync(createReq, ct);

            return new ImportSalesOrderResultDto(request.ExternalReference, true, alreadyExisted, result.Id, result.OrderNumber, null);
        }
        catch (Exception ex)
        {
            return new ImportSalesOrderResultDto(request.ExternalReference, false, false, null, null, ex.Message);
        }
    }

    public async Task<IReadOnlyCollection<ImportSalesOrderResultDto>> ImportBatchAsync(ImportSalesOrdersBatchRequest request, CancellationToken ct = default)
    {
        var results = new List<ImportSalesOrderResultDto>();
        foreach (var order in request.Orders)
        {
            var res = await ImportSingleAsync(order, ct);
            results.Add(res);
        }
        return results;
    }

    public async Task<SalesOrderDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var so = await _db.SalesOrders
            .Include(x => x.Customer)
            .Include(x => x.Lines)
                .ThenInclude(l => l.Item)
            .Include(x => x.Lines)
                .ThenInclude(l => l.Uom)
            .Include(x => x.Lines)
                .ThenInclude(l => l.ProductVariant)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (so is null)
            throw new NotFoundException("SalesOrder", id);

        var warehouseName = await _db.Warehouses
            .Where(w => w.Id == so.WarehouseId)
            .Select(w => w.Name)
            .FirstOrDefaultAsync(ct) ?? "Default Warehouse";

        return MapToDto(so, warehouseName);
    }

    public async Task<IReadOnlyCollection<SalesOrderDto>> GetListAsync(SalesOrderFilter filter, CancellationToken ct = default)
    {
        var query = _db.SalesOrders
            .Include(x => x.Customer)
            .Include(x => x.Lines)
                .ThenInclude(l => l.Item)
            .Include(x => x.Lines)
                .ThenInclude(l => l.Uom)
            .Include(x => x.Lines)
                .ThenInclude(l => l.ProductVariant)
            .AsNoTracking()
            .AsQueryable();

        if (filter.CustomerId.HasValue)
            query = query.Where(x => x.CustomerId == filter.CustomerId.Value);

        if (filter.WarehouseId.HasValue)
            query = query.Where(x => x.WarehouseId == filter.WarehouseId.Value);

        if (!string.IsNullOrWhiteSpace(filter.Status) && Enum.TryParse<SalesOrderStatus>(filter.Status, true, out var st))
            query = query.Where(x => x.Status == st);

        if (!string.IsNullOrWhiteSpace(filter.Priority) && Enum.TryParse<SalesOrderPriority>(filter.Priority, true, out var pr))
            query = query.Where(x => x.Priority == pr);

        if (!string.IsNullOrWhiteSpace(filter.ExternalReference))
            query = query.Where(x => x.ExternalReference != null && x.ExternalReference.Contains(filter.ExternalReference.Trim()));

        if (filter.FromDate.HasValue)
            query = query.Where(x => x.OrderDate >= filter.FromDate.Value);

        if (filter.ToDate.HasValue)
            query = query.Where(x => x.OrderDate <= filter.ToDate.Value);

        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var term = filter.SearchTerm.Trim().ToUpperInvariant();
            query = query.Where(x => x.OrderNumber.Contains(term)
                || (x.ExternalReference != null && x.ExternalReference.ToUpper().Contains(term))
                || (x.Customer != null && x.Customer.NameEn.ToUpper().Contains(term)));
        }

        var list = await query.OrderByDescending(x => x.OrderDate).Take(100).ToListAsync(ct);

        var warehouseIds = list.Select(x => x.WarehouseId).Distinct().ToList();
        var warehouses = await _db.Warehouses
            .Where(w => warehouseIds.Contains(w.Id))
            .ToDictionaryAsync(w => w.Id, w => w.Name, ct);

        return list.Select(x => MapToDto(x, warehouses.GetValueOrDefault(x.WarehouseId, "Default Warehouse"))).ToList();
    }

    public async Task<SalesOrderDto> ConfirmAsync(Guid id, CancellationToken ct = default)
    {
        var so = await _db.SalesOrders.Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (so is null) throw new NotFoundException("SalesOrder", id);

        // Credit check (tasks20 T124, F37). Exposure = what the customer owes now + the customer's other confirmed orders not
        // yet delivered or cancelled + this order. Above the limit the order is held (it stays Draft) until a person releases it.
        if (!so.CreditReleased && so.Status == SalesOrderStatus.Draft)
        {
            var customer = await _db.Customers.AsNoTracking().FirstAsync(c => c.Id == so.CustomerId, ct);
            if (customer.CreditLimit is { } limit)
            {
                var open = await _db.SalesOrders.AsNoTracking()
                    .Where(o => o.CustomerId == so.CustomerId && o.Id != so.Id && OpenStatuses.Contains(o.Status))
                    .SumAsync(o => o.GrandTotal, ct);
                var exposure = customer.OutstandingBalance + open + so.GrandTotal;
                if (exposure > limit)
                {
                    if (!so.CreditHold) so.PlaceOnCreditHold(exposure, limit);
                    await _db.SaveChangesAsync(ct);
                    throw new AppException("credit_hold", MessageKeys.CreditHold, 409,
                        [new FieldError("exposure", "credit_hold", $"{exposure:0.00} > {limit:0.00}")]);
                }
            }
        }

        so.Confirm();
        await _db.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    private static readonly SalesOrderStatus[] OpenStatuses =
    [
        SalesOrderStatus.Confirmed, SalesOrderStatus.PartiallyAllocated, SalesOrderStatus.Allocated, SalesOrderStatus.InPicking,
        SalesOrderStatus.PartiallyPicked, SalesOrderStatus.Picked, SalesOrderStatus.Packed, SalesOrderStatus.Shipped,
    ];

    public async Task<SalesOrderDto> ReleaseCreditAsync(Guid id, string releasedBy, string reason, CancellationToken ct = default)
    {
        var so = await _db.SalesOrders.Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new NotFoundException("SalesOrder", id);
        if (!so.CreditHold) throw new AppException("not_on_credit_hold", MessageKeys.NotOnCreditHold, 409);
        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("reason", "required", MessageKeys.Required)]);
        // The release is the decision for this order at this amount: it is confirmed now and not checked again.
        so.ReleaseCredit(releasedBy, reason);
        so.Confirm();
        await _db.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    public async Task<SalesOrderDto> CancelAsync(Guid id, string reason, CancellationToken ct = default)
    {
        var so = await _db.SalesOrders.Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (so is null) throw new NotFoundException("SalesOrder", id);

        so.Cancel(reason);
        await _db.SaveChangesAsync(ct);
        return await GetByIdAsync(id, ct);
    }

    private static SalesOrderDto MapToDto(SalesOrder x, string warehouseName = "Default Warehouse")
    {
        return new SalesOrderDto(
            x.Id,
            x.OrderNumber,
            x.ExternalReference,
            x.CustomerId,
            x.Customer?.Code ?? string.Empty,
            x.Customer?.NameEn ?? string.Empty,
            x.WarehouseId,
            warehouseName,
            x.OrderDate,
            x.RequestedDeliveryDate,
            x.Status.ToString(),
            x.Priority.ToString(),
            x.BatchRequirement,
            x.RequiredBatchNumber,
            x.MinRemainingShelfLifeDays,
            x.ShippingInstructions,
            x.DeliveryAddress,
            x.Carrier,
            x.TotalQuantity,
            x.AllocatedQuantity,
            x.PickedQuantity,
            x.ShippedQuantity,
            x.Notes,
            x.Lines.OrderBy(l => l.LineNumber).Select(l => new SalesOrderLineDto(
                l.Id,
                l.LineNumber,
                l.ItemId,
                l.Item?.Sku ?? string.Empty,
                l.Item?.NameEn ?? string.Empty,
                l.ProductVariantId,
                l.ProductVariant?.NameEn,
                l.OrderedQuantity,
                l.AllocatedQuantity,
                l.PickedQuantity,
                l.ShippedQuantity,
                l.UomId,
                l.Uom?.Code ?? string.Empty,
                l.SpecificBatchNumber,
                l.MinRemainingShelfLifeDays,
                l.Notes,
                l.Status,
                l.UnitPrice,
                l.NetAmount,
                l.VatAmount,
                l.LineTotal)).ToList(),
            x.CurrencyCode,
            x.VatRate,
            x.Subtotal,
            x.VatTotal,
            x.GrandTotal,
            x.CreditHold,
            x.CreditExposure,
            x.CreditLimitAtCheck,
            x.CreditReleasedBy,
            x.CreditReleasedAt,
            x.CreditReleaseReason);
    }
}
