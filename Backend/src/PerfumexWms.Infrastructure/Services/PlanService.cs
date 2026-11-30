using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Plans;
using PerfumexWms.Domain.Plans;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Runs the deterministic planners of Domain/Plans on real records and stores the plan with the backend's re-check (tasks20 T177-T185).
/// Missing master data (dimensions, weights, pack levels) is reported as a violation; nothing is filled in.
/// </summary>
public sealed class PlanService(AppDbContext db, ICurrentUser user) : IPlanService
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<PlanDto> CreateAsync(CreatePlanRequest request, CancellationToken ct = default)
    {
        var options = request.Options is { ValueKind: JsonValueKind.Object } o ? o : JsonDocument.Parse("{}").RootElement;
        (object plan, List<PlanViolation> violations, string summary, Guid? warehouseId) = request.Kind switch
        {
            PlanKinds.Carton => await CartonAsync(Need(request, "SalesOrder"), ct),
            PlanKinds.Pallet => await PalletAsync(Need(request, "SalesOrder"), GuidOption(options, "palletTypeId"), ct),
            PlanKinds.Load => await LoadAsync(Need(request, "Warehouse"), GuidOption(options, "vehicleTypeId"), GuidList(options, "shipmentIds"), ct),
            PlanKinds.Slotting => await SlottingAsync(Need(request, "Warehouse"), IntOption(options, "days", 90), ct),
            PlanKinds.Pick => await PickAsync(Need(request, "SalesOrder"), ct),
            _ => throw new AppException("plan_kind_unknown", $"Known kinds: {string.Join(", ", PlanKinds.All.Where(k => k != PlanKinds.WhatIf))}.", 400),
        };
        var entity = new AiPlan(warehouseId, request.Kind, request.EntityType, request.EntityId, options.GetRawText(),
            JsonSerializer.Serialize(plan, Json), JsonSerializer.Serialize(violations, Json), violations.Count, summary, user.UserId);
        db.AiPlans.Add(entity);
        await db.SaveChangesAsync(ct);
        return ToDto(entity);
    }

    public async Task<PlanDto> GetAsync(Guid id, CancellationToken ct = default) =>
        ToDto(await db.AiPlans.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct) ?? throw new NotFoundException("Plan", id));

    public async Task<PlanDto> AcceptAsync(Guid id, CancellationToken ct = default)
    {
        var plan = await db.AiPlans.FirstOrDefaultAsync(p => p.Id == id, ct) ?? throw new NotFoundException("Plan", id);
        if (plan.ViolationCount > 0)
            throw new AppException("plan_has_violations", "A plan with violations cannot be accepted.", 409);
        if (plan.Status != "Proposed")
            throw new AppException("plan_not_proposed", "Only a proposed plan can be accepted.", 409);
        plan.Accept(user.UserId);
        await db.SaveChangesAsync(ct);
        return ToDto(plan);
    }

    // ---- carton (T180) ----
    private async Task<(object, List<PlanViolation>, string, Guid?)> CartonAsync(Guid salesOrderId, CancellationToken ct)
    {
        var (order, units) = await OrderUnitsAsync(salesOrderId, ct);
        var cartons = await CartonOptionsAsync(ct);
        var plan = CartonPlanner.Choose(units, cartons);
        var chosen = cartons.FirstOrDefault(c => c.Id == plan.CartonTypeId);
        var violations = CartonPlanner.Check(plan, units, chosen);
        return (plan, violations, chosen == null ? "No carton fits." : $"Carton {chosen.Code}, {plan.FillRatio:P0} full.", order.WarehouseId);
    }

    // ---- pallet (T181) ----
    private async Task<(object, List<PlanViolation>, string, Guid?)> PalletAsync(Guid salesOrderId, Guid? palletTypeId, CancellationToken ct)
    {
        if (palletTypeId == null) throw new AppException("pallet_type_required", "Choose a pallet type (options.palletTypeId).", 400);
        var type = await db.PalletTypes.AsNoTracking().FirstOrDefaultAsync(p => p.Id == palletTypeId && p.IsActive, ct)
            ?? throw new NotFoundException("PalletType", palletTypeId.Value);
        var (order, units) = await OrderUnitsAsync(salesOrderId, ct);
        var spec = new PalletSpec(type.LengthCm, type.WidthCm, type.MaxHeightCm, type.MaxWeightKg);
        var violations = new List<PlanViolation>();
        var missing = units.Where(u => u.LengthCm <= 0 || u.WeightKg <= 0).Select(u => u.Sku).ToList();
        if (missing.Count > 0) violations.Add(new("item_dimensions_missing", "Items without dimensions or weight cannot be stacked.", string.Join(", ", missing)));
        var placements = PalletPlanner.Build(units.Where(u => u.LengthCm > 0 && u.WeightKg > 0).ToList(), spec);
        violations.AddRange(PalletPlanner.Check(placements, spec));
        var pallets = placements.Select(p => p.Pallet).DefaultIfEmpty(0).Max();
        return (new { palletType = type.Code, pallets, placements }, violations, $"{pallets} pallet(s) of {type.Code}.", order.WarehouseId);
    }

    // ---- load (T182) ----
    private async Task<(object, List<PlanViolation>, string, Guid?)> LoadAsync(Guid warehouseId, Guid? vehicleTypeId, List<Guid> shipmentIds, CancellationToken ct)
    {
        if (vehicleTypeId == null) throw new AppException("vehicle_type_required", "Choose a vehicle type (options.vehicleTypeId).", 400);
        if (shipmentIds.Count == 0) throw new AppException("shipments_required", "List the shipments in route order (options.shipmentIds).", 400);
        var vt = await db.VehicleTypes.AsNoTracking().FirstOrDefaultAsync(v => v.Id == vehicleTypeId && v.IsActive, ct)
            ?? throw new NotFoundException("VehicleType", vehicleTypeId.Value);
        var shipments = await db.Shipments.AsNoTracking().Where(s => shipmentIds.Contains(s.Id) && s.WarehouseId == warehouseId).ToListAsync(ct);
        if (shipments.Count != shipmentIds.Distinct().Count())
            throw new AppException("shipment_not_found", "A shipment is not in this warehouse.", 404);
        var orderIds = shipments.Select(s => s.SalesOrderId).ToList();
        // Flammable litres are approximated as the net weight of flammable lines (1 kg ~ 1 L; perfume is 0.8-0.9 kg/L): stated in the summary.
        var flammable = await (from l in db.SalesOrderLines
                               join i in db.Items on l.ItemId equals i.Id
                               where orderIds.Contains(l.SalesOrderId) && i.IsFlammable
                               select new { l.SalesOrderId, Kg = l.OrderedQuantity * (i.WeightKg ?? 0) }).ToListAsync(ct);
        var stops = shipmentIds.Select((id, index) =>
        {
            var s = shipments.First(x => x.Id == id);
            return new LoadStop(s.Id, s.ShipmentNumber, index + 1, s.TotalWeight, Math.Max(1, s.TotalPackages > 0 ? 1 : 0),
                flammable.Where(f => f.SalesOrderId == s.SalesOrderId).Sum(f => f.Kg));
        }).ToList();
        var spec = new VehicleSpec(vt.Id, vt.Code, vt.MaxPayloadKg, vt.PalletPlaces, vt.MaxFlammableLitres);
        var plan = LoadPlanner.Plan(stops, spec);
        var violations = LoadPlanner.Check(plan, stops, spec);
        if (shipments.Any(s => s.TotalWeight <= 0)) violations.Add(new("shipment_weight_missing", "A shipment has no weight; seal its packages first."));
        var vehicles = plan.Select(p => p.Vehicle).DefaultIfEmpty(0).Max();
        return (new { vehicleType = vt.Code, vehicles, assignments = plan, stops }, violations,
            $"{vehicles} vehicle(s) of {vt.Code}. One pallet place per shipment; flammable litres approximated from weight.", warehouseId);
    }

    // ---- slotting (T183) and what-if (T184) ----
    private async Task<(List<SlotItem> Items, List<SlotLocation> Locations, Dictionary<Guid, int> Distance)> SlottingDataAsync(Guid warehouseId, int days, CancellationToken ct)
    {
        var since = DateTime.UtcNow.AddDays(-Math.Clamp(days, 7, 365));
        var picks = await db.StockLedgers.AsNoTracking().Where(l => l.WarehouseId == warehouseId && l.QuantityDelta < 0 && l.Timestamp >= since)
            .GroupBy(l => l.ItemId).Select(g => new { ItemId = g.Key, Picks = g.Count() }).ToListAsync(ct);
        var balances = await db.StockBalances.AsNoTracking().Where(b => b.WarehouseId == warehouseId && b.Quantity > 0)
            .Select(b => new { b.ItemId, b.LocationId, b.Quantity }).ToListAsync(ct);
        var itemIds = picks.Select(p => p.ItemId).ToList();
        var items = await db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id))
            .Select(i => new { i.Id, i.Sku, i.WeightKg, i.IsFlammable, i.StorageType }).ToListAsync(ct);
        var locations = await db.Locations.AsNoTracking().Where(l => l.WarehouseId == warehouseId && l.IsActive && l.Status != "Blocked")
            .OrderBy(l => l.Code).Select(l => new { l.Id, l.Code, l.MaxWeight, l.StorageType, l.HazardClass }).ToListAsync(ct);
        var distance = locations.Select((l, i) => (l.Id, i + 1)).ToDictionary(x => x.Id, x => x.Item2);
        var slotItems = items.Select(i => new SlotItem(i.Id, i.Sku, picks.First(p => p.ItemId == i.Id).Picks,
            balances.Where(b => b.ItemId == i.Id).OrderByDescending(b => b.Quantity).Select(b => (Guid?)b.LocationId).FirstOrDefault(),
            i.WeightKg ?? 0, i.IsFlammable || i.StorageType == "Flammable")).ToList();
        var slotLocations = locations.Select(l => new SlotLocation(l.Id, l.Code, distance[l.Id], l.MaxWeight,
            l.StorageType == "Flammable" || !string.IsNullOrEmpty(l.HazardClass))).ToList();
        return (slotItems, slotLocations, distance);
    }

    private async Task<(object, List<PlanViolation>, string, Guid?)> SlottingAsync(Guid warehouseId, int days, CancellationToken ct)
    {
        var (items, locations, distance) = await SlottingDataAsync(warehouseId, days, ct);
        var moves = SlottingPlanner.Propose(items, locations);
        var violations = SlottingPlanner.Check(moves, items, locations);
        var before = SlottingPlanner.Walking(items, distance, items.ToDictionary(i => i.ItemId, i => i.CurrentLocationId));
        var after = SlottingPlanner.Walking(items, distance, items.ToDictionary(i => i.ItemId, i => moves.FirstOrDefault(m => m.ItemId == i.ItemId)?.ToLocationId ?? i.CurrentLocationId));
        var changed = moves.Where(m => m.FromLocationId != m.ToLocationId).ToList();
        return (new { days, walkingBefore = before, walkingAfter = after, moves = changed }, violations,
            $"{changed.Count} move(s); walking {before} -> {after} (location order from the dock, no coordinates).", warehouseId);
    }

    public async Task<WhatIfDto> WhatIfAsync(Guid warehouseId, int days, CancellationToken ct = default)
    {
        var (items, locations, distance) = await SlottingDataAsync(warehouseId, days, ct);
        var moves = SlottingPlanner.Propose(items, locations);
        var before = SlottingPlanner.Walking(items, distance, items.ToDictionary(i => i.ItemId, i => i.CurrentLocationId));
        var after = SlottingPlanner.Walking(items, distance, items.ToDictionary(i => i.ItemId, i => moves.FirstOrDefault(m => m.ItemId == i.ItemId)?.ToLocationId ?? i.CurrentLocationId));
        var saving = before > 0 ? Math.Round((before - after) * 100m / before, 1) : 0;
        return new WhatIfDto(warehouseId, days, before, after, saving, moves.Count(m => m.FromLocationId != m.ToLocationId),
            "Distance is the position of the location in code order from the dock; the warehouse has no coordinates.");
    }

    // ---- pick (T185) ----
    private async Task<(object, List<PlanViolation>, string, Guid?)> PickAsync(Guid salesOrderId, CancellationToken ct)
    {
        var order = await db.SalesOrders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == salesOrderId, ct) ?? throw new NotFoundException("SalesOrder", salesOrderId);
        var lines = await db.SalesOrderLines.AsNoTracking().Where(l => l.SalesOrderId == salesOrderId).Include(l => l.Item).ToListAsync(ct);
        var itemIds = lines.Select(l => l.ItemId).ToList();
        var packs = await db.PackagingDefinitions.AsNoTracking().Where(p => itemIds.Contains(p.ItemId) && p.IsActive)
            .Select(p => new { p.ItemId, p.LevelName, p.QuantityInBaseUom }).ToListAsync(ct);
        var allocations = await db.Allocations.AsNoTracking().Where(a => a.SalesOrderId == salesOrderId).Include(a => a.Location)
            .Select(a => new { a.SalesOrderLineId, a.LocationId, Code = a.Location!.Code, a.AllocatedQuantity }).ToListAsync(ct);
        int Units(Guid itemId, string level) =>
            (int)(packs.Where(p => p.ItemId == itemId && p.LevelName.Equals(level, StringComparison.OrdinalIgnoreCase)).Select(p => p.QuantityInBaseUom).FirstOrDefault());
        var pickLines = lines.Select(l =>
        {
            var alloc = allocations.Where(a => a.SalesOrderLineId == l.Id).OrderByDescending(a => a.AllocatedQuantity).FirstOrDefault();
            return new PickLine(l.Id, l.ItemId, l.Item?.Sku ?? l.ItemId.ToString(), l.OrderedQuantity, Units(l.ItemId, "Carton"), Units(l.ItemId, "Pallet"),
                alloc?.LocationId, alloc?.Code);
        }).ToList();
        var steps = PickPlanner.Plan(pickLines);
        var violations = PickPlanner.Check(steps, pickLines);
        return (new { order = order.OrderNumber, steps }, violations, $"{steps.Count} stop(s) for {order.OrderNumber}.", order.WarehouseId);
    }

    // ---- shared ----
    private async Task<(Domain.Outbound.SalesOrder Order, List<PlanUnit> Units)> OrderUnitsAsync(Guid salesOrderId, CancellationToken ct)
    {
        var order = await db.SalesOrders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == salesOrderId, ct) ?? throw new NotFoundException("SalesOrder", salesOrderId);
        var lines = await db.SalesOrderLines.AsNoTracking().Where(l => l.SalesOrderId == salesOrderId).Include(l => l.Item).ToListAsync(ct);
        var units = lines.Select(l => new PlanUnit(l.Id.ToString(), l.ItemId, l.Item?.Sku ?? "?", l.OrderedQuantity,
            l.Item?.LengthCm ?? 0, l.Item?.WidthCm ?? 0, l.Item?.HeightCm ?? 0, l.Item?.WeightKg ?? 0,
            l.Item?.IsFragile ?? false, l.Item?.IsFlammable ?? false)).ToList();
        return (order, units);
    }

    private async Task<List<CartonOption>> CartonOptionsAsync(CancellationToken ct) =>
        await db.PackageTypes.AsNoTracking().Where(p => p.IsActive)
            .Select(p => new CartonOption(p.Id, p.Code, p.InnerLength, p.InnerWidth, p.InnerHeight, p.MaxWeight, p.TareWeight, p.PaddingType))
            .ToListAsync(ct);

    private static Guid Need(CreatePlanRequest r, string entityType)
    {
        if (!string.Equals(r.EntityType, entityType, StringComparison.Ordinal))
            throw new AppException("plan_entity_type", $"A {r.Kind} plan is made for a {entityType}.", 400);
        return r.EntityId;
    }

    private static Guid? GuidOption(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String && Guid.TryParse(v.GetString(), out var g) ? g : null;

    private static int IntOption(JsonElement o, string name, int fallback) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var i) ? i : fallback;

    private static List<Guid> GuidList(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array
            ? v.EnumerateArray().Select(x => x.ValueKind == JsonValueKind.String && Guid.TryParse(x.GetString(), out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty).ToList()
            : [];

    private static PlanDto ToDto(AiPlan p)
    {
        var violations = JsonSerializer.Deserialize<List<PlanViolationDto>>(p.ViolationsJson, Json) ?? [];
        return new PlanDto(p.Id, p.Kind, p.EntityType, p.EntityId, p.Status, JsonDocument.Parse(p.PlanJson).RootElement.Clone(), violations,
            p.ViolationCount == 0 && p.Status == "Proposed", p.Summary, p.CreatedByUserId, p.AcceptedByUserId, p.AcceptedAt, p.CreatedAt);
    }

    // ---- carton catalog (T174) ----
    public async Task<IReadOnlyList<CartonTypeDto>> ListCartonTypesAsync(CancellationToken ct = default) =>
        await db.PackageTypes.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.Code)
            .Select(p => new CartonTypeDto(p.Id, p.Code, p.Name, p.InnerLength, p.InnerWidth, p.InnerHeight, p.MaxWeight, p.TareWeight, p.PaddingType, p.IsFragileSuitable))
            .ToListAsync(ct);

    public async Task<CartonTypeDto> CreateCartonTypeAsync(CreateCartonTypeRequest r, CancellationToken ct = default)
    {
        if (r.InnerLength <= 0 || r.InnerWidth <= 0 || r.InnerHeight <= 0 || r.MaxWeight <= 0 || r.TareWeight < 0)
            throw new AppException("carton_type_invalid", "Inner dimensions and maximum weight are positive; tare is not negative.", 400);
        var code = r.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || await db.PackageTypes.AnyAsync(p => p.Code == code, ct))
            throw new AppException("carton_type_exists", "This code is empty or exists.", 409);
        var p = new PerfumexWms.Domain.Outbound.PackageType(code, r.Name, r.InnerLength, r.InnerWidth, r.InnerHeight, r.MaxWeight, r.TareWeight);
        try { p.SetPadding(r.PaddingType); }
        catch (ArgumentException ex) { throw new AppException("padding_invalid", ex.Message, 400); }
        db.PackageTypes.Add(p);
        await db.SaveChangesAsync(ct);
        return new CartonTypeDto(p.Id, p.Code, p.Name, p.InnerLength, p.InnerWidth, p.InnerHeight, p.MaxWeight, p.TareWeight, p.PaddingType, p.IsFragileSuitable);
    }

    public async Task<CartonTypeDto> SetCartonPaddingAsync(Guid cartonTypeId, string paddingType, CancellationToken ct = default)
    {
        var p = await db.PackageTypes.FirstOrDefaultAsync(x => x.Id == cartonTypeId, ct) ?? throw new NotFoundException("PackageType", cartonTypeId);
        try { p.SetPadding(paddingType); }
        catch (ArgumentException ex) { throw new AppException("padding_invalid", ex.Message, 400); }
        await db.SaveChangesAsync(ct);
        return new CartonTypeDto(p.Id, p.Code, p.Name, p.InnerLength, p.InnerWidth, p.InnerHeight, p.MaxWeight, p.TareWeight, p.PaddingType, p.IsFragileSuitable);
    }

    // ---- pallet and vehicle types (T175) ----
    public async Task<IReadOnlyList<PalletTypeDto>> ListPalletTypesAsync(CancellationToken ct = default) =>
        await db.PalletTypes.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.Code)
            .Select(p => new PalletTypeDto(p.Id, p.Code, p.Name, p.LengthCm, p.WidthCm, p.MaxHeightCm, p.MaxWeightKg)).ToListAsync(ct);

    public async Task<PalletTypeDto> CreatePalletTypeAsync(CreatePalletTypeRequest r, CancellationToken ct = default)
    {
        PalletType p;
        try { p = new PalletType(r.Code, r.Name, r.LengthCm, r.WidthCm, r.MaxHeightCm, r.MaxWeightKg); }
        catch (ArgumentException ex) { throw new AppException("pallet_type_invalid", ex.Message, 400); }
        if (await db.PalletTypes.AnyAsync(x => x.Code == p.Code, ct)) throw new AppException("pallet_type_exists", "This code exists.", 409);
        db.PalletTypes.Add(p);
        await db.SaveChangesAsync(ct);
        return new PalletTypeDto(p.Id, p.Code, p.Name, p.LengthCm, p.WidthCm, p.MaxHeightCm, p.MaxWeightKg);
    }

    public async Task<IReadOnlyList<VehicleTypeDto>> ListVehicleTypesAsync(CancellationToken ct = default) =>
        await db.VehicleTypes.AsNoTracking().Where(v => v.IsActive).OrderBy(v => v.Code)
            .Select(v => new VehicleTypeDto(v.Id, v.Code, v.Name, v.MaxPayloadKg, v.PalletPlaces, v.MaxFlammableLitres)).ToListAsync(ct);

    public async Task<VehicleTypeDto> CreateVehicleTypeAsync(CreateVehicleTypeRequest r, CancellationToken ct = default)
    {
        VehicleType v;
        try { v = new VehicleType(r.Code, r.Name, r.MaxPayloadKg, r.PalletPlaces, r.MaxFlammableLitres); }
        catch (ArgumentException ex) { throw new AppException("vehicle_type_invalid", ex.Message, 400); }
        if (await db.VehicleTypes.AnyAsync(x => x.Code == v.Code, ct)) throw new AppException("vehicle_type_exists", "This code exists.", 409);
        db.VehicleTypes.Add(v);
        await db.SaveChangesAsync(ct);
        return new VehicleTypeDto(v.Id, v.Code, v.Name, v.MaxPayloadKg, v.PalletPlaces, v.MaxFlammableLitres);
    }
}
