namespace PerfumexWms.Domain.Plans;

/// <summary>A violation of a hard limit found by a re-check. A plan with any violation cannot be accepted.</summary>
public sealed record PlanViolation(string Code, string Message, string? Subject = null);

/// <summary>One unit to place: an item line with its dimensions, weight and flags (dimensions in cm, weight in kg).</summary>
public sealed record PlanUnit(string Ref, Guid ItemId, string Sku, decimal Quantity, decimal LengthCm, decimal WidthCm, decimal HeightCm,
    decimal WeightKg, bool Fragile, bool Flammable)
{
    public decimal UnitVolume => LengthCm * WidthCm * HeightCm;
    public decimal TotalVolume => UnitVolume * Quantity;
    public decimal TotalWeight => WeightKg * Quantity;
}

public sealed record CartonOption(Guid Id, string Code, decimal InnerLength, decimal InnerWidth, decimal InnerHeight, decimal MaxWeight, decimal TareWeight, string PaddingType)
{
    public decimal Volume => InnerLength * InnerWidth * InnerHeight;
}

public sealed record CartonPlan(Guid? CartonTypeId, string? CartonCode, decimal ContentVolume, decimal ContentWeight, decimal FillRatio, bool Fragile);

/// <summary>Carton choice (tasks20 T180, F41): the smallest carton by volume that holds the content and its weight.</summary>
public static class CartonPlanner
{
    public const decimal MaxFill = 0.85m;

    public static CartonPlan Choose(IReadOnlyList<PlanUnit> units, IReadOnlyList<CartonOption> cartons)
    {
        var volume = units.Sum(u => u.TotalVolume);
        var weight = units.Sum(u => u.TotalWeight);
        var fragile = units.Any(u => u.Fragile);
        var longest = units.Count == 0 ? 0 : units.Max(u => Math.Max(u.LengthCm, Math.Max(u.WidthCm, u.HeightCm)));
        var pick = cartons
            .Where(c => c.Volume * MaxFill >= volume && c.MaxWeight >= weight + c.TareWeight
                        && Math.Max(c.InnerLength, Math.Max(c.InnerWidth, c.InnerHeight)) >= longest
                        && (!fragile || c.PaddingType != "None"))
            .OrderBy(c => c.Volume).ThenBy(c => c.Code, StringComparer.Ordinal)
            .FirstOrDefault();
        return new CartonPlan(pick?.Id, pick?.Code, volume, weight, pick == null || pick.Volume == 0 ? 0 : Math.Round(volume / pick.Volume, 3), fragile);
    }

    public static List<PlanViolation> Check(CartonPlan plan, IReadOnlyList<PlanUnit> units, CartonOption? carton)
    {
        var v = new List<PlanViolation>();
        if (units.Any(u => u.LengthCm <= 0 || u.WidthCm <= 0 || u.HeightCm <= 0 || u.WeightKg <= 0))
            v.Add(new("item_dimensions_missing", "An item has no dimensions or weight; the carton cannot be chosen.",
                string.Join(", ", units.Where(u => u.LengthCm <= 0 || u.WidthCm <= 0 || u.HeightCm <= 0 || u.WeightKg <= 0).Select(u => u.Sku))));
        if (carton == null)
        {
            v.Add(new("no_carton_fits", "No carton in the catalog holds this content."));
            return v;
        }
        var weight = units.Sum(u => u.TotalWeight) + carton.TareWeight;
        if (weight > carton.MaxWeight) v.Add(new("carton_overweight", $"{weight} kg is more than the carton's {carton.MaxWeight} kg.", carton.Code));
        if (units.Sum(u => u.TotalVolume) > carton.Volume * MaxFill) v.Add(new("carton_overfull", "The content does not fit.", carton.Code));
        if (units.Any(u => u.Fragile) && carton.PaddingType == "None") v.Add(new("fragile_without_padding", "Fragile goods need a padded carton.", carton.Code));
        return v;
    }
}

public sealed record PalletSpec(decimal LengthCm, decimal WidthCm, decimal MaxHeightCm, decimal MaxWeightKg);

/// <summary>One carton on a pallet: which pallet, which layer (0 = bottom).</summary>
public sealed record PalletPlacement(int Pallet, int Layer, string Ref, string Sku, decimal WeightKg, decimal HeightCm, bool Fragile, bool Flammable);

/// <summary>
/// Pallet build (tasks20 T181, F42), layer by layer: heaviest cartons at the bottom, fragile at the top, flammable on their own pallets.
/// Cartons are treated as same-footprint boxes filling a layer by area; a real 3D packer is not built.
/// </summary>
public static class PalletPlanner
{
    public static List<PalletPlacement> Build(IReadOnlyList<PlanUnit> cartons, PalletSpec pallet)
    {
        var result = new List<PalletPlacement>();
        var palletNo = 0;
        foreach (var group in new[] { cartons.Where(c => !c.Flammable).ToList(), cartons.Where(c => c.Flammable).ToList() })
        {
            if (group.Count == 0) continue;
            palletNo++;
            var ordered = group.SelectMany(c => Enumerable.Range(0, (int)Math.Ceiling(c.Quantity)).Select(_ => c))
                .OrderBy(c => c.Fragile).ThenByDescending(c => c.WeightKg).ThenBy(c => c.Sku, StringComparer.Ordinal).ToList();
            var area = pallet.LengthCm * pallet.WidthCm;
            decimal usedArea = 0, height = 0, layerHeight = 0, weight = 0;
            var layer = 0;
            foreach (var c in ordered)
            {
                var footprint = c.LengthCm * c.WidthCm;
                if (usedArea + footprint > area)
                {
                    layer++;
                    height += layerHeight;
                    usedArea = 0;
                    layerHeight = 0;
                }
                if (height + Math.Max(layerHeight, c.HeightCm) > pallet.MaxHeightCm || weight + c.WeightKg > pallet.MaxWeightKg)
                {
                    palletNo++;
                    layer = 0;
                    height = 0;
                    usedArea = 0;
                    layerHeight = 0;
                    weight = 0;
                }
                usedArea += footprint;
                layerHeight = Math.Max(layerHeight, c.HeightCm);
                weight += c.WeightKg;
                result.Add(new PalletPlacement(palletNo, layer, c.Ref, c.Sku, c.WeightKg, c.HeightCm, c.Fragile, c.Flammable));
            }
        }
        return result;
    }

    /// <summary>Re-check of stacking (T181): weight and height per pallet, nothing heavier above lighter, fragile only on top, flammable apart.</summary>
    public static List<PlanViolation> Check(IReadOnlyList<PalletPlacement> placements, PalletSpec pallet)
    {
        var v = new List<PlanViolation>();
        foreach (var p in placements.GroupBy(x => x.Pallet))
        {
            var weight = p.Sum(x => x.WeightKg);
            if (weight > pallet.MaxWeightKg) v.Add(new("pallet_overweight", $"Pallet {p.Key}: {weight} kg is over {pallet.MaxWeightKg} kg.", $"pallet {p.Key}"));
            var height = p.GroupBy(x => x.Layer).Sum(l => l.Max(x => x.HeightCm));
            if (height > pallet.MaxHeightCm) v.Add(new("pallet_too_high", $"Pallet {p.Key}: {height} cm is over {pallet.MaxHeightCm} cm.", $"pallet {p.Key}"));
            if (p.Any(x => x.Flammable) && p.Any(x => !x.Flammable))
                v.Add(new("flammable_not_separated", $"Pallet {p.Key} mixes flammable and other goods.", $"pallet {p.Key}"));
            var layers = p.GroupBy(x => x.Layer).OrderBy(l => l.Key).ToList();
            for (var i = 1; i < layers.Count; i++)
            {
                var below = layers[i - 1];
                var above = layers[i];
                if (below.Any(x => x.Fragile))
                    v.Add(new("fragile_under_load", $"Pallet {p.Key}: fragile goods in layer {below.Key} carry another layer.", $"pallet {p.Key}"));
                if (above.Max(x => x.WeightKg) > below.Min(x => x.WeightKg))
                    v.Add(new("heavy_above_light", $"Pallet {p.Key}: layer {above.Key} has a carton heavier than one in layer {below.Key}.", $"pallet {p.Key}"));
            }
        }
        return v;
    }
}

public sealed record LoadStop(Guid ShipmentId, string Reference, int RouteOrder, decimal WeightKg, int Pallets, decimal FlammableLitres);
public sealed record VehicleSpec(Guid Id, string Code, decimal MaxPayloadKg, int PalletPlaces, decimal MaxFlammableLitres);
public sealed record LoadAssignment(int Vehicle, string VehicleCode, Guid ShipmentId, string Reference, int RouteOrder, int LoadSequence);

/// <summary>
/// Load plan (tasks20 T182, F46): shipments in route order go on vehicles of the chosen type; the last stop is loaded first.
/// A new vehicle starts when payload, pallet places or the flammable-liquid limit would be exceeded.
/// </summary>
public static class LoadPlanner
{
    public static List<LoadAssignment> Plan(IReadOnlyList<LoadStop> stops, VehicleSpec vehicle)
    {
        var result = new List<LoadAssignment>();
        var vehicleNo = 1;
        decimal weight = 0, flammable = 0;
        var pallets = 0;
        var onVehicle = new List<LoadStop>();
        void Flush()
        {
            var seq = 1;
            foreach (var s in onVehicle.OrderByDescending(x => x.RouteOrder))
                result.Add(new LoadAssignment(vehicleNo, vehicle.Code, s.ShipmentId, s.Reference, s.RouteOrder, seq++));
        }
        foreach (var s in stops.OrderBy(x => x.RouteOrder))
        {
            if (onVehicle.Count > 0 && (weight + s.WeightKg > vehicle.MaxPayloadKg || pallets + s.Pallets > vehicle.PalletPlaces
                                        || flammable + s.FlammableLitres > vehicle.MaxFlammableLitres))
            {
                Flush();
                onVehicle.Clear();
                vehicleNo++;
                weight = flammable = 0;
                pallets = 0;
            }
            onVehicle.Add(s);
            weight += s.WeightKg;
            pallets += s.Pallets;
            flammable += s.FlammableLitres;
        }
        if (onVehicle.Count > 0) Flush();
        return result;
    }

    public static List<PlanViolation> Check(IReadOnlyList<LoadAssignment> plan, IReadOnlyList<LoadStop> stops, VehicleSpec vehicle)
    {
        var v = new List<PlanViolation>();
        var byId = stops.ToDictionary(s => s.ShipmentId);
        if (stops.Any(s => plan.All(p => p.ShipmentId != s.ShipmentId))) v.Add(new("shipment_not_loaded", "A shipment is not on any vehicle."));
        foreach (var veh in plan.GroupBy(p => p.Vehicle))
        {
            var items = veh.Select(p => byId[p.ShipmentId]).ToList();
            if (items.Sum(s => s.WeightKg) > vehicle.MaxPayloadKg) v.Add(new("vehicle_overweight", $"Vehicle {veh.Key} is over its payload.", $"vehicle {veh.Key}"));
            if (items.Sum(s => s.Pallets) > vehicle.PalletPlaces) v.Add(new("vehicle_pallet_places", $"Vehicle {veh.Key} has more pallets than places.", $"vehicle {veh.Key}"));
            if (items.Sum(s => s.FlammableLitres) > vehicle.MaxFlammableLitres)
                v.Add(new("vehicle_dg_limit", $"Vehicle {veh.Key} is over its flammable-liquid limit.", $"vehicle {veh.Key}"));
            var bySeq = veh.OrderBy(p => p.LoadSequence).Select(p => p.RouteOrder).ToList();
            if (!bySeq.SequenceEqual(bySeq.OrderByDescending(x => x)))
                v.Add(new("load_order", $"Vehicle {veh.Key}: the last stop must be loaded first.", $"vehicle {veh.Key}"));
        }
        if (stops.Any(s => s.WeightKg > vehicle.MaxPayloadKg || s.FlammableLitres > vehicle.MaxFlammableLitres || s.Pallets > vehicle.PalletPlaces))
            v.Add(new("shipment_exceeds_vehicle", "A single shipment is larger than this vehicle type allows."));
        return v;
    }
}

public sealed record SlotItem(Guid ItemId, string Sku, int Picks, Guid? CurrentLocationId, decimal WeightKg, bool Flammable);
public sealed record SlotLocation(Guid LocationId, string Code, int Distance, decimal? MaxWeightKg, bool FlammableAllowed);
public sealed record SlotMove(Guid ItemId, string Sku, Guid? FromLocationId, Guid ToLocationId, string ToCode, int Picks);

/// <summary>
/// Slotting (tasks20 T183, F20) and what-if (T184): the most picked items go to the nearest locations. Distance is the position of the
/// location in code order from the dock (no coordinates are held). Walking = sum of picks x distance.
/// </summary>
public static class SlottingPlanner
{
    public static List<SlotMove> Propose(IReadOnlyList<SlotItem> items, IReadOnlyList<SlotLocation> locations)
    {
        var free = locations.OrderBy(l => l.Distance).ThenBy(l => l.Code, StringComparer.Ordinal).ToList();
        var moves = new List<SlotMove>();
        foreach (var item in items.Where(i => i.Picks > 0).OrderByDescending(i => i.Picks).ThenBy(i => i.Sku, StringComparer.Ordinal))
        {
            var target = free.FirstOrDefault(l => (l.MaxWeightKg == null || l.MaxWeightKg >= item.WeightKg) && l.FlammableAllowed == item.Flammable);
            if (target == null) continue;
            free.Remove(target);
            moves.Add(new SlotMove(item.ItemId, item.Sku, item.CurrentLocationId, target.LocationId, target.Code, item.Picks));
        }
        return moves;
    }

    public static long Walking(IReadOnlyList<SlotItem> items, IReadOnlyDictionary<Guid, int> distance, IReadOnlyDictionary<Guid, Guid?> placement) =>
        items.Sum(i => (long)i.Picks * (placement.TryGetValue(i.ItemId, out var loc) && loc is { } l && distance.TryGetValue(l, out var d) ? d : 0));

    public static List<PlanViolation> Check(IReadOnlyList<SlotMove> moves, IReadOnlyList<SlotItem> items, IReadOnlyList<SlotLocation> locations)
    {
        var v = new List<PlanViolation>();
        var locs = locations.ToDictionary(l => l.LocationId);
        var its = items.ToDictionary(i => i.ItemId);
        foreach (var dup in moves.GroupBy(m => m.ToLocationId).Where(g => g.Count() > 1))
            v.Add(new("location_double_booked", "Two items are proposed for one location.", locs.GetValueOrDefault(dup.Key)?.Code));
        foreach (var m in moves)
        {
            if (!locs.TryGetValue(m.ToLocationId, out var l)) { v.Add(new("location_unknown", "The target location is not available.", m.ToCode)); continue; }
            var it = its[m.ItemId];
            if (l.MaxWeightKg is { } max && it.WeightKg > max) v.Add(new("rack_capacity", $"{it.Sku} is heavier than {l.Code} allows.", l.Code));
            if (l.FlammableAllowed != it.Flammable) v.Add(new("hazard_segregation", $"{it.Sku} does not belong in {l.Code} (flammable rule).", l.Code));
        }
        return v;
    }
}

public sealed record PickLine(Guid LineId, Guid ItemId, string Sku, decimal Quantity, int UnitsPerCarton, int UnitsPerPallet, Guid? LocationId, string? LocationCode);
public sealed record PickStep(int Sequence, string LocationCode, string Sku, string PickUnit, decimal Count, decimal Units, Guid LineId);

/// <summary>
/// Pick route and unit (tasks20 T185, F40): each line is split into full pallets, full cartons and loose units, and the stops are
/// walked in a serpentine over aisles (aisle = location code before the second dash; odd aisles ascending, even descending).
/// </summary>
public static class PickPlanner
{
    public static List<PickStep> Plan(IReadOnlyList<PickLine> lines)
    {
        var steps = new List<(string Loc, PickLine Line, string Unit, decimal Count, decimal Units)>();
        foreach (var l in lines)
        {
            var remaining = l.Quantity;
            if (l.UnitsPerPallet > 0 && remaining >= l.UnitsPerPallet)
            {
                var n = Math.Floor(remaining / l.UnitsPerPallet);
                steps.Add((l.LocationCode ?? "?", l, "Pallet", n, n * l.UnitsPerPallet));
                remaining -= n * l.UnitsPerPallet;
            }
            if (l.UnitsPerCarton > 0 && remaining >= l.UnitsPerCarton)
            {
                var n = Math.Floor(remaining / l.UnitsPerCarton);
                steps.Add((l.LocationCode ?? "?", l, "Carton", n, n * l.UnitsPerCarton));
                remaining -= n * l.UnitsPerCarton;
            }
            if (remaining > 0) steps.Add((l.LocationCode ?? "?", l, "Unit", remaining, remaining));
        }
        var ordered = steps
            .Select(s => (s, Aisle: Aisle(s.Loc)))
            .GroupBy(x => x.Aisle)
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .SelectMany((g, i) => i % 2 == 0
                ? g.OrderBy(x => x.s.Loc, StringComparer.Ordinal)
                : g.OrderByDescending(x => x.s.Loc, StringComparer.Ordinal))
            .Select(x => x.s)
            .ToList();
        return ordered.Select((s, i) => new PickStep(i + 1, s.Loc, s.Line.Sku, s.Unit, s.Count, s.Units, s.Line.LineId)).ToList();
    }

    public static List<PlanViolation> Check(IReadOnlyList<PickStep> steps, IReadOnlyList<PickLine> lines)
    {
        var v = new List<PlanViolation>();
        foreach (var l in lines)
        {
            var planned = steps.Where(s => s.LineId == l.LineId).Sum(s => s.Units);
            if (planned != l.Quantity) v.Add(new("pick_quantity", $"{l.Sku}: {planned} planned for {l.Quantity} ordered.", l.Sku));
            if (l.LocationId == null) v.Add(new("pick_no_location", $"{l.Sku} has no allocated location.", l.Sku));
        }
        return v;
    }

    private static string Aisle(string code)
    {
        var parts = code.Split('-');
        return parts.Length >= 2 ? parts[0] + "-" + parts[1] : code;
    }
}
